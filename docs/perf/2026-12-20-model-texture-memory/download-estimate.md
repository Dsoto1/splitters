Sample (variant ours): 52 files
| Kind / size | Maps | Shipped bytes a texel | KTX2 bytes a texel | KTX2 / shipped (whole sample) | per map: least to most |
|---|---:|---:|---:|---:|---|
| colour/1024 | 15 | 0.142 | 0.206 | 1.45 | 1.10 to 2.45 |
| colour/2048 | 10 | 0.127 | 0.177 | 1.39 | 1.17 to 1.80 |
| colour/256 | 4 | 0.164 | 0.362 | 2.21 | 2.01 to 3.93 |
| colour/512 | 41 | 0.103 | 0.184 | 1.78 | 0.96 to 3.29 |
| data/256 | 15 | 0.271 | 0.295 | 1.09 | 0.92 to 1.47 |
| data/512 | 6 | 0.164 | 0.187 | 1.14 | 1.01 to 1.33 |
| normal/1024 | 11 | 0.347 | 0.780 | 2.25 | 1.71 to 3.34 |
| normal/256 | 14 | 0.215 | 0.601 | 2.80 | 1.88 to 4.26 |
| normal/512 | 19 | 0.367 | 0.837 | 2.28 | 1.84 to 2.84 |

| Category | Files with pictures | Pictures | Pictures now MB | as KTX2 (ours) MB, estimate | Change MB |
|---|---:|---:|---:|---:|---:|
| characters: bodies | 2 | 2 | 0.1 | 0.0 | -0.0 |
| characters: first-person arms (unused) | 234 | 468 | 73.3 | 225.5 | +152.2 |
| city | 6 | 33 | 0.8 | 2.0 | +1.2 |
| creatures | 3 | 7 | 0.1 | 0.6 | +0.4 |
| env | 52 | 52 | 2.6 | 1.0 | -1.6 |
| gear | 5 | 5 | 0.3 | 0.2 | -0.1 |
| guns: held high | 92 | 290 | 79.2 | 144.1 | +64.9 |
| guns: held medium | 92 | 290 | 22.3 | 42.9 | +20.7 |
| guns: world | 155 | 433 | 19.2 | 33.0 | +13.8 |
| models/pickups | 12 | 23 | 0.7 | 0.9 | +0.2 |
| models/vehicles | 19 | 32 | 11.4 | 16.1 | +4.8 |
| packs | 6 | 6 | 0.1 | 0.3 | +0.2 |
| props | 596 | 955 | 19.7 | 47.8 | +28.1 |
| **All but the unused arms** | | | 156.4 | 289.0 | +132.6 |

Files within their byte budget now and over it as KTX2 (estimate):
- models/vehicles hero (1600000 bytes): 1 files, e.g. tank_wwii.glb 1.51→1.67
- props hero (1600000 bytes): 2 files, e.g. airliner_shell.glb 1.38→2.38, weapons_cache.glb 1.60→2.29
- props default (400000 bytes): 4 files, e.g. sf_column_pipes.glb 0.24→0.40, sf_wall_astra_broken.glb 0.19→0.45, sf_wall_astra_corner_round.glb 0.14→0.40, sf_wall_cables_tall.glb 0.12→0.41
