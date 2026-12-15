#include <Wire.h>
#include <SPI.h>
#include <LiquidCrystal_I2C.h>
#include <Keypad.h>
#include <RF24.h>
#include "mbedtls/aes.h"
#include "mbedtls/ccm.h"
#include <WiFi.h>        // WEB: send results to the website
#include <HTTPClient.h>  // WEB
#include <WiFiClientSecure.h>
#include "freertos/semphr.h"   // lock shared by loop() and the upload task

// ====== اختار هوية البوردة: فعّل واحد بس ======
//#define NODE_A
#define NODE_B

// ---------- LCD ----------
LiquidCrystal_I2C lcd(0x27, 16, 2);   // لو منورة ومفيش كلام غيريها لـ 0x3F

byte chOk[8]   = {0, 1, 3, 22, 28, 8, 0, 0};
byte chLost[8] = {0, 17, 10, 4, 10, 17, 0, 0};

// ---------- Keypad ----------
const byte ROWS = 4, COLS = 4;
char keys[ROWS][COLS] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
byte rowPins[ROWS] = {13, 14, 16, 17};
byte colPins[COLS] = {25, 26, 32, 33};
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);

// ---------- nRF24L01+ ----------
#define RF_CE   27
#define RF_CSN  4
RF24 radio(RF_CE, RF_CSN);

const byte addrA[6] = "NODEA";
const byte addrB[6] = "NODEB";
#ifdef NODE_A
  const byte *myAddr   = addrA;
  const byte *peerAddr = addrB;
#else
  const byte *myAddr   = addrB;
  const byte *peerAddr = addrA;
#endif

#define MAX_TEXT 16
const unsigned long PING_MS      = 2000;
const unsigned long LINK_TIMEOUT = 6000;

char txMsg[MAX_TEXT + 1]; byte txLen = 0;
char rxMsg[MAX_TEXT + 1]; byte rxLen = 0;

bool linkUp = false;
bool everAlive = false;
unsigned long lastAlive = 0;
unsigned long lastPing = 0;

unsigned long sentOk = 0, sentFail = 0, rxOk = 0, rxBad = 0;
unsigned long infoUntil = 0;

byte scrollPos = 0;
unsigned long lastTick = 0;
const char* methodNames[] = {"NONE", "XTEA", "AES-CTR", "AES-CCM"};
uint8_t currentMethod = 3;    // الافتراضي: AES-CCM
uint8_t currentChannel = 115; // الافتراضي: CH 115
float lastEncMs = 0.0;
float lastAirMs = 0.0;
uint8_t lastRetries = 0;

// ---------- مفاتيح الجلسة والأمان ----------
const uint8_t MASTER_KEY[16] = {
  0x2B, 0x7E, 0x15, 0x16, 0x28, 0xAE, 0xD2, 0xA6,
  0xAB, 0xF7, 0x15, 0x88, 0x09, 0xCF, 0x4F, 0x3C
};
uint8_t sessionKey[16];
uint8_t currentKeyEpoch = 0;

uint16_t txSeq = 1;
uint16_t lastRxSeq = 0;
bool ackReceived = false;
uint16_t ackSeq = 0;
uint8_t linkQuality = 100;

void deriveSessionKey(uint8_t epoch) {
  currentKeyEpoch = epoch;
  for (uint8_t i = 0; i < 16; i++) {
    sessionKey[i] = MASTER_KEY[i] ^ (epoch * 0x5A + i * 0x13);
  }
}

void updateQuality(bool success, uint8_t retries) {
  int sample = success ? max(40, 100 - (retries * 20)) : 0;
  linkQuality = (uint8_t)((linkQuality * 7 + sample * 3) / 10);
}

uint8_t crc8(const uint8_t *data, uint8_t len) {
  uint8_t crc = 0;
  while (len--) {
    crc ^= *data++;
    for (uint8_t i = 0; i < 8; i++)
      crc = (crc & 0x80) ? (crc << 1) ^ 0x07 : (crc << 1);
  }
  return crc;
}

char statusBuf[17] = {0};
bool hasStatus = false;
unsigned long statusUntil = 0;

void setStatus(const char *s, unsigned long ms) {
  if (s == nullptr) {
    hasStatus = false;
    statusBuf[0] = '\0';
    return;
  }
  snprintf(statusBuf, sizeof(statusBuf), "%-16s", s);
  hasStatus = true;
  statusUntil = millis() + ms;
}

