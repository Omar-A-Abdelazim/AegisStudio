# AegisStudio

Live monitor and report page for the two-node nRF24 encryption lab (NONE, XTEA, AES-CTR, AES-CCM).

    Node A / Node B (ESP32)  --HTTPS-->  Firebase Realtime Database  <--REST--  website (Vercel)

## Folders
- `public/` the website (static, no build step). Vercel serves this folder.
- `firmware/AegisStudio/AegisStudio.ino` the ESP32 sketch (both nodes, pick `NODE_A` or `NODE_B`).
- `database.rules.json` Realtime Database rules to paste in the Firebase console.

## Setup
1. Firebase console: create a project, create a Realtime Database (locked mode), paste `database.rules.json` under Rules, Publish.
2. Put the database URL in `public/js/config.js` and in the `.ino` (`FIREBASE_URL`), and copy `firmware/AegisStudio/secrets.example.h` to `secrets.h` with the Hotspot name and password (never commit that file).
3. Push to `main`. Vercel redeploys on every push.
4. The Hotspot the boards use needs internet.

## Vercel
Import this repo as a project. Framework preset: Other. Leave the build command empty. `vercel.json` already sets the output folder to `public`.

## Notes
- "Reset session" moves a marker in the database; old rows stay in Firebase (delete the `telemetry` node to wipe them).
- "Load demo data" is local to the browser tab and never written to Firebase.
- Export CSV downloads the rows currently shown (epoch is the last column).
