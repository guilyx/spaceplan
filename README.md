# Spaceplan

Plan a room in 3D, check that everything fits and opens, see it photo-real or inside your own scan of the room, change it by asking Claude, and get a shopping list with real UAE prices.

Self-hosted and open source. Everything runs in the browser: rooms are saved in local storage, your Anthropic key never touches a server of ours (there isn't one), and scans never leave your device.

## What it does

- **Plan, 3D, Photo-real, Scan** views of the same room.
  - *Plan*: top-down, drag things around.
  - *3D*: orbit, the walls between you and the room cut away. Night mode turns on the RGB lights.
  - *Photo-real*: a progressive path tracer ([three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer)). Hold still and it sharpens; save the image.
  - *Scan*: load a Gaussian-splat scan of your real room (`.ply`, `.spz`, `.splat`, `.ksplat` from Polycam, Scaniverse, Luma, Postshot…) with [Spark](https://sparkjs.dev), line it up with the plan, hide the planned walls, and see the new furniture inside the real room.
- **Checks** run on every change: items through walls, overlaps, door swings, closet door squares, drawer pull-outs, walkway width (widest path on a 5 cm grid, 75 cm target, 60 cm minimum), TV viewing distance, monitor height.
- **AI**: type “make it cosier” or “add a second chair and keep the walkway 80 cm”. Claude edits the room through one tool, sees the checks after each change and fixes what it broke. Every change can be undone.
- **Shop**: products linked to items, grouped by retailer, with a total. IKEA UAE prices were read on ikea.com/ae; Amazon.ae prices are as listed on Amazon (it blocks automated page reads), so the app marks them and says to confirm. Export as CSV.
- **Swap products in place**: select an item that has alternatives (gaming chairs, lounge seats, TV benches) and swipe through them under the view or press ← →. The model takes the product's real size, style and colours, keeps its back to the wall, and the photo-real view re-renders with it. Out-of-stock items are marked.
- **Exact 3D models**: give any item a `.glb`/`.gltf` (a URL, or upload one; uploads stay in the browser's IndexedDB) and it replaces the drawn model, scaled into the item's size. Products can also carry a `model` URL.
- Items can sit on other items (screens on a desk), be built-ins (closet, cabinets), or be things you already own (left out of the total).
- Undo/redo, layers, lock/hide, import/export `.json`, several rooms saved per browser, works on a phone.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

`dist/` is plain static files with relative paths, so it can go on any static host (GitHub Pages, Netlify, Cloudflare Pages, an S3 bucket, `python -m http.server`).

### GitHub Pages

The workflow in `.github/workflows/pages.yml` builds and deploys on every push to `main`. Turn it on once: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### AI

Open **Menu → Settings**, paste an Anthropic API key, pick a model (default `claude-sonnet-5-5`). Requests go straight from the browser to `api.anthropic.com` with the `anthropic-dangerous-direct-browser-access` header. Anyone with access to that browser profile can read the key, so use a key with a spending limit.

## The room file

A room is one JSON document (`src/model/types.ts`). Metres; floor is `x ∈ [0, w]`, `z ∈ [0, l]`, `y` up; walls N (`z = 0`), S, W (`x = 0`), E. Each item has a kind, a centre, a turn (`rot`, degrees: 0 faces +z, 90 faces +x, −90 faces −x, 180 faces −z), a size, optional `parent`, kind-specific `props`, and linked `products`.

## Adding things

- **A new kind of furniture**: add it to `src/model/catalog.ts` (sizes, short description the AI also reads) and a builder in `src/three/builders.ts` (draw it centred, base at y = 0, front facing +z).
- **A product**: add it to `src/model/products.ts` with the retailer URL, price in AED, and the date you checked it.
- **A check**: add it to `src/model/checks.ts`.

## Layout of the code

```
src/model     room document, catalog, products, geometry, checks, store (undo, saving)
src/three     Viewport (scene, cameras, picking, gizmo, cut-away), builders, photoreal, scan
src/ai        Claude tool loop
src/ui        React panels
```

## Licence

MIT
