# Rendering the drowned world

## Light and material

The camera starts in front of a pointed archivolt. One directional source projects caustics along the light vector across architecture, terrain and animals. Vertex colors carry occlusion and indirect tints from the procedural builders. Custom GLSL combines normal-based diffuse light, view-dependent Fresnel, gloss, directional specular and analytical sky and stained-glass reflections. These are inexpensive approximations to physical light transport. The local reflections are analytical lobes. No cubemap captures, volumetric ray marching, hardware ray tracing or temporal reconstruction are required.

The 512² mipmapped WebP atlas packs noise, folded wave slopes and a caustic field made by accumulating displaced subpixel samples. WebP keeps this single packed texture small without a Basis transcoder or KTX2 runtime. Its decoded GPU footprint is larger than its transfer size. Two moving coordinate systems break up repetition. The tide and suspended reservoirs use moving boundaries and perturbed normals for Fresnel, displaced light and approximate refraction. Above the sea the sky, horizon, cloud field and waterfalls replace the underwater ceiling.

## Optical path

Channel-dependent transmittance follows `exp(-extinction * distance)`. Depth, direction, forward scatter and local bioluminescence influence the in-scattered radiance. Eight atmosphere presets interpolate extinction, sun direction, sunlight, water and emission colors. The same selection alters the soundscape. Shaft meshes depth-test against opaque architecture and fade toward the viewer. Some transparent intersections and shifts between geometry levels can remain visible up close.

The world renders to a scaled half-float target where supported, falling back to RGBA8. A single presentation pass combines distortion, spatial resampling, restrained sharpening and local highlight diffusion, filmic tone mapping, vignette and sRGB conversion. At low quality it omits extra taps. Motion comfort removes the lens wobble and reduces camera movement.

## Composition

The five realms share continuous coordinates, with eight generation districts. Low-cost distant meshes, analytical horizon and extinction substitute for distant high-detail content. Schools and large animals use instanced meshes with vertex-driven fins, tails, gills, bells and trailing tissue. The art is stylized, particularly the bioluminescent forest and the hovering islands. Terrain contacts, occlusion and animal steering use approximations. The experience has finite navigable bounds.
