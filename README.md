# tylereich.github.io

Tyler Eich's website, [tylereich.com](https://tylereich.com). Plain HTML, CSS
and JavaScript, served by GitHub Pages from `master`.

- Preview: `python -m http.server`, then open `http://localhost:8000`.
- After a change: `npm run format`, then `npm run stamp`.
- Once: `npm install && npx playwright install chromium webkit`.
- `npm run check` runs before every push and on GitHub. It takes pictures of the page.
- `AGENTS.md` has the conventions.
