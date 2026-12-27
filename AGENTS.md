# Repository guidelines

One page, no framework, no libraries and no build step.

- `index.html`: the page. `style.css`: all styles.
- `js/`: one file per piece. `kit.js` has the shared helpers, `hand.js` the pen, `work.js` the ring of old sites (curled sheets, one small canvas each, flat in front) and its viewer, `sheets.js` the unrolling sheets, `home.js` the example home page (prototype and finished), `sketch.js` the sketch of it (with the rubbing out) and the red pen on the prototype, `care.js` the small drawings, `ride.js` the cube, `note.js` the note and the plane it folds into, and `game.js` the game, which loads near the bottom.
- `js/letters.js` is Mynerve traced into pen strokes. The note also loads the font itself, so change both together.
- The fonts are under the SIL Open Font License, so keep `fonts/OFL.txt`.
- `scripts/og.html`: source of the share image, `og.png`. Run `node scripts/render-og.mjs` (needs Playwright).
- After any change: `npm run format`, then `npm run stamp`, so browsers skip cached copies.
- `npm run check` tests formatting, stamps and the rules below, and runs before every push.
  Set up once with `npm install && npx playwright install chromium webkit`. Where the
  browsers can't be installed, `git push --no-verify` and read the check on GitHub.
- `REVIEW.md`: what to look at before a change goes out.

## Voice

Plain and short, the way one person talks to another, for people who run a
small business. No jargon. No testimonials or numbers that aren't real.

## What the page has to do

- It works for someone who only scrolls. Everything to poke at is extra.
- Text never waits for an animation, and nothing holds the page in place after the sheets.
- With reduced motion on, everything is already in its final state.
- Swiping up and down scrolls the page everywhere, also over the sketch, the prototype, the ring and the cube. Only the finished page in the example does anything when you tap it.
- Little Flue, the company in the example, is made up. Keep the line that says so.
- Only finished pictures of client sites go in `img/work/`, never their code.
- The cube is solved when it lands at contact, however it got there.
- The game's cube and bugs are original art. Keep it that way.
