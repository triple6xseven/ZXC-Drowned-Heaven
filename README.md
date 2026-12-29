# ZXC — The Drowned Heaven

[Enter the Dream](https://triple6xseven.github.io/ZXC-Drowned-Heaven/) · [iPhone guide](IOS-COMPATIBILITY.md) · [Measured results](PERFORMANCE.md)

![A sunlit manta above the steps of the Floating Sanctuary](docs/screens/sanctuary.jpg)

Swim through a cathedral, follow a ray over the stairs, or watch a whale pass between the islands above the waves. Five connected realms share one continuous ocean. There are no timers, enemies or compulsory objectives. All simulation, rendering and audio run locally.

## Install on iPhone

1. Open [the HTTPS app](https://triple6xseven.github.io/ZXC-Drowned-Heaven/) in Safari. Choose **Share → Add to Home Screen** and open the new ZXC icon while online.
2. Tap **Enter the Dream**. In the top-right settings open **Offline world → Download Entire World**. Wait for **Ready offline**. Keep the app open during this step.
3. Try reopening it in Airplane Mode. Settings, pose, discovered realms and performance reports stay on the device. Install first and download from the installed app so the correct storage is populated.

Landscape offers the widest view. Portrait works too. Sound starts only after a gesture. Use **Sound → Silent mode** to mute everything. Accept an update banner when ready for a short reload.

## Controls

| Intent | Touch | Mouse and keyboard |
| --- | --- | --- |
| Swim and strafe | Drag the left third of the screen. Enable the joystick for a visible guide. | WASD, hold Shift for speed |
| Look | Drag elsewhere | Drag or arrow keys |
| Rise or descend | Right-hand chevrons | E or Space, Q or C |
| Disturb water | Tap or hold | Click or hold |
| Follow a nearby ray, whale or jellyfish | Tap the animal | Click the animal |
| Leave automatic travel | Start moving | Move or drag |
| Settings | Sliders at the top right | Esc |
| Hide or restore controls | Hide interface, then double-tap to restore | H |

In **Movement**, adjust sensitivity, enable Motion comfort or request gyro permission. **Return to the Sanctuary** returns to the opening arch without clearing discoveries.

## Where to go

From the Floating Sanctuary, swim straight through the arch into the Cathedral of Silence. Head right through the transept toward the Bioluminescent Forest. Descend beyond the luminous kelp to enter the Infinite Abyss, or rise through the waves to the Surface of Dreams.

| [Cathedral](docs/screens/cathedral.jpg) | [Forest](docs/screens/forest.jpg) |
| --- | --- |
| ![Cathedral](docs/screens/cathedral.jpg) | ![Forest](docs/screens/forest.jpg) |
| [Abyss](docs/screens/abyss.jpg) | [Surface](docs/screens/surface.jpg) |
| ![Abyss](docs/screens/abyss.jpg) | ![Surface](docs/screens/surface.jpg) |

**Free Dive** starts in manual control. **Lucid Dream** plans a changing voyage. **Sanctuary** drifts close to the current view. **Creature Companion** selects a nearby animal. **Abyss** takes the deep route. **Endless Drift** moves continuously. **Photo Mode** hides the controls and suppresses touch waves for composition.

The eight atmospheres are Azure Heaven, Golden Hour, Violet Dream, Midnight Ocean, Emerald Sanctuary, Crimson Eclipse, Pure Abyss and Aurora Waters. Start with **Adaptive**. In the [recorded one-minute desktop Chromium run](docs/benchmark.json), Adaptive averaged 59.89 FPS; its slowest complete one-second window was 55.99 FPS. That measures a Windows Radeon GPU, not an iPhone. Use the [device checklist](IOS-COMPATIBILITY.md) to compare your own run.

## Local setup

Use Node.js 24 and npm. The lockfile pins tool versions.

```sh
npm ci
npm run dev
npm run build
npm test
npm run preview -- --port 4187
```

Open the printed server address with `/ZXC-Drowned-Heaven/`. The production preview is available at [localhost](http://localhost:4187/ZXC-Drowned-Heaven/). The development server disables offline registration.

On Windows, right-click **Launch.ps1** and choose **Run with PowerShell** or run `.\Launch.ps1`. It checks Node and the dependency lock, builds, verifies assets and serves the production preview on port 4173. Connect the phone to the same trusted Wi-Fi and open the displayed LAN URL. Check private-network firewall permissions and Wi-Fi client isolation if necessary. The script changes no firewall or execution policies. Use the public HTTPS address for the installed experience.

## Deployment and verification

Push to `main` to run [Publish the ocean](.github/workflows/pages.yml). GitHub Pages must use GitHub Actions as its source. Only successful type checking, building and asset checks lead to deployment. The uploaded artifact contains the complete `dist/` tree. It can also be hosted unchanged under `/ZXC-Drowned-Heaven/` on a static HTTPS server. Serve JavaScript as JavaScript and keep the service worker at that path. No PC or runtime secret is needed.

```sh
npx playwright install chromium webkit
node scripts/smoke.mjs http://localhost:4187/ZXC-Drowned-Heaven/ chromium
node scripts/smoke.mjs http://localhost:4187/ZXC-Drowned-Heaven/ webkit
node scripts/update-test.mjs
node scripts/views.mjs http://localhost:4187/ZXC-Drowned-Heaven/ docs/screens
node scripts/bench.mjs http://localhost:4187/ZXC-Drowned-Heaven/ chromium 1 Adaptive Smooth Lucid
node scripts/verify.mjs --public
```

The public check compares the served bytes with a matching production build. Use `?inspect` to expose local diagnostics to the test scripts. Reports are downloaded locally on request.

[Architecture](ARCHITECTURE.md) · [Rendering](RENDERING.md) · [Performance](PERFORMANCE.md) · [iOS compatibility](IOS-COMPATIBILITY.md) · [Asset inventory](ASSETS.md)
