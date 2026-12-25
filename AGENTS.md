# Repository guidelines

One page, no framework and no build step.

- `index.html`: the page. `style.css`: all styles. `js/site.js`: the scroll scenes.
- `img/`: app screens. Use sample data or public store screenshots only, never a real person's details.
- `scripts/og.html`: source of the share image, `og.png`. Run `node scripts/render-og.mjs` (needs Playwright), then update `?v=` on `og:image` in `index.html`.
- After changing `style.css` or `js/site.js`, run `npm run stamp` so browsers skip cached copies.
- Format with `npm run format` (Prettier).

## Voice

Casual and plain, for people who "just need a guy". No overselling, and no
testimonials or numbers that aren't real.

## Look

- Full-width blocks of blueprint blue, white and marker yellow. Colors are variables at the top of `style.css`. The white block turns dark navy in dark mode.
- Space Grotesk throughout. Big headings, no handwriting, no small-caps labels.
- Yellow marks the way to get in touch, and little else.

## The 3D devices

CSS 3D transforms, no library. Each `.dev` is a stack of layers sized in `--s`,
a share of its `.stage`. `js/site.js` turns scroll position into a few variables:
`--e` (layers apart), `--q` (tilt), `--solid` (hardware) and `--wipe` (real screen).

- The defaults in `style.css` are the finished state, so the page is complete with reduced motion or without JavaScript.
- Devices start as drawings and finish on scroll. Text never moves or waits for them.
- Each `.wire` SVG uses its screenshot's pixel coordinates, so the drawing lines up with the real screen.
