/* Only in the preview: swaps the fonts so you can compare them. */
addEventListener("load", async () => {
  await document.fonts.ready;
  const here = document.querySelector('script[src*="try/try.js"]').src.replace(/try\.js.*/, "");
  const face = (n, f, more = "") => `@font-face{font-family:"${n}";src:url("${here}${f}.woff2") format("woff2");${more}}`;
  const css = document.createElement("style");
  css.textContent = [
    face("Geist", "geist", "font-weight:100 900"),
    face("Bricolage Grotesque", "bricolage", "font-weight:200 800"),
    face("Radon", "radon", "font-weight:300 700"),
    face("Shantell Sans", "shantell", "size-adjust:93.9%"),
    face("Nothing You Could Do", "nothing", "size-adjust:95.4%"),
    `#try{position:fixed;z-index:99;left:12px;bottom:14px;color:#171a21;color-scheme:light;font:500 15px/1.2 system-ui,sans-serif;text-align:center;display:flex;flex-direction:column-reverse;align-items:flex-start}
    #try>button{padding:9px 18px;border-radius:99px;background:#fff;color:#171a21;box-shadow:0 0 0 1px #0002,0 4px 16px #0003;font:inherit;font-weight:600}
    #try div{display:none;margin-bottom:8px;padding:12px;border-radius:18px;background:#fff;box-shadow:0 0 0 1px #0002,0 12px 40px #0004;width:min(352px,calc(100vw - 24px))}
    #try.open div{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
    #try b{grid-column:1/-1;margin-top:4px;color:#666b75;font-size:12px;font-weight:500;text-align:left}
    #try div button{min-height:46px;padding:5px;border-radius:10px;background:#f1f1ef;color:#171a21;line-height:1.05}
    #try div button[aria-pressed=true]{background:#1c2a4d;color:#fff}`,
  ].join("\n");
  document.head.append(css);
  const own = PEN_FONT;
  const rows = [
    ["Handwritten", "--script", [["Mynerve", own, 0.066], ["Shantell Sans", PENS.shantell, 0.07], ["Nothing You Could Do", PENS.nothing, 0.05]]],
    ["Prototype", "--mono", [["Geist Mono"], ["Geist Pixel"], ["Radon"]]],
    ["Finished", "--type", [["Allo"], ["Geist"], ["Bricolage Grotesque"]]],
  ];
  const root = document.documentElement;
  async function use(name, pen, nib) {
    await document.fonts.load(`20px "${name}"`);
    window.PEN_FONT = pen;
    for (const n of document.querySelectorAll(".hand")) {
      const said = n.querySelector(".sr");
      if (!said) continue;
      const text = n.dataset.said || said.textContent;
      delete n.dataset.said;
      n.textContent = text;
      Hand.rewrite(n);
    }
    css.textContent = css.textContent.replace(/\nh2\.pen\{.*$/, "") + `\nh2.pen{--nib:calc(var(--s) * ${nib})}`;
    document.querySelectorAll("h2.pen").forEach(heading);
    yours();
    sketchCard(document.querySelector(".s1 .hold"));
    dispatchEvent(new Event("pen"));
  }
  const box = document.createElement("div");
  for (const [label, slot, picks] of rows) {
    const b = document.createElement("b");
    b.textContent = label;
    box.append(b);
    const all = picks.map(([name, pen, nib], i) => {
      const p = document.createElement("button");
      p.type = "button";
      p.textContent = name;
      p.style.fontFamily = `"${name}"`;
      p.style.fontSize = slot === "--script" ? "17px" : "14px";
      p.setAttribute("aria-pressed", i === 0);
      p.onclick = () => {
        all.forEach((o) => o.setAttribute("aria-pressed", o === p));
        root.style.setProperty(slot, `"${name}"`);
        if (pen) use(name, pen, nib);
        dispatchEvent(new Event("resize"));
      };
      box.append(p);
      return p;
    });
  }
  const top = document.createElement("section");
  top.id = "try";
  const open = document.createElement("button");
  open.type = "button";
  open.textContent = "Fonts";
  open.onclick = () => { open.textContent = top.classList.toggle("open") ? "Close" : "Fonts"; };
  top.append(open, box);
  document.body.append(top);
  // ?fonts=1,0,2 starts with other picks
  const want = new URLSearchParams(location.search).get("fonts") || window.TRY;
  if (want) want.split(",").forEach((n, i) => box.querySelectorAll("button")[i * 3 + +n].click());
});