void drawInfo() {
  char l0[17], l1[17], p0[17], p1[17];
  snprintf(l0, sizeof(l0), "%s K:%d", linkUp ? "LINK:UP" : "LINK:DOWN", currentKeyEpoch);
  snprintf(p0, sizeof(p0), "%-16s", l0);
  snprintf(l1, sizeof(l1), "OK:%lu F:%lu Q:%d%%", sentOk, sentFail, linkQuality);
  snprintf(p1, sizeof(p1), "%-16s", l1);
  lcd.setCursor(0, 0); lcd.print(p0);
  lcd.setCursor(0, 1); lcd.print(p1);
}

void drawRx() {
  char line[17];
  if (hasStatus && millis() < statusUntil) { snprintf(line, sizeof(line), "%-16s", statusBuf);
  } else if (rxLen == 0) {
    char temp[17];
    snprintf(temp, sizeof(temp), "%s CH:%d", methodNames[currentMethod], currentChannel);
    snprintf(line, sizeof(line), "%-16s", temp);
  } else if (rxLen <= 16) {
    snprintf(line, sizeof(line), "%-16s", rxMsg);
  } else {
    byte cycle = rxLen + 3;
    for (byte i = 0; i < 16; i++) {
      byte idx = (scrollPos + i) % cycle;
      line[i] = (idx < rxLen) ? rxMsg[idx] : ' ';
    }
    line[16] = '\0';
  }
  lcd.setCursor(0, 0);
  lcd.print(line);
}

void drawTx() {
  char line[16];
  byte start = (txLen > 15) ? txLen - 15 : 0;
  byte n = txLen - start;
  memcpy(line, txMsg + start, n);
  memset(line + n, ' ', 15 - n);
  line[15] = '\0';
  lcd.setCursor(0, 1);
  lcd.print(line);
  lcd.write((uint8_t)(linkUp ? 0 : 1));
}

// Kit help: if a # code sits unfinished for 2 s, the top line suggests how to finish it.
unsigned long lastKeyAt = 0;
bool hintShown = false;
const char *codeHint(const char *c) {
  if (strcmp(c, "#") == 0) return "0-4 9 10-13 *";
  if (strcmp(c, "#1") == 0) return "*=CH115 0-3=Enc";
  const char *ok[] = {"#0", "#2", "#3", "#4", "#9", "#10", "#11", "#12", "#13"};
  for (byte i = 0; i < 9; i++) if (strcmp(c, ok[i]) == 0) return "Press * to run";
  return "Bad code: D or #";
}

void redraw() {
  if (millis() < infoUntil) { drawInfo(); return; }
  drawRx();
  drawTx();
}

void updateLink() {
  bool now = everAlive && (millis() - lastAlive < LINK_TIMEOUT);
  if (now != linkUp) {
    linkUp = now;
    setStatus(linkUp ? "Connected" : "Link Lost", 1500);
    Serial.println(linkUp ? "LINK: connected" : "LINK: lost");
    redraw();
  }
}

void markAlive() {
  everAlive = true;
  lastAlive = millis();
  updateLink();
}

// ---------- دوال التشفير وفك التشفير ----------
void xteaBlock(uint32_t v[2], bool encrypt) {
  uint32_t v0 = v[0], v1 = v[1], delta = 0x9E3779B9;
  uint32_t k[4];
  memcpy(k, sessionKey, 16);
  if (encrypt) {
    uint32_t sum = 0;
    for (int i = 0; i < 32; i++) {
      v0 += (((v1 << 4) ^ (v1 >> 5)) + v1) ^ (sum + k[sum & 3]);
      sum += delta;
      v1 += (((v0 << 4) ^ (v0 >> 5)) + v0) ^ (sum + k[(sum >> 11) & 3]);
    }
  } else {
    uint32_t sum = delta * 32;
    for (int i = 0; i < 32; i++) {
      v1 -= (((v0 << 4) ^ (v0 >> 5)) + v0) ^ (sum + k[(sum >> 11) & 3]);
      sum -= delta;
      v0 -= (((v1 << 4) ^ (v1 >> 5)) + v1) ^ (sum + k[sum & 3]);
    }
  }
  v[0] = v0; v[1] = v1;
}

void runXtea(uint8_t *data, size_t len, bool encrypt) {
  for (size_t i = 0; i < len; i += 8) {
    uint32_t block[2] = {0, 0};
    memcpy(block, data + i, 8);
    xteaBlock(block, encrypt);
    memcpy(data + i, block, 8);
  }
}

void runAesCtr(const uint8_t *in, uint8_t *out, size_t len, uint32_t nonceVal) {
  mbedtls_aes_context aes;
  mbedtls_aes_init(&aes);
  mbedtls_aes_setkey_enc(&aes, sessionKey, 128);
  size_t nc_off = 0;
  uint8_t nonce_counter[16] = {0};
  uint8_t stream_block[16] = {0};
  memcpy(nonce_counter, &nonceVal, 4);
  mbedtls_aes_crypt_ctr(&aes, len, &nc_off, nonce_counter, stream_block, in, out);
  mbedtls_aes_free(&aes);
}

