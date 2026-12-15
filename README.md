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

## Aegi, the robot guide (add-on)

Aegi is an optional layer on top of the site. It explains each packet in one short line, follows the kit step by step, offers a guided tour, and lets the student pick in Packet Journey between reading the text or having Aegi explain each step. In Aegi mode, each step gets its own deeper notes (from `public/buddy/journey-deep.js`, written to match the firmware) and a small box to ask about that same step before moving on. Questions are kept per step until the page is refreshed, and free questions go to Gemini with that step's details as context, falling back to the built-in answers when Gemini is off. The chat answers with Google Gemini when a key is set, and with built-in answers when it is not.

The Live page has a practice keypad laid out like the kit. Type a code and press `*` as Enter to see what it does on the kit; if a code sits unfinished for 2 seconds, Aegi says where you stopped and offers the ways to finish it. It only explains: it sends nothing to the boards. The kit itself shows the same kind of hint on its LCD after 2 seconds on an unfinished `#` code.

- Files: `public/buddy/` (the robot, styles and built-in answers) and `api/chat.js` (Vercel serverless function for Gemini).
- Question bank: `public/buddy/bank.js` holds about 160 ready answers (close to 1,000 ways of asking, in Egyptian Arabic, standard Arabic and English). A question that matches one is answered instantly with no AI call; only new or harder questions go to Gemini. To add one, add a line with the phrasings separated by `|` and the answer.
- Speed: `api/chat.js` tries the fastest model first (`gemini-3.5-flash-lite`), sets thinking to the lowest level, keeps the prompt and the answer short, and streams the reply so the first words show right away. A model that gives nothing for 8 seconds is skipped. AI answers are also kept for the rest of the visit, so a repeated question is instant.
- AI key: set `GEMINI_API_KEY` in Vercel, Project Settings, Environment Variables, then redeploy. Optional `GEMINI_MODEL` picks another model. The key never reaches the browser.
- Turn it off for one visit: add `?buddy=off` to the address.
- Remove it: delete the `buddy/buddy.js` script line in `public/index.html`, the `public/buddy/` folder and `api/chat.js`.
