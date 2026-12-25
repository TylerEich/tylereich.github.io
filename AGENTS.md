# Repository guidelines

One page, no framework and no build step.

- `index.html`: the page. `style.css`: all styles. `js/site.js`: the animations.
- `img/`: app screens. Use sample data or public store screenshots only, never a real person's details.
- `scripts/og.html`: source of the share image, `og.png`. Run `node scripts/render-og.mjs` (needs Playwright), then update `?v=` on `og:image` in `index.html`.
- After changing `style.css` or `js/site.js`, run `npm run stamp` so browsers skip cached copies.
- Format with `npm run format` (Prettier).

## Voice

Casual and plain, for people who "just need a guy". No overselling, and no
testimonials or numbers that aren't real. Say what a thing does, not how good it
is. If a heading could sit on any developer's site, rewrite it.

## Look

The page is one drawing sheet, and finished work sits on top of the drawing.

- Blueprint blue, white and marker yellow. Colors, spacing and type sizes are variables at the top of `style.css`: use those, don't add new ones for one section. The white blocks turn dark navy in dark mode.
- The grid sits behind every section but the last, and fades down the page (`--grid`).
- Only the list of services has ruled lines. Elsewhere, space does the grouping.
- Space Grotesk throughout. No handwriting, no small-caps labels.
- Yellow marks the way to get in touch, and little else.

## Projects

Each project is one full-width block in one color: its name on top, then its
picture, then its story. Never let a picture sit above its own heading.

## The 3D devices

CSS 3D transforms, no library. Each `.dev` is a stack of layers sized in `--s`,
a share of its `.stage`. `js/site.js` plays them from drawing (0) to finished (1)
through a few variables: `--e` (layers apart), `--q` (tilt), `--solid` (hardware)
and `--wipe` (real screen).

- A stage is only as tall as its devices (`--shape`), so it leaves no empty gap. The drawing stays visible behind the finished device.
- Animations start by themselves when they come into view, at their own pace. Don't tie them to scroll position: a quick flick on a phone skips it.
- The defaults in `style.css` are the finished state, so the page is complete with reduced motion or without JavaScript. The buttons still play it for anyone.
- Text never moves or waits for an animation.
- Each `.wire` SVG uses its screenshot's pixel coordinates, so the drawing lines up with the real screen.
- The scenes further down (`#crew`, `#line`, `#layers`) work the same way: `.run` means in progress, and without it they show the finished state. Their steps are timed lists at the end of `js/site.js`.