bool runAesCcm(const uint8_t *in, uint8_t *out, size_t len, uint32_t nonceVal, uint8_t *tag, bool encrypt) {
  mbedtls_ccm_context ccm;
  mbedtls_ccm_init(&ccm);
  mbedtls_ccm_setkey(&ccm, MBEDTLS_CIPHER_ID_AES, sessionKey, 128);
  uint8_t iv[12] = {0};
  memcpy(iv, &nonceVal, 4);
  int ret;
  if (encrypt) {
    ret = mbedtls_ccm_encrypt_and_tag(&ccm, len, iv, 12, nullptr, 0, in, out, tag, 8);
  } else {
    ret = mbedtls_ccm_auth_decrypt(&ccm, len, iv, 12, nullptr, 0, in, out, tag, 8);
  }
  mbedtls_ccm_free(&ccm);
  return (ret == 0);
}

// ====================== WEB: telemetry to Firebase Realtime Database ======================
#include "secrets.h"   // WIFI_SSID and WIFI_PASS live here (not committed to GitHub, copy secrets.example.h)
#define FIREBASE_URL "https://aegisstudio-5a06c-default-rtdb.firebaseio.com"   // no slash at the end
#ifdef NODE_A
  #define NODE_ID 1
#else
  #define NODE_ID 2
#endif

uint16_t resetCount = 0;                 // "epoch" column: +1 every time #9 is used
const uint8_t TQ_MAX = 40;
String tq[TQ_MAX];                       // records waiting to be sent: "key":{...}
uint8_t tqN = 0;
uint32_t recCounter = 0;
String bootId;                           // makes the keys unique after a reboot
volatile unsigned long lastActivity = 0; // last radio test event, POST only after a quiet gap
// The upload runs in its own task on the other CPU core, so a slow HTTPS call never freezes the keypad.
// (Before, keys pressed during an upload were lost, e.g. the 3 of #13.)
SemaphoreHandle_t tqLock = NULL;         // guards tq / tqN between loop() and the upload task
volatile bool uploading = false;
uint32_t tqDropped = 0;                  // oldest records dropped because the queue was full
unsigned long lastWifiTry = 0;
bool wifiAnnounced = false;

String hexStr(const uint8_t *d, uint8_t n) {
  const char *H = "0123456789ABCDEF";
  String o; o.reserve(n * 2);
  for (uint8_t i = 0; i < n; i++) { o += H[d[i] >> 4]; o += H[d[i] & 15]; }
  return o;
}

// enc/air = NAN means "not measured on this node" and the field is left out
void telemetryAdd(const char *dir, uint8_t method, uint16_t seq, const char *msg, const String &hex,
                  float enc, float air, uint8_t retries, const char *status, const char *mode,
                  uint8_t idx = 0, uint8_t total = 0) {
  String key = String(NODE_ID) + "-" + bootId + "-" + String(recCounter);
  String j = "\"" + key + "\":{\"n\":" + String(recCounter++) + ",\"node\":" + String(NODE_ID) + ",\"dir\":\"" + dir +
             "\",\"channel\":" + String(currentChannel) + ",\"method\":\"" + methodNames[method] + "\",\"seq\":" + String(seq) +
             ",\"msg\":\"" + msg + "\",\"hex\":\"" + hex + "\"";
  if (!isnan(enc)) j += ",\"enc_ms\":" + String(enc, 3);
  if (!isnan(air)) j += ",\"air_ms\":" + String(air, 3);
  j += ",\"retries\":" + String(retries) + ",\"status\":\"" + status + "\",\"epoch\":" + String(resetCount) +
       ",\"mode\":\"" + mode + "\",\"lq\":" + String(linkQuality);
  if (total) j += ",\"idx\":" + String(idx) + ",\"total\":" + String(total);
  j += ",\"ts\":{\".sv\":\"timestamp\"}}";          // Firebase fills in the time
  if (tqLock) xSemaphoreTake(tqLock, portMAX_DELAY);
  lastActivity = millis();
  if (tqN == TQ_MAX) { for (uint8_t i = 1; i < TQ_MAX; i++) tq[i - 1] = tq[i]; tqN--; tqDropped++; }
  tq[tqN++] = j;
  if (tqLock) xSemaphoreGive(tqLock);
}

