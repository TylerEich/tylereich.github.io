# Repository guidelines

One page, no framework and no build step.

- `index.html`: the page. `style.css`: all styles. `js/site.js`: the working time clock and the one drawing.
- `img/`: app screens. Use sample data or public store screenshots only, never a real person's details.
- `scripts/og.html`: source of the share image, `og.png`. Run `node scripts/render-og.mjs` (needs Playwright), then update `?v=` on `og:image` in `index.html`.
- After changing `style.css` or `js/site.js`, run `npm run stamp` so browsers skip cached copies.
- Format with `npm run format` (Prettier).

## Voice

Plain and short, the way one person talks to another. Say what a thing does,
not how good it is. No testimonials or numbers that aren't real.

## Look

Quiet, so the work stands out. The page is ink on paper, and the only strong
color comes from the projects: each sits on one ground color taken from its app.

- Libre Franklin throughout. Colors and spacing are variables at the top of `style.css`.
- Show working software before a picture, and a picture before a claim. No decoration that isn't one of these.
- One animation: the drawing of a change in `#log`. Text never waits for it, and with reduced motion it is already drawn.

## The time clock

A small copy of Business Time Tracker's real screens. `people` in `js/site.js`
is the only state, and both screens are drawn from it. `--k` in `style.css` is
one pixel of the real app, so sizes match its screens at any width. If the real
app's screens change, change these too.
