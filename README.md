# Personal Research Site

Clean static personal website with a Blog tab and interactive research posts (zero build step, GitHub Pages ready).

## Structure
- `index.html` — Homepage (About, Research interests, Latest writing)
- `site.css` — Shared editorial stylesheet
- `blog/index.html` — Blog archive
- `blog/posts/cross-scale-diffusion-transfer/` — Interactive research post with 1080p60 MP4 animations & qualitative diffusion grids

## Customize your info
Replace `Your Name`, bio text, and social links in:
- `index.html`
- `blog/index.html`
- `blog/posts/cross-scale-diffusion-transfer/index.html` (header brand link)

## Preview locally
```bash
python3 -m http.server 8080
```
Open `http://localhost:8080/`.

## Deploy to GitHub Pages
Push this folder to a GitHub repo (e.g. `<username>.github.io`) and enable **Settings → Pages → Deploy from branch (`main`, `/ (root)`)**.