// Upload task (core 0): sends the queue to Firebase after a quiet gap, never while a test is running
// or while you are typing on the keypad.
void uploadTask(void *) {
  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(250));
    if (WiFi.status() != WL_CONNECTED) continue;
    if (txLen > 0 || millis() - lastActivity < 1500) continue;
    String body = "{";
    xSemaphoreTake(tqLock, portMAX_DELAY);
    uint8_t n = tqN;
    uint32_t dropped0 = tqDropped;
    for (uint8_t i = 0; i < n; i++) { if (i) body += ","; body += tq[i]; }
    xSemaphoreGive(tqLock);
    if (n == 0) continue;
    body += "}";
    uploading = true;
    int code = -1;
    {
      WiFiClientSecure client;
      client.setInsecure();              // no certificate check: fine for a course project
      HTTPClient http;
      http.setTimeout(6000);
      if (http.begin(client, String(FIREBASE_URL) + "/telemetry.json")) {
        http.addHeader("Content-Type", "application/json");
        code = http.PATCH(body);
        http.end();
      }
    }
    uploading = false;
    if (code == 200) {
      xSemaphoreTake(tqLock, portMAX_DELAY);
      uint32_t lost = tqDropped - dropped0;            // records pushed out while we were uploading
      uint8_t drop = (n > lost) ? n - (uint8_t)lost : 0;
      if (drop > tqN) drop = tqN;
      for (uint8_t i = drop; i < tqN; i++) tq[i - drop] = tq[i];
      tqN -= drop;
      xSemaphoreGive(tqLock);
    } else {
      Serial.printf("WEB: Firebase PATCH failed (%d), will retry\n", code);
      vTaskDelay(pdMS_TO_TICKS(2000));
    }
  }
}

// called from loop(): starts the upload task once and keeps WiFi up (never blocks)
void telemetryLoop() {
  if (!tqLock) {
    tqLock = xSemaphoreCreateMutex();
    xTaskCreatePinnedToCore(uploadTask, "upload", 16384, NULL, 1, NULL, 0);
  }
  unsigned long now = millis();
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiTry > 8000) { lastWifiTry = now; WiFi.disconnect(); WiFi.begin(WIFI_SSID, WIFI_PASS); }
    return;
  }
  if (!wifiAnnounced) { wifiAnnounced = true; Serial.print("WiFi OK, IP: "); Serial.println(WiFi.localIP()); }
}

// A radio test waits for an upload in progress to finish, so Wi-Fi traffic doesn't skew its timing.
void waitUploadIdle() {
  unsigned long t0 = millis();
  while (uploading && millis() - t0 < 7000) delay(5);
}
// ======================================================================================

bool sendRawPacket(uint8_t *buf, uint8_t len) {
  radio.stopListening();
  bool ok = radio.write(buf, len);
  radio.startListening();
  return ok;
}

// إعلان مسبق لدالة الاستقبال عشان الدوال اللي جاية تشوفها
void checkReceive();

