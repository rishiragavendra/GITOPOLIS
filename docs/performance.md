# Performance

Measured on 26 December 2026: RTX 4060 Laptop GPU, Windows 11, Chrome, development build, a level 8 city.

| Preset | Rendering size | Frames a second | Draw calls | Triangles, shadows included | City built in |
| --- | --- | --- | --- | --- | --- |
| High | 2160 × 1350 | 143 | 90 | 2.43 million | 294 ms |

Phones, integrated graphics and other presets have not been measured. "Auto" picks a starting preset from the GPU and then lowers resolution if the median frame is slow.

| Preset | Resolution cap | Shadows | Ambient occlusion | Bloom | Plants |
| --- | --- | --- | --- | --- | --- |
| Low | 1× | Off | Off | Off | 35% |
| Medium | 1.25× | 2048 | Off | On | 70% |
| High | 1.5× | 4096 | On | On | 100% |
| Ultra | 2× | 4096 | On, full size | On, depth of field in flyover and street | 135% |

Turn on **Settings, Performance readout** to see live numbers. An automated test switches theme six times and checks that the number of geometries on the GPU does not grow.
