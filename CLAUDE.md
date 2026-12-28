# CLAUDE.md

Dice: throw 1–6 realistic 3D dice in the browser, or spin the carrot spinner. Vite + TypeScript, Three.js for drawing, Rapier for physics. Static site, hosted at https://kocka.staric.net.

## Commands

- `npm run dev`: dev server on port 5175 (strict, exposed on the LAN so a phone can connect). Also `dev` in `.claude/launch.json`.
- `npm run dev:phone`: the same over HTTPS on port 5176, with a self-signed certificate the phone warns about once. Needed to try shaking and the wake lock on a phone, without deploying.
- `npm test`: Vitest, the tests in `src/`.
- `npm run test:fairness`: the slow fairness checks in `fairness/`, each in its own file to run in parallel. Run them only when the throw algorithm changes; CI does not.
- `npm run build`: `tsc --noEmit && vite build`. `npm run preview` serves the result.
- The language follows the browser until one is chosen in the settings; `?lang=sl` / `?lang=en` overrides both. In dev, `window.__dice` has `sim` and `scene`.

## Architecture

- `src/sim.ts`: all physics and throw state (`ready`, `held`, `shaken`, `rolling`, `done`), no rendering, so it is tested headless. One unit is the side of a die.
- **Fairness:** a throw starts from a uniformly random orientation (`crypto.getRandomValues`), and the result is read from the face that ends up on top (`src/faces.ts`). Never pick a value first or turn a die to match one. A tilted or stacked die is freed by jiggling the tray (`NUDGE_*` in `sim.ts`), and lifted out only if it stays jammed. After changing the throw algorithm, run `npm run test:fairness` too.
- **Shaking:** the tray is fixed to the phone. `src/motion.ts` turns sensor readings into table axes (iPhone and Android report opposite signs), and `sim.shake()` applies them as forces in the `shaken` state. When the phone calms down, the tilt fades out and the dice settle as after any throw. `SHAKE_*` in `sim.ts` tune the feel.
- `src/scene.ts`: felt, dice and lights; textures are drawn in code. The camera looks straight down, and `layout()` puts the walls at the screen edges as seen at the height of the top of a die. The simulation takes its table size and `furniture` (blocks and rounded corners) from it. The settings icon (under an invisible button) and the earlier throws beside it are printed on the felt, so dice roll over them; in Catan each throw is marked with a black barbarian ship, or a city gate in its colour with the red die's number, as on the scoreboard (`src/catanArt.ts`). `#tray` only places the spinner.
- `src/board.ts`: the black scoreboard. Under a Dynamic Island or notch the strip behind the status bar is black too, the felt's corners under it are rounded, and the board hangs from it, narrower (iOS blurs that strip in a Home Screen app, so keep shapes and edges out of it); elsewhere it just hangs from the top edge. Its place is worked out from the safe-area insets since a page cannot ask for the screen's shape. Dice bounce off it, and off the island at the side in landscape. It is narrowest where only a total is shown (not Catan or the spinner), and keeps one size for each game, so the obstacle never moves during one. Every rounded corner of the black has the same radius. To see it on a desktop, give `#insets` a padding in devtools and resize.
- `src/main.ts` wires it together and draws only while something moves. The physics is imported dynamically so that the table shows first; keep `sim.ts` out of static imports (shared constants are in `src/limits.ts`).
- `src/input.ts` (tap, flick, keys, shake), `src/ui.ts` + `index.html` + `src/style.css` (the overlay), `src/i18n.ts` (all text, Slovene and English), `src/sfx.ts` (synthesised knocks), `src/settings.ts`, `src/awake.ts` (keeps the screen on while the page is in view, until 10 minutes pass without a throw; needs HTTPS).
- Dice styles (`DiceStyle` in `src/limits.ts`): ivory, colours, and catan (Cities & Knights: red, yellow and the event die, always three). The event die is an ordinary die with other pictures: `catanEvent()` in `src/faces.ts` maps its pip value to the barbarian ship (1–3) or a city gate, and it is left out of the total.
- The carrot spinner is a mode beside the dice styles (`Mode` in `src/limits.ts`), for a children's board game: 2 steps, 1 or plank, 3 steps, 1 or bridge, mole. `src/spinner.ts` is the logic (where the arrow stops is drawn uniformly; a flick only sets direction and turns; where there is a choice, tapping one on the scoreboard notes it in the log), `src/spinnerArt.ts` the SVG spinner and the sky and ground behind it (drawn by `scene.ts` over the whole screen, under the printed log), `src/spinnerView.ts` the movement. The art is our own: do not copy the publisher's characters or logo.
- Opening: the page stays plain dark until the layout has settled (an iPhone web app gets its safe areas late), fades in, then `sim.toss()` throws the dice in from the right of the screen, with the right wall off until they are inside. It counts like any throw: it is scored and logged.
- The instructions are printed on the felt (`scene.ts`), from the start and after a game change, and fade out at the first throw. `#hint` keeps the text for screen readers, and shows only if loading fails.
- `splash.ts` generates the brown iOS startup images (`dist/splash/`) and their tags at build, only for the screens it lists (this is a personal app); add a device there when needed.
- With `prefers-reduced-motion` the throw is computed at once and only its result is shown.
- Offline: `src/sw.js`, completed by a plugin in `vite.config.ts` into `dist/sw.js` with the list of built files. The app opens from the saved copy; a new build is saved into its own cache and waits, and `src/update.ts` offers a reload. Do not add `skipWaiting()` on install or write to the cache at runtime, or a page could mix two builds. Registered only in a build: try it with `npm run build && npm run preview`.

**Deploy:** `.github/workflows/deploy.yml` tests, builds and publishes `dist/` to GitHub Pages on every push to `main`. Keep every URL relative (`base: './'`). DNS is on Cloudflare: an unproxied CNAME `kocka` → `astaric.github.io`.
