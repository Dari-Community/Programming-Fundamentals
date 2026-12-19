Recording helpers for PR #47. Copy shots-demo.html/.tsx to the repo root, run `npx vite --port 4321`,
install playwright in /tmp/pw (`npm i playwright && npx playwright install chromium`), then `node shots.js seq dark` (video),
`node shots.js probe light|dark` (frames) or `node shots.js home` (winter home, light+dark; NARROW=1 for 360 px).
