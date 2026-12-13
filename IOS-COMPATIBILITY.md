# iPhone XS Max · iOS 18

Designed for Safari and the installed standalone web app. Physical A12 performance, thermal behavior, sensor accuracy, audio interruptions, display cutouts and Home Screen lifecycle remain unverified. The desktop WebKit build used here has no Web Audio context. Chromium audio testing cannot establish iPhone audio compatibility.

## Design choices

- WebGL 2 with Three.js, native pointer events, resize observation, a dynamic viewport and safe-area insets. No orientation lock or full-screen request.
- A 180 px Apple touch icon plus 192 and 512 px manifest icons. The start URL, scope, icon links and worker stay within the project path.
- Adaptive starts with 1.18 internal pixels per CSS pixel, lowers rendering cost under sustained pressure and keeps the target at 60 FPS. The device's native 3× density is never the default. The lightest tier can reach 0.76× to prioritize frame delivery.
- No gyro request until the Movement switch is chosen. A denied or unsupported request leaves manual steering available. All sound is synthesized after a gesture. Audio settings and discoveries use browser storage.
- Install while online. Open the Home Screen icon, enter, then use **Offline world → Download Entire World**. Repeat this step after clearing app data or if iOS reclaims site storage.

## Acceptance run on the phone

1. Note iOS version, power mode, battery level, ambient conditions and screen orientation. Open the [production URL](https://triple6xseven.github.io/ZXC-Drowned-Heaven/) in Safari. Check the first launch, text, controls and silent mode. Install via Share → Add to Home Screen.
2. Start the icon online. Verify the standalone viewport, icon, both landscape directions and portrait with the notch. Try two simultaneous thumbs, steering, ascent, descent, tap, hold and gyro allow/deny paths.
3. Save the entire world. Change the preset, move and visit a second realm. Background and resume. Close and relaunch in Airplane Mode. Check the guardian, stained glass, audio, pose and visited list. Restore connectivity.
4. Choose **Performance Observatory**. Run one minute in Adaptive and Smooth from the same orientation. Run five and fifteen minutes in Adaptive to check sustained performance. Export each JSON report to Files. Repeat after a normal device cooldown. Do not mix background intervals into a controlled trial.
5. The goal is 60 FPS with a minimum of 50 FPS per complete one-second measurement window. Inspect the worst frame, frames over 20 ms, p95 and p99 separately. Flag any missed window, repeated stalls, memory growth, context losses, audio interruption or input lag. Check battery saving and normal power separately. A device or OS frame limit cannot be overridden by a web page.
6. Confirm application updates from the banner with an existing saved pose and full cache. Recheck offline startup. Test a real interruption such as locking the screen, then confirm sound and motion recover.
