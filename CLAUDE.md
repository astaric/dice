# CLAUDE.md

Dice: throw 1–6 realistic 3D dice in the browser, or spin the carrot spinner. Vite + TypeScript, Three.js for drawing, Rapier for physics. Static site, hosted at https://kocka.staric.net.

## Commands

- `npm run dev`: dev server on port 5175 (strict, exposed on the LAN so a phone can connect). Also `dev` in `.claude/launch.json`.
- `npm run dev:phone`: the same over HTTPS on port 5176, with a self-signed certificate the phone warns about once. Needed to try shaking and the wake lock on a phone, without deploying.
- `npm test`: Vitest. The fairness checks are slow, so each is in its own file to run in parallel.
- `npm run build`: `tsc --noEmit && vite build`. `npm run preview` serves the result.
- The language follows the browser until one is chosen in the settings; `?lang=sl` / `?lang=en` overrides both. In dev, `window.__dice` has `sim` and `scene`.

## Architecture

- `src/sim.ts`: all physics and throw state (`ready`, `held`, `shaken`, `rolling`, `done`), no rendering, so it is tested headless. One unit is the side of a die.
- **Fairness:** a throw starts from a uniformly random orientation (`crypto.getRandomValues`), and the result is read from the face that ends up on top (`src/faces.ts`). Never pick a value first or turn a die to match one. A tilted or stacked die is knocked loose and rolls again. After changing the physics, run the tests.
- **Shaking:** the tray is fixed to the phone. `src/motion.ts` turns sensor readings into table axes (iPhone and Android report opposite signs), and `sim.shake()` applies them as forces in the `shaken` state. When the phone calms down, the tilt fades out and the dice settle as after any throw. `SHAKE_*` in `sim.ts` tune the feel.
- `src/scene.ts`: tray, dice and lights; textures are drawn in code. `layout()` fits the tray into the `#tray` element, so CSS decides where it goes, and the simulation takes its table size from it.
- `src/main.ts` wires it together and draws only while something moves. The physics is imported dynamically so that the table shows first; keep `sim.ts` out of static imports (shared constants are in `src/limits.ts`).
- `src/input.ts` (tap, flick, keys, shake), `src/ui.ts` + `index.html` + `src/style.css` (the overlay), `src/i18n.ts` (all text, Slovene and English), `src/sfx.ts` (synthesised knocks), `src/settings.ts`, `src/awake.ts` (keeps the screen on while the page is in view, until 10 minutes pass without a throw; needs HTTPS).
- Dice styles (`DiceStyle` in `src/limits.ts`): ivory, colours, and catan (Cities & Knights: red, yellow and the event die, always three). The event die is an ordinary die with other pictures: `catanEvent()` in `src/faces.ts` maps its pip value to the barbarian ship (1–3) or a city gate, and it is left out of the total.
- The carrot spinner is a mode beside the dice styles (`Mode` in `src/limits.ts`), for a children's board game: 2 steps, 1 + plank, 3 steps, 1 + bridge, mole. `src/spinner.ts` is the logic (where the arrow stops is drawn uniformly; a flick only sets direction and turns), `src/spinnerArt.ts` the SVG card, `src/spinnerView.ts` the movement. The art is our own: do not copy the publisher's characters or logo.
- With `prefers-reduced-motion` the throw is computed at once and only its result is shown.
- Offline: `src/sw.js`, completed by a plugin in `vite.config.ts` into `dist/sw.js` with the list of built files. The app opens from the saved copy; a new build is saved into its own cache and waits, and `src/update.ts` offers a reload. Do not add `skipWaiting()` on install or write to the cache at runtime, or a page could mix two builds. Registered only in a build: try it with `npm run build && npm run preview`.

**Deploy:** `.github/workflows/deploy.yml` tests, builds and publishes `dist/` to GitHub Pages on every push to `main`. Keep every URL relative (`base: './'`). DNS is on Cloudflare: an unproxied CNAME `kocka` → `astaric.github.io`.
