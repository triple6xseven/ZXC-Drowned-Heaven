# Asset inventory

The project uses original procedural artwork and synthesis. No model, soundtrack, scene, logo, font file or texture from another game is included. Original project assets are published here without a separate redistribution license.

| Files | Source and reproduction |
| --- | --- |
| `public/icons/mark.svg`, `ray-180.png`, `ray-192.png`, `ray-512.png` | Original manta emblem. Run `node scripts/icons.mjs` to rasterize with Sharp. |
| `public/prism.webp` | Project noise, caustic and normal atlas. Rebuild with `node scripts/atlas.mjs`. |
| `public/world/seraph.glb` | Original winged guardian. Run `node scripts/build-world.mjs` with Node 24. |
| Terrain, architecture, luminous flora, sculpture bases, islands | Generated from project code in `src/geo`. |
| Marine anatomy, textures, animation | Original parametric surfaces and procedural pigments in `src/fauna`. |
| Underwater currents, music, animal calls | Oscillators, noise, envelopes and filters in `src/audio.ts`. |
| Interface | Inline SVG and locally available system typefaces. |
| Screenshots | Captured by Playwright from the running project, excluded from the hosted payload. |

Three.js including its add-ons is distributed under the [MIT license](public/three-license.txt), also shipped with the application. Vite, TypeScript, Playwright and Sharp are development tools. See `package-lock.json` for exact package versions, integrity hashes and their license identifiers.
