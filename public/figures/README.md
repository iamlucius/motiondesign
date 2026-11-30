# Figures

Drop your public-domain photos here. LUCIUS dithers them into white dots at runtime.
Each name is tried as `.png`, `.webp`, `.jpg`, then `.jpeg`. The first one found is used.

| File name    | Where it appears                                         |
| ------------ | -------------------------------------------------------- |
| `column-1.*` | Lock screen, left column (tallest)                       |
| `column-2.*` | Lock screen, middle column                               |
| `column-3.*` | Lock screen, right column (shortest)                     |
| `column.*`   | Used for any of the three above that is missing          |
| `bust.*`     | Hub: the faint figure behind the header                  |
| `statue.*`   | Hub: used if there is no `bust.*`                        |

If a file is missing, a procedurally drawn fluted column (or bust) is used instead.

Tips:
- **Cut-out PNGs on a transparent background give the cleanest result.** Photos with a
  dark, plain background are next best. Busy or bright skies turn into noise.
- Use tall portrait crops for the columns and a head-and-shoulders crop for the bust.
- 600–1500 px on the long edge is plenty.
- Preview them at `http://localhost:5173/lab`.