// ---------- اختبار الضغط (20 باكيت متتالية) ----------
void runBurstTest() {
  const uint8_t TOTAL_PKTS = 20;
  uint8_t okCount = 0;
  float sumEnc = 0.0, sumAir = 0.0;
  uint16_t totalRetries = 0;
  waitUploadIdle();
  unsigned long burstStart = millis();

  Serial.printf("\n=== STARTING BURST TEST (20 PKTS) | Method:%s | CH:%d ===\n",
                methodNames[currentMethod], currentChannel);

  for (uint8_t i = 1; i <= TOTAL_PKTS; i++) {
    char msg[17];
    snprintf(msg, sizeof(msg), "PKT_%02d_TEST", i);
    byte copyLen = strlen(msg);

    if (i == 1 || i % 5 == 0) {
      char st[17];
      snprintf(st, sizeof(st), "Burst: %d/%d", i, TOTAL_PKTS);
      setStatus(st, 2000);
      redraw();
    }

    uint16_t seq = txSeq++;
    uint8_t epoch = (seq - 1) / 10;
    if (epoch != currentKeyEpoch) {
      deriveSessionKey(epoch);
    }

    unsigned long t0 = micros();
    uint8_t buf[32] = {0};
    uint32_t nonce = esp_random();
    nonce &= 0x00FFFFFF;
    uint8_t paddedLen = (currentMethod == 1) ? ((copyLen + 7) / 8) * 8 : copyLen;

    buf[0] = 'M';
    buf[1] = currentMethod;
    buf[2] = copyLen;
    buf[3] = (seq >> 8) & 0xFF;
    buf[4] = seq & 0xFF;
    memcpy(buf + 5, &nonce, 3);

    uint8_t plain[16] = {0};
    memcpy(plain, msg, copyLen);

    if (currentMethod == 0) {
      memcpy(buf + 8, plain, copyLen);
      buf[24] = crc8(buf, 24);
    } else if (currentMethod == 1) {
      runXtea(plain, paddedLen, true);
      memcpy(buf + 8, plain, paddedLen);
      buf[24] = crc8(buf, 24);
    } else if (currentMethod == 2) {
      runAesCtr(plain, buf + 8, copyLen, nonce);
      buf[24] = crc8(buf, 24);
    } else if (currentMethod == 3) {
      runAesCcm(plain, buf + 8, copyLen, nonce, buf + 24, true);
    }
    float encMs = (micros() - t0) / 1000.0;

    bool delivered = false;
    uint8_t attemptsUsed = 0;
    unsigned long tAirStart = micros();

    for (uint8_t attempt = 0; attempt < 5; attempt++) {
      attemptsUsed = attempt;
      ackReceived = false;
      sendRawPacket(buf, 32);

      unsigned long waitStart = millis();
      while (millis() - waitStart < 35) {
        checkReceive();
        if (ackReceived && ackSeq == (seq & 0xFF)) {
          delivered = true;
          break;
        }
      }
      if (delivered) break;
    }

    float airMs = (micros() - tAirStart) / 1000.0;
    sumEnc += encMs;
    sumAir += airMs;
    totalRetries += attemptsUsed;
    updateQuality(delivered, attemptsUsed);

    if (delivered) { okCount++; sentOk++; markAlive(); }
    else { sentFail++; }

    Serial.printf("CSV_TX,%s,%d,%d,BURST,%s,%.3f,%.3f,%d\n",
                  methodNames[currentMethod], currentChannel, copyLen,
                  delivered ? "OK" : "FAIL", encMs, airMs, attemptsUsed);
    telemetryAdd("TX", currentMethod, seq, msg, hexStr(buf + 8, paddedLen), encMs, airMs, attemptsUsed,
                 delivered ? "ACK" : "TIMEOUT", "burst", i, TOTAL_PKTS);   // WEB
                  delay(25);
  }

  float totalSec = (millis() - burstStart) / 1000.0;
  float pdr = (okCount * 100.0) / TOTAL_PKTS;
  float throughput = okCount / (totalSec > 0 ? totalSec : 0.001);

  Serial.printf("=== BURST DONE: %d/%d OK (PDR: %.1f%%) | Time: %.2fs | Rate: %.1f pkt/s | AvgEnc: %.3fms | Retries: %d ===\n\n",
                okCount, TOTAL_PKTS, pdr, totalSec, throughput, sumEnc / TOTAL_PKTS, totalRetries);

  char res[17];
  snprintf(res, sizeof(res), "Done: %d/%d OK", okCount, TOTAL_PKTS);
  setStatus(res, 2500);
  redraw();
}

