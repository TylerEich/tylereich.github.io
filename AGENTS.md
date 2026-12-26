# Repository guidelines

One page, no framework, no libraries and no build step.

- `index.html`: the page. `style.css`: all styles.
- `js/`: one file per piece. `kit.js` has the shared helpers, `hand.js` the pen, `sheets.js` the unrolling sheets, `ride.js` the cube, `note.js` the crane, note and plane, and `game.js` the game, which loads near the bottom.
- `js/crane-data.js` is made by `node scripts/crane.mjs`. `js/letters.js` is a pen font under the SIL Open Font License, so keep its header.
- `scripts/og.html`: source of the share image, `og.png`. Run `node scripts/render-og.mjs` (needs Playwright).
- After any change: `npm run format`, then `npm run stamp`, so browsers skip cached copies.

## Voice

Plain and short, the way one person talks to another, for people who run a
small business. No jargon. No testimonials or numbers that aren't real.

## What the page has to do

- It works for someone who only scrolls. Everything to poke at is extra.
- Text never waits for an animation, and nothing holds the page in place after the sheets.
- With reduced motion on, everything is already in its final state.
- Up and down on the cube scrolls the page.
- The cube is solved when it lands at contact, however it got there.
- The game's alien and ship are original. Keep them that way.
