# Performance and test record

The frame target is 60 FPS across the title, exploration, Battery, Smooth, Cinematic, Ultra and Adaptive. The acceptance goal on iPhone XS Max is at least 50 FPS in every complete one-second window. This has **not** been validated on an A12 device. Individual frame spikes are reported separately.

## Test environment and results

Production preview on Windows, Playwright Chromium with hardware-accelerated AMD Radeon Graphics via D3D11, 896 × 414 CSS pixels, one-minute seeded rail. See the [run report](docs/benchmark.json). These are desktop browser timings. Reproduce on a phone using the [device checklist](IOS-COMPATIBILITY.md).

| Profile | Mean FPS | Lowest one-second FPS | p50 / p95 / p99 ms | Frames over 20 ms | Worst frame ms |
| --- | ---: | ---: | --- | ---: | ---: |
| Adaptive | 59.89 | 55.99 | 16.7 / 17.0 / 17.2 | 3 | 66.6 |
| Smooth | 59.87 | 56 | 16.7 / 17.0 / 17.2 | 3 | 83.4 |

A previous Smooth trial included a 47.21 FPS interval near the return from the sky. A short excursion now retains a bounded set of hidden submerged meshes for reuse. The benchmark measures both slow frames and throughput. An average near 60 can hide stutters. Results vary with scheduling, other applications and power state.

- Production build, type checking and static checks cover project-relative links, icons, manifest, GLB and the cache inventory. Tests regenerate eight districts at three detail levels, compare deterministic buffer hashes and collision proxies, validate attributes and indices, and sample the seeded camera loop at 3,601 times.
- Chromium and desktop WebKit passed portrait and landscape rendering, tap, mouse and keyboard interaction, quality and atmosphere changes, automatic travel override, Photo Mode, simulated visibility change, WebGL loss and restoration, full download and an offline reload retaining camera, settings, visits and the guardian model. Chromium also passed touch dragging and Web Audio activation, mute, suspension and resumption. The Windows WebKit build lacked Web Audio.
- A local two-version Chromium test installed a second worker, waited for opt-in activation, verified old-cache cleanup, compared settings and camera, and checked all files in offline mode with zero server requests.
- A rendered minute of Lucid Dream and separate accelerated 15-minute camera simulations exercised automatic travel. This does not constitute a 15-minute sustained GPU or thermal test. The additional five- and fifteen-minute benchmark choices remain for physical-device testing.
- Actual [title](docs/screens/title.jpg), [approach](docs/screens/approach.jpg), [portrait](docs/screens/portrait.jpg) and realm screenshots are captured from WebGL. Iteration reduced blown shafts and haze, moved foreground foliage away from the passage, changed the island silhouette, and fixed stale disposal listeners after a WebGL reset.

## Controller and metering

Adaptive starts at level 4. A 180-frame ring stores recent frame intervals. The controller checks roughly every 900 ms. A mean below 50 or median above 20 ms triggers a two-level reduction. Sustained p95 above 20 ms or mean below 56 reduces one level with a cooldown. Sustained headroom allows a slow recovery, at most one step per 22 seconds. The controller uses elapsed time without inferring temperature. Fixed profiles leave quality unchanged for comparisons.

Internal scale spans 0.76–1.60 with a total pixel cap. Quality changes the lens taps, shaft detail, water normals, particle count, local and distant animal detail, steering cadence, vegetation and district tessellation. Staggered geometry replacement limits uploads. The GPU timer samples asynchronously if the disjoint timer extension exists. The frame loop never waits for a query. CPU update is a moving average. Render submission is CPU wall time around drawing. Estimated resource MiB counts attached geometry arrays, the atlas, the main render target, depth and a presentation buffer. It omits driver caches, other system surfaces and JavaScript allocations.

## Benchmark protocol

Open **Dive settings → Performance Observatory**. Select one, five or fifteen minutes and press **Start benchmark**. Choose the same atmosphere, orientation and power state for each run. Each minute repeats the camera rail with seed `0x5a5843`. Wildlife continues swimming independently. Stopping early marks a run incomplete. The last twelve summaries are kept locally.

**Export JSON report** contains a current snapshot and stored runs. The live sample uses a sliding window and the benchmark summary uses all measured frames. The minimum uses non-overlapping intervals accumulated until at least 1000 ms, excluding partial windows. Check `minWindowFPS`, `windowsBelow50`, `framesOver20ms`, `worstFrameMs` and `contextLosses` alongside mean FPS. Unknown GPU time is marked pending or unsupported. The browser user agent appears in the exported file. No report is uploaded by the app.
