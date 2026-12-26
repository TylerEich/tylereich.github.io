// Add a content hash to the stylesheet, script and share image links in
// index.html so browsers fetch fresh copies after each deploy instead of
// cached ones.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const scripts = readdirSync("js").map((name) => `js/${name}`);
let html = readFileSync("index.html", "utf8");

for (const file of ["style.css", "og.png", ...scripts]) {
  const hash = createHash("sha256")
    .update(readFileSync(file))
    .digest("hex")
    .slice(0, 8);
  const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(["/])${escaped}(\\?v=[0-9a-f]*)?"`, "g");
  if (!pattern.test(html)) throw new Error(`No link to ${file} in index.html`);
  html = html.replace(pattern, `$1${file}?v=${hash}"`);
}

writeFileSync("index.html", html);