// ---------- دالة الإرسال (عادي / تلاعب / إعادة إرسال) ----------
void sendMessageWithFlags(bool tamper, bool isReplay) {
  if (txLen == 0) { setStatus("Empty", 1000); redraw(); return; }
  waitUploadIdle();

  char copy[MAX_TEXT + 1];
  byte copyLen = txLen;
  memcpy(copy, txMsg, txLen + 1);
  txLen = 0; txMsg[0] = '\0';

  setStatus(tamper ? "Tamper TX..." : (isReplay ? "Replay TX..." : "Sending..."), 5000);
  redraw();

  uint16_t seq = isReplay ? (txSeq > 1 ? txSeq - 1 : 1) : txSeq++;
  uint8_t epoch = (seq - 1) / 10;
  if (epoch != currentKeyEpoch) {
    deriveSessionKey(epoch);
    Serial.printf("KEY ROTATED -> New Session Key Epoch: %d\n", currentKeyEpoch);
  }

  unsigned long t0 = micros();
  uint8_t buf[32] = {0};
  uint32_t nonce = esp_random();
  nonce &= 0x00FFFFFF;
  uint8_t paddedLen = (currentMethod == 1) ? ((copyLen + 7) / 8) * 8 : copyLen;
  if (paddedLen == 0) paddedLen = 8;

  buf[0] = 'M';
  buf[1] = currentMethod;
  buf[2] = copyLen;
  buf[3] = (seq >> 8) & 0xFF;
  buf[4] = seq & 0xFF;
  memcpy(buf + 5, &nonce, 3);

  uint8_t plain[16] = {0};
  memcpy(plain, copy, copyLen);

  if (currentMethod == 0) {
    memcpy(buf + 8, plain, copyLen);
    buf[24] = crc8(buf, 24);
  } else if (currentMethod == 1) {
    runXtea(plain, paddedLen, true);
    memcpy(buf + 8, plain, paddedLen);
    buf[24] = crc8(buf, 24);
  } else if (currentMethod == 2) {
    runAesCtr(plain, buf + 8, copyLen, nonce);
    buf[24] = crc8(buf, 24);
  } else if (currentMethod == 3) {
    runAesCcm(plain, buf + 8, copyLen, nonce, buf + 24, true);
  }
  unsigned long t1 = micros();
  lastEncMs = (t1 - t0) / 1000.0;

  if (tamper) {
    buf[8] ^= 0x01;
    if (currentMethod < 3) {
      buf[24] = crc8(buf, 24);   // fix the CRC so only AES-CCM can notice the flipped bit
    }
  }

  bool delivered = false;
  uint8_t attemptsUsed = 0;
  unsigned long tAirStart = micros();

  for (uint8_t attempt = 0; attempt < 5; attempt++) {
    attemptsUsed = attempt;
    ackReceived = false;
    sendRawPacket(buf, 32);

    unsigned long waitStart = millis();
    while (millis() - waitStart < 35) {
      checkReceive();
      if (ackReceived && ackSeq == (seq & 0xFF)) {
        delivered = true;
        break;
      }
    }
    if (delivered) break;
  }

  lastAirMs = (micros() - tAirStart) / 1000.0;
  lastRetries = attemptsUsed;
  updateQuality(delivered, attemptsUsed);

  const char* modeTag = tamper ? "TAMPER" : (isReplay ? "REPLAY" : "NORMAL");
  Serial.printf("TX '%s' | Method:%s | CH:%d | Mode:%s | Status:%s | Enc:%.3fms | Air:%.3fms | Retries:%d\n",
                copy, methodNames[currentMethod], currentChannel, modeTag,
                delivered ? "OK" : "FAIL", lastEncMs, lastAirMs, lastRetries);
  Serial.printf("CSV_TX,%s,%d,%d,%s,%s,%.3f,%.3f,%d\n",
                methodNames[currentMethod], currentChannel, copyLen,
                modeTag, delivered ? "OK" : "FAIL",
                lastEncMs, lastAirMs, lastRetries);
  telemetryAdd("TX", currentMethod, seq, copy, hexStr(buf + 8, paddedLen), lastEncMs, lastAirMs, lastRetries,
               delivered ? "ACK" : "TIMEOUT", tamper ? "tamper" : (isReplay ? "replay" : "single"));   // WEB

  if (delivered) {
    sentOk++;
    markAlive();
    setStatus(tamper ? "Tamper Sent" : (isReplay ? "Replay Sent" : "Sent OK"), 1500);
  } else {
    sentFail++;
    memcpy(txMsg, copy, copyLen + 1);
    txLen = copyLen;
    setStatus("Send Failed", 1500);
  }
  redraw();
}

// ---------- دالة تنفيذ الأكواد (#) ----------
bool handleCommand(const char *cmd) {
  if (cmd[0] != '#') return false;

  if (strcmp(cmd, "#0") == 0) {
    infoUntil = millis() + 6000;
    redraw();
    return true;
  }
  else if (strcmp(cmd, "#1") == 0) {
    currentChannel = 115;
    radio.stopListening(); radio.setChannel(currentChannel); radio.startListening();
    setStatus("Set CH:115", 2500);
  } 
  else if (strcmp(cmd, "#2") == 0) {
    currentChannel = 6;
    radio.stopListening(); radio.setChannel(currentChannel); radio.startListening();
    setStatus("Set CH:06", 2500);
  }
  else if (strcmp(cmd, "#3") == 0) {
    runBurstTest();
    return true;
  }
  else if (strcmp(cmd, "#4") == 0) {
    strcpy(txMsg, "REPLAY_TEST1");
    txLen = strlen(txMsg);
    sendMessageWithFlags(false, true);
    return true;
  }
  else if (strcmp(cmd, "#9") == 0) {
    sentOk = 0; sentFail = 0; rxOk = 0; rxBad = 0;
    txSeq = 1; lastRxSeq = 0; linkQuality = 100;
    resetCount++;   // WEB: new epoch
    deriveSessionKey(0);
    rxLen = 0;
    setStatus("Counters Reset", 2500);
    Serial.println("=== COUNTERS & SESSION KEY RESET ===");
    redraw();
    return true;
  }
  else if (strcmp(cmd, "#10") == 0 || strcmp(cmd, "#11") == 0 || strcmp(cmd, "#12") == 0 || strcmp(cmd, "#13") == 0) {
    currentMethod = cmd[2] - '0';
    setStatus(methodNames[currentMethod], 1500);
  } 
  else {
    setStatus("Invalid Code", 1500);
  }
  rxLen = 0;
  redraw();
  return true;
}

