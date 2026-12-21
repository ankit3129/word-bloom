# word-bloom

A 3D flower made only of words.

**Live site:** <https://ankit3129.github.io/word-bloom/>

Eight names — chellakutty, cutu pie, lemon chamootie, busu, bubu, monkey, sunshine, coco — each become one glowing petal in a point-cloud bloom. Every petal is built from thousands of tiny points sampled from the letters, shaped into a curved 3D ribbon.

![The bloom](https://ankit3129.github.io/word-bloom/preview.jpg)

## Try it

Open `index.html` through a small local web server (browsers block ES modules on `file://`):

```powershell
python -m http.server 8080 --directory word-bloom
```

Then open <http://127.0.0.1:8080/>.

Or double-click `serve.bat` on Windows.

## Controls

| Action | What it does |
| --- | --- |
| Drag | Rotate the bloom |
| Scroll / pinch | Zoom in and out |
| Hover a petal | Brightens it |
| Tap / click a petal, or a name button | Flies the camera to that word and lights it up |
| Tap it again, `Esc`, or click empty space | Let go and return home |
| `←` / `→` | Step through the names |

The bloom spins slowly on its own and starts again after a few seconds of no input.

## What is animated

- **Entrance** — every point flies in from a wide shell and settles into its petal.
- **Shimmer** — points twinkle at their own rhythm, like sparks.
- **Breathing** — the petals slowly open and close, and the whole bloom breathes.
- **Drift** — each point floats a hair, so the surface feels alive.
- **Focus** — the chosen word glows white-hot while the other petals dim.

## Files

- `index.html` — page shell, HUD, import map.
- `styles.css` — dark theme and interface.
- `main.js` — the whole scene: text sampling, petal shapes, shader, controls, UI.
- `vendor/three.module.js`, `vendor/OrbitControls.js` — Three.js r169, stored locally so the site works offline and on any host.
- `serve.bat` — Windows helper to run the local server.

The only optional network request is the Cormorant Garamond font from Google Fonts. If it cannot load, the page falls back to Georgia.

## Put it on the web

It is a plain static site: no build step, no server code.

**GitHub Pages**
1. Create a new repository, e.g. `word-bloom`.
2. Upload the four items inside `word-bloom/` (`index.html`, `styles.css`, `main.js`, `vendor/`).
3. In the repo go to Settings → Pages → Source: `Deploy from a branch` → `main` / `/ (root)`.
4. Wait a minute; the site appears at `https://<your-username>.github.io/word-bloom/`.

**Netlify Drop (no account needed to start)**
1. Go to <https://app.netlify.com/drop>.
2. Drag the `word-bloom` folder onto the page. You get a live link instantly.

**Any static host** (Cloudflare Pages, Vercel, Firebase Hosting, a normal web host): upload the folder as-is.

## Tuning

In `main.js`:

- `WORDS` — the names and each petal's colour.
- `BASE_SIZE` — how thick the points look.
- `QUALITY` — density multiplier; lower it for weaker phones.
- `petalPoint()` — the 3D curve every petal follows: `r0`/`r1` start and end radius, `rise` height, `arc` how early it peaks, `curl` spiral, `cup` how much the ribbon tilts.
- `HOME` / `computeHome()` — default camera framing.
