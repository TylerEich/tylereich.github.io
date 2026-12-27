// Opens the page the way visitors do and fails if it breaks what AGENTS.md says
// it has to do. Writes shots/report.html: what passed, and a picture of every
// stop on each screen.
// Usage: node scripts/check.mjs
import { createServer } from "node:http";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, normalize } from "node:path";
import { chromium, webkit } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const SCREENS = [
  { name: "Phone", width: 390, height: 844, touch: true },
  { name: "iPad", width: 820, height: 1180, touch: true },
  { name: "Desktop", width: 1440, height: 900, touch: false },
];
// Each place someone stops while scrolling, and the thing they came to see.
const STOPS = {
  Top: "h1",
  "Old work": "#long",
  "Rough idea": ".s1 h2",
  Prototype: ".s2 h2",
  Finished: ".s3 h2",
  Details: "#details h2",
  Contact: "#contact h2",
  Email: ".mail a",
  Game: ".strip",
};
// Swiping up or down on any of these has to move the page.
const SWIPE = {
  "the ring": ".ring",
  "the sketch": ".s1 .hold",
  "the prototype": ".s2 .hold",
  "the cube": "#cube",
};

const TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://site").pathname;
  const file = normalize(path === "/" ? "/index.html" : path);
  try {
    const body = await readFile(join(root, file));
    response.writeHead(200, { "content-type": TYPES[extname(file)] });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const address = `http://127.0.0.1:${server.address().port}/`;

const results = new Map(); // rule -> the places that broke it
const rule = (name, ok, where) => {
  if (!results.has(name)) results.set(name, new Set());
  if (!ok) results.get(name).add(where);
};
const pictures = [];

const rest = (page, ms = 450) => page.waitForTimeout(ms);
const scrollTo = (page, y) =>
  page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);

// Is the thing on screen with nothing over its middle? How far from centered?
const look = (page, selectors) =>
  page.evaluate((list) => {
    return list.map((selector) => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const r = node.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const top = Math.max(r.top, 0);
      const bottom = Math.min(r.bottom, innerHeight);
      const y = (top + bottom) / 2;
      if (!r.width || bottom - top < Math.min(r.height, 24)) return null;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !node.contains(hit)) return null;
      return { x, y, off: Math.abs(r.top + r.height / 2 - innerHeight / 2) };
    });
  }, selectors);

// Scrolls from top to bottom once and remembers the best spot for each thing.
async function walk(page, selectors) {
  const best = selectors.map(() => null);
  const step = Math.round(page.viewportSize().height / 3);
  for (let y = 0; ; y += step) {
    await scrollTo(page, y);
    await rest(page);
    const seen = await look(page, selectors);
    seen.forEach((at, i) => {
      if (at && (!best[i] || at.off < best[i].off)) best[i] = { ...at, y0: y };
    });
    const end = await page.evaluate(
      () => scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
    );
    if (end) return best;
  }
}

const finger = (cdp, type, x, y) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: type === "touchEnd" ? [] : [{ x, y }],
  });

async function drag(page, cdp, { x, y }, distance) {
  await finger(cdp, "touchStart", x, y);
  for (let i = 1; i <= 10; i++) {
    await finger(cdp, "touchMove", x, y + (distance * i) / 10);
    await rest(page, 16);
  }
  await finger(cdp, "touchEnd");
}

async function swipe(page, cdp, selector, spot) {
  const moved = async (distance) => {
    // Come at it from above, the way a visitor does: the cube only arrives
    // when you scroll to it.
    await scrollTo(page, spot.y0 - 300);
    await rest(page, 700);
    await scrollTo(page, spot.y0);
    await rest(page, 700);
    const [at] = await look(page, [selector]);
    if (!at) return 0;
    const before = await page.evaluate(() => scrollY);
    await drag(page, cdp, at, distance);
    await rest(page, 700);
    return (await page.evaluate(() => scrollY)) - before;
  };
  // A second go, since a toy can be mid-move. A stuck swipe fails both times.
  const scrolls = async () =>
    (await moved(-240)) > 100 && (await moved(240)) < -100;
  return (await scrolls()) || (await scrolls());
}