void sendMessage() {
  if (txLen == 0) { setStatus("Empty", 1000); redraw(); return; }
  if (txMsg[0] == '#') {
    char copy[MAX_TEXT + 1];
    memcpy(copy, txMsg, txLen + 1);
    txLen = 0; txMsg[0] = '\0';
    handleCommand(copy);
    return;
  }
  sendMessageWithFlags(false, false);
}

// ---------- دالة الاستقبال والتحقق الأمني ----------
// ---------- دالة الاستقبال والتحقق الأمني ----------
void checkReceive() {
  if (!radio.available()) return;

  uint8_t len = radio.getDynamicPayloadSize();
  if (len < 2 || len > 32) { radio.flush_rx(); return; }

  uint8_t buf[32] = {0};
  radio.read(buf, len);

  if (buf[0] == 'A' && len >= 3) {
    if (crc8(buf, 2) == buf[2]) {
      ackSeq = buf[1];
      ackReceived = true;
      markAlive();
    }
    return;
  }

  if (buf[0] == 'P') {
    if (crc8(buf, len - 1) == buf[len - 1]) markAlive();
    return;
  }

  if (buf[0] == 'M' && len == 32) {
    uint8_t method = buf[1];
    uint8_t origLen = buf[2];
    uint16_t seq = ((uint16_t)buf[3] << 8) | buf[4];
    uint32_t nonce = 0;
    memcpy(&nonce, buf + 5, 3);

    if (origLen > MAX_TEXT || method > 3) return;

    uint8_t ackBuf[3] = {'A', (uint8_t)(seq & 0xFF), 0};
    ackBuf[2] = crc8(ackBuf, 2);
    sendRawPacket(ackBuf, 3);
    markAlive();

    // 1. فحص Anti-Replay Attack
    if (seq <= lastRxSeq && lastRxSeq != 0) {
      rxBad++;
      updateQuality(false, 5);
      Serial.printf("RX [%s] -> REPLAY ATTACK BLOCKED! (seq=%u <= last=%u)\n", methodNames[method], seq, lastRxSeq);
      Serial.printf("CSV_RX,%s,%d,%d,REPLAY_REJECTED,%lu,%lu\n",
                    methodNames[method], currentChannel, origLen, rxOk, rxBad);
      telemetryAdd("RX", method, seq, "", "", NAN, NAN, 0, "REPLAY_BLOCKED", "");   // WEB
      if (origLen == 12) {
  setStatus("Replay Attack!", 3500);
  redraw();
    }
      return;
    }

    // 2. مزامنة مفتاح الجلسة تلقائياً
    uint8_t pktEpoch = (seq - 1) / 10;
    if (pktEpoch != currentKeyEpoch) {
      deriveSessionKey(pktEpoch);
      Serial.printf("RX KEY SYNC -> Epoch: %d\n", currentKeyEpoch);
    }

    // 3. فك التشفير والتحقق من سلامة البيانات
    uint8_t plain[17] = {0};
    bool valid = false;

    if (method == 0) {
      valid = (crc8(buf, 24) == buf[24]);
      if (valid) memcpy(plain, buf + 8, origLen);
    } else if (method == 1) {
      valid = (crc8(buf, 24) == buf[24]);
      if (valid) {
        uint8_t paddedLen = ((origLen + 7) / 8) * 8;
        if (paddedLen == 0) paddedLen = 8;
        uint8_t tmp[16];
        memcpy(tmp, buf + 8, paddedLen);
        runXtea(tmp, paddedLen, false);
        memcpy(plain, tmp, origLen);
      }
    } else if (method == 2) {
      valid = (crc8(buf, 24) == buf[24]);
      if (valid) runAesCtr(buf + 8, plain, origLen, nonce);
    } else if (method == 3) {
      valid = runAesCcm(buf + 8, plain, origLen, nonce, buf + 24, false);
    }

    if (!valid) {
      rxBad++;
      updateQuality(false, 5);
      Serial.printf("RX [%s] -> AUTH/CRC FAILED! (rxBad=%lu)\n", methodNames[method], rxBad);
      Serial.printf("CSV_RX,%s,%d,%d,REJECTED,%lu,%lu\n",
                    methodNames[method], currentChannel, origLen, rxOk, rxBad);
      telemetryAdd("RX", method, seq, "", hexStr(buf + 8, origLen), NAN, NAN, 0,
                   method == 3 ? "BAD_TAG" : "CRC_FAIL", "");   // WEB (BAD_TAG = tag mismatch, CRC_FAIL = CRC mismatch)
      setStatus("Auth/CRC Error", 3500);
      redraw();
      return;
    }

    lastRxSeq = seq;
    rxLen = origLen;
    memcpy(rxMsg, plain, rxLen);
    rxMsg[rxLen] = '\0';
    scrollPos = 0;
    rxOk++;
    updateQuality(true, 0);
    Serial.printf("RX [%s] '%s' (seq=%u, KeyEpoch=%d) -> OK\n", methodNames[method], rxMsg, seq, currentKeyEpoch);
    Serial.printf("CSV_RX,%s,%d,%d,ACCEPTED,%lu,%lu\n",
                  methodNames[method], currentChannel, origLen, rxOk, rxBad);
    telemetryAdd("RX", method, seq, rxMsg, hexStr(buf + 8, method == 1 ? ((origLen + 7) / 8) * 8 : origLen),
                 NAN, NAN, 0, "ACK", "");   // WEB
    if (strncmp(rxMsg, "PKT_", 4) != 0) {
      setStatus("Received OK", 1500);
      redraw();
    } else if (strncmp(rxMsg, "PKT_01", 6) == 0 || strncmp(rxMsg, "PKT_20", 6) == 0) {
      redraw();
    }
  }
}


