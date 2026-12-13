# Architecture

The browser owns the entire world. The server serves static files. No telemetry, online account, external font, API service or remote compute is used.

## Data flow

1. Vite builds the HTML, CSS, ES modules and a worker for the project path. The title appears over the first live frame after the initial geometry and shader warm-up.
2. `main.ts` owns the camera, simulation clock, settings, visibility, region visits and one animation loop. Movement feeds `World.constrain`. The current position drives district streaming, optical coefficients, wildlife culling, audio and discovery.
3. `world.ts` asks `geo/sculpt.worker.ts` to build seeded districts. An asynchronous main-thread fallback is available. The worker transfers indexed positions, signed 16-bit normals, colors and bounds. Each material family shares a batch per district. Replacement meshes arrive incrementally. The previous level stays attached until replacement. Retired buffers are disposed.
4. `marine.ts` advances the flock and nine selectable companions. `fauna` provides geometry and vertex programs. The fish query local cells, limit neighbor work and stagger steering. Touch casts against simple proxies, disturbing fish, leaves and light. `audio.ts` uses separate creature, ambience and music buses.
5. `pilot/input.ts`, `pilot/route.ts` and `pilot.ts` separate pointer ownership, shot selection, camera motion and the repeatable benchmark. Free Dive resumes at the saved pose. Automatic travel is opt-in. The benchmark restores the original pose and skips discovery.
6. `optics.ts`, `materials.ts`, `ocean.ts` and `lens.ts` implement the optical model and two render passes. `meter.ts` measures submission, adapts cost and records benchmarks without a synchronous GPU wait.

## Lifetime and offline operation

A hidden document suspends rendering and sound. Resuming resets frame timing. WebGL loss stops the loop and releases old upload handlers. The retained CPU arrays and textures reinitialize on restoration. A final page departure frees worker, renderer, sound, scene and input resources. The back-forward cache path stays resumable.

The build enumerates the complete output in `scripts/offline.mjs` and hashes file names, contents and the worker template. `sw.js` lives at the application root. The worker precaches the shell and all code, including the fallback and geometry worker. The guardian streams when the Sanctuary is near and is also included in **Download Entire World**. All other geometry can be generated offline. Progress counts uncompressed file bytes committed to Cache Storage. A completion marker records the full download. New versions honor this marker before becoming ready. An update checks on return to the foreground and every 15 minutes while online. Applying the banner saves state and reloads once. Old ZXC caches are removed at activation.

Local storage holds `zxc.settings` for choices and discoveries, `zxc.pilot` for pose and viewpoint history, and `zxc.results` for up to twelve runs. The cache update never removes these keys. Data remains local to the browser or installed web app. Clearing site data or OS eviction can remove it. Motion permission is requested in the current session only.