// Touches everything there is to touch, to shake out errors.
async function poke(page) {
  for (const selector of [
    ".shot[tabindex='0']",
    "#look button",
    ".care button",
    ".about button",
    "#cube",
  ])
    await page.evaluate(async (s) => {
      for (const node of document.querySelectorAll(s)) {
        node.click();
        await new Promise((done) => setTimeout(done, 150));
      }
    }, selector);
}

async function visit(
  browser,
  engine,
  walked,
  screen,
  colorScheme,
  reducedMotion,
) {
  const context = await browser.newContext({
    viewport: { width: screen.width, height: screen.height },
    hasTouch: screen.touch,
    isMobile: screen.touch,
    deviceScaleFactor: screen.touch ? 2 : 1,
    colorScheme,
    reducedMotion,
  });
  const page = await context.newPage();
  const still = reducedMotion === "reduce";
  const where = [
    engine,
    screen.name.toLowerCase(),
    colorScheme,
    still ? "reduced motion" : "",
  ]
    .filter(Boolean)
    .join(", ");
  console.log(where);

  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfailed", (r) => errors.push(`failed: ${r.url()}`));
  page.on(
    "response",
    (r) => r.status() >= 400 && errors.push(`${r.status()}: ${r.url()}`),
  );

  await page.goto(address, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await rest(page);

  const names = Object.keys(STOPS);
  if (
    engine === "WebKit" &&
    screen.name === "Phone" &&
    !still &&
    colorScheme === "light"
  ) {
    for (let y = 3400; y <= 6200; y += 281) {
      await scrollTo(page, y);
      await rest(page, 450);
      const probe = () =>
        page.evaluate(() => {
          const n = document.querySelector(".s3 h2");
          const r = n.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2,
          );
          const s = n.closest(".sheet");
          return {
            y: scrollY,
            ih: innerHeight,
            top: Math.round(r.top),
            w: Math.round(r.width),
            vis: getComputedStyle(s).visibility,
            clip: s.style.clipPath.slice(0, 80),
            at: document.querySelector("#sheets").dataset.at,
            hit: hit && `${hit.tagName}.${hit.className}#${hit.id}`,
            h: document.querySelector("#sheets").offsetHeight,
          };
        });
      console.log("probe", y, JSON.stringify(await probe()));
      await rest(page, 1500);
      console.log("probe later", y, JSON.stringify(await probe()));
    }
    console.log(
      "probe select",
      await page.evaluate(() =>
        JSON.stringify(
          [...document.querySelectorAll("#last, #last *")].map((n) => [
            n.tagName,
            getComputedStyle(n).userSelect,
            getComputedStyle(n).getPropertyValue("-webkit-user-select"),
          ]),
        ),
      ),
    );
    await scrollTo(page, 0);
    await rest(page);
  }
  const selectors = [...Object.values(STOPS), ...Object.values(SWIPE)];
  const key = `${screen.name} ${reducedMotion}`;
  if (!walked.has(key)) walked.set(key, walk(page, selectors));
  const spots = await walked.get(key);
  names.forEach((name, i) =>
    rule("Everything can be read by scrolling", spots[i], `${name} (${where})`),
  );
  // Against the screen's own width: a phone widens innerWidth to fit a spill.
  const wide = await page.evaluate(
    (width) => document.documentElement.scrollWidth - width,
    screen.width,
  );
  rule("Nothing spills off the side", wide <= 0, `${wide}px (${where})`);

  if (still) {
    for (const [i, name] of names.entries()) {
      if (!spots[i]) continue;
      await scrollTo(page, spots[i].y0);
      await rest(page, 150);
      const first = await page.screenshot();
      await rest(page, 900);
      const later = await page.screenshot();
      rule(
        "With reduced motion, nothing moves",
        first.equals(later),
        `${name} (${where})`,
      );
    }
  } else {
    for (const [i, name] of names.entries()) {
      if (!spots[i] || name === "Email") continue;
      await scrollTo(page, spots[i].y0);
      await rest(page, 1800);
      const shot = await page.screenshot({
        type: "jpeg",
        quality: 60,
        scale: "css",
      });
      pictures.push({ group: where, name, width: screen.width, shot });
    }
  }

  if (engine === "Chrome" && screen.touch) {
    const cdp = await context.newCDPSession(page);
    for (const [i, [name, selector]] of Object.entries(SWIPE).entries()) {
      const spot = spots[names.length + i];
      rule(
        "Swiping over the toys still scrolls",
        spot && (await swipe(page, cdp, selector, spot)),
        `${name} (${where})`,
      );
    }
  }

  // Tapping fast or holding is part of the game. A test browser won't pick up
  // text the way an iPhone does, so this checks the style that prevents it.
  const loose = await page.evaluate(
    () =>
      [...document.querySelectorAll("#last, #last *")].filter(
        (node) => getComputedStyle(node).userSelect !== "none",
      ).length,
  );
  rule("The game's text can't be picked up", !loose, where);

  await poke(page);
  await rest(page);
  const text = await page.evaluate(() => document.body.textContent);
  rule("The example company says it's made up", /made up/.test(text), where);
  rule("No errors or missing files", !errors.length, "");
  for (const error of errors)
    rule("No errors or missing files", false, `${error} (${where})`);
  results.get("No errors or missing files").delete("");
  await context.close();
}

