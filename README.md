# Vuốt Tóc Wild

Game view and menus are in game.html, play.mjs and model.mjs. Rebuild public/wild3.js using sh prepare.sh. The root route serves the markup with a fresh cache check. The optional offline build runs via gift.py and keeps scores on the device.

## Model
Run blender -b -t 4 --factory-startup --python-exit-code 1 -P sculpt.py from the root to regenerate public/bust.bin and /tmp/Wild-Sydney.blend from public/wild-photo.webp. The front-facing UV rig is optimized for small rotations. Original cartoon scripts are retained under legacy.

## Shared scoreboard
The same-origin /api/scores route uses a D1 DB binding. On start, only a random round identifier and a timestamp are recorded. Abandoned rounds expire after 24 hours. On public submission the server derives the score from strokes, storing the nickname, score and completion time once per round. GET returns only the top 10 names and scores. No legacy scores are uploaded. The game is casual and allows duplicate nicknames. No guarantee of competitive anti-cheat.

## Check
Run node verify-wind.mjs for achievement, scoring and timing checks. Run node verify.mjs to exercise the scoring route using the schema migrations against an in-memory SQLite database and check the 3D rig. Use npm run db:generate for future changes to db/schema.ts.