void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n--- BOOTING TEST ---");

  deriveSessionKey(0);

  lcd.init();
  lcd.backlight();
  lcd.createChar(0, chOk);
  lcd.createChar(1, chLost);
  lcd.clear();
  lcd.print("LCD OK! Init RF");
  Serial.println("1. LCD Initialized!");

  if (!radio.begin()) {
    lcd.setCursor(0, 1);
    lcd.print("NRF not found!");
    Serial.println("ERROR: nRF24 not responding!");
    while (true) delay(1000);
  }
  Serial.println("2. nRF24 Initialized!");

  radio.setPALevel(RF24_PA_LOW);
  radio.setDataRate(RF24_1MBPS);
  radio.setChannel(currentChannel);
  radio.setCRCLength(RF24_CRC_16);
  radio.enableDynamicPayloads();
  radio.setRetries(0, 0);

  radio.openWritingPipe(peerAddr);
  radio.openReadingPipe(1, myAddr);
  radio.startListening();

  setStatus("Searching...", 2000);
  redraw();
  Serial.println("3. System Ready!");

  bootId = String(esp_random(), HEX);   // WEB
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  lastWifiTry = millis();
}

void loop() {
  checkReceive();
  telemetryLoop();   // WEB
  unsigned long now = millis();

  if (now - lastPing >= PING_MS) {
    lastPing = now;
    uint8_t pingBuf[2] = {'P', 0};
    pingBuf[1] = crc8(pingBuf, 1);
    if (sendRawPacket(pingBuf, 2)) markAlive();
    updateLink();
  }

  if (now - lastTick > 350) {
    lastTick = now;
    if (rxLen > 16) scrollPos = (scrollPos + 1) % (rxLen + 3);
    updateLink();
    redraw();
  }

  if (txLen > 0 && txMsg[0] == '#' && !hintShown && now - lastKeyAt >= 2000) {
    hintShown = true;
    setStatus(codeHint(txMsg), 4000);
    redraw();
  }

  char key = keypad.getKey();
  if (!key) return;

  Serial.print("Key pressed: "); Serial.println(key);
  lastKeyAt = millis();
  if (hintShown) { hintShown = false; setStatus(nullptr, 0); }

  if (key == '*') {
    sendMessage();
  } else if (key == '#') {
    // # always starts a fresh code: it clears whatever was typed and puts # first, in one press.
    txMsg[0] = '#'; txMsg[1] = '\0'; txLen = 1;
    redraw();
  } else if (key == 'D') {
    if (txLen > 0) txMsg[--txLen] = '\0';
    redraw();
  } else if (key == 'A') {
    rxLen = 0;
    rxMsg[0] = '\0';
    txLen = 0;
    txMsg[0] = '\0';
    scrollPos = 0;
    hasStatus = false;
    infoUntil = 0;
    lcd.init();
    lcd.backlight();
    lcd.createChar(0, chOk);
    lcd.createChar(1, chLost);
    setStatus("Screen Reset", 600);
    redraw();
  } else if (key == 'B') {
    currentMethod = (currentMethod + 1) % 4;
    rxLen = 0;
    redraw();
  } else if (key == 'C') {
    sendMessageWithFlags(true, false);
  } else {
    if (txLen < MAX_TEXT) {
      txMsg[txLen++] = key;
      txMsg[txLen] = '\0';
    }
    redraw();
  }
}