const engines = [
  [
    "Chrome",
    await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
    }),
    SCREENS,
  ],
];
// WebKit is what iPhones and iPads run.
if (!process.env.CHROMIUM_PATH)
  engines.push([
    "WebKit",
    await webkit.launch(),
    SCREENS.filter((s) => s.touch),
  ]);

for (const [engine, browser, screens] of engines) {
  const walked = new Map();
  await Promise.all(
    screens.map(async (screen) => {
      for (const motion of ["no-preference", "reduce"])
        for (const colorScheme of ["light", "dark"])
          await visit(browser, engine, walked, screen, colorScheme, motion);
    }),
  );
  await browser.close();
}
server.close();

const failed = [...results].filter(([, broke]) => broke.size);
const lines = [...results].map(([name, broke]) =>
  broke.size
    ? `- ❌ ${name}: ${[...broke].slice(0, 8).join("; ")}`
    : `- ✅ ${name}`,
);
const summary = `## Website check\n\n${lines.join("\n")}\n`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);

const clean = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
pictures.sort((a, b) => a.group.localeCompare(b.group));
const groups = Map.groupBy(pictures, (p) => p.group);
mkdirSync(join(root, "shots"), { recursive: true });
writeFileSync(
  join(root, "shots/report.html"),
  `<!doctype html><meta charset="utf-8"><title>Website check</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:16px/1.5 system-ui;margin:16px;background:#14171a;color:#eee}
div{display:flex;gap:10px;overflow-x:auto}figure{margin:0}
img{height:420px;border:1px solid #555}li{margin:4px 0}</style>
<h1>Website check</h1>
<ul>${lines.map((l) => `<li>${clean(l.slice(2))}</li>`).join("")}</ul>
${[...groups]
  .map(
    ([group, list]) =>
      `<h2>${group}</h2><div>${list
        .map(
          (p) =>
            `<figure><img alt="${p.name}" src="data:image/jpeg;base64,${p.shot.toString("base64")}"><figcaption>${p.name}</figcaption></figure>`,
        )
        .join("")}</div>`,
  )
  .join("\n")}
`,
);
process.exit(failed.length ? 1 : 0);
