"use strict";
/* ---------- a home page ----------
   One small home page for a heating company that doesn't exist, built twice:
   the plain prototype, and the finished one. Everything is in the same place
   in both, and in the sketch, all 300 by 440. */
const DAYS = (() => {
  // The next three days that aren't a weekend.
  const out = [];
  const day = new Date();
  while (out.length < 3) {
    day.setDate(day.getDate() + 1);
    if (day.getDay() % 6) out.push(new Date(day));
  }
  return out;
})();
const dayName = (day, weekday = "long") =>
  day.toLocaleDateString("en-US", { weekday });

// A row of buttons where one is picked.
function picks(label, className, names, start, then) {
  const group = make("div", className);
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  const all = names.map((name, i) => {
    const b = make("button");
    b.type = "button";
    b.append(...[name].flat());
    b.onclick = () => pick(i);
    group.append(b);
    return b;
  });
  const pick = (n) => {
    all.forEach((b, i) => b.setAttribute("aria-pressed", i === n));
    then?.(n);
  };
  pick(start);
  return group;
}

/* The parts both have: the bar of a browser, the big picture with a headline
   over it, three things to pick from, and one button. `step` is 0 for the page,
   1 for asking, and 2 for done. */
function page(className, { top, headline, front, ask, done, words, then }) {
  const card = make("div", `card ${className}`);
  const bar = make("div", "h-bar");
  bar.append(make("i"), make("i"), make("i"));
  const hero = make("div", "h-hero");
  const title = make("p", "h-title");
  title.append(...headline);
  const art = el(
    "svg",
    { viewBox: "0 0 300 226", class: "h-art", "aria-hidden": "true" },
    hero,
  );
  const nav = make("div", "h-nav");
  nav.append(...top);
  hero.append(nav, title);
  const body = make("div", "h-body");
  const steps = [front, ask, done].map((parts, i) => {
    const node = make("div", `h-step`);
    if (i === 2) node.setAttribute("aria-live", "polite");
    node.append(...parts);
    body.append(node);
    return node;
  });
  const go = make("button", "h-go");
  go.type = "button";
  card.append(bar, hero, body, go);
  let step = 0;
  const show = () => {
    card.dataset.step = step;
    steps.forEach((node, i) => (node.inert = i !== step));
    go.textContent = words(step);
  };
  go.onclick = () => {
    step = (step + 1) % 3;
    then?.(step);
    show();
  };
  show();
  return { card, art, go, show };
}

/* ---------- the prototype ---------- */
function plainCard() {
  const field = (name) => make("span", "h-field", name);
  const { card, art } = page("proto", {
    top: [make("b", "", "logo here"), make("span", "", "menu")],
    headline: [make("span", "", "Cold house?"), make("b", "", "say more here")],
    front: [
      make("p", "", "a line or two about what they do"),
      picks("What do you need?", "h-jobs", ["fix", "tune up", "new"], 0),
    ],
    ask: [field("name"), field("phone"), field("what’s wrong?")],
    done: [make("b", "", "ok, it sends")],
    words: (step) => ["Contact us", "Send", "Back"][step],
  });
  el("path", { d: "M0 0L300 226M300 0L0 226", class: "p-line" }, art);
  el("path", { d: "M0 206H300", class: "p-line" }, art);
  el("path", { d: "M168 200V146L215 108L262 146V200Z", class: "p-box" }, art);
  el("rect", { x: 84, y: 176, width: 62, height: 32, class: "p-box" }, art);
  for (const [x, y, text] of [
    [215, 176, "house"],
    [115, 196, "van"],
  ])
    el("text", { x, y, class: "p-word" }, art).textContent = text;
  return card;
}

/* ---------- the finished one ----------
   The house is cold until you book. Then the van pulls up and the heat comes
   on. In summer it's the other way round. */
function paintHouse(svg) {
  const add = (name, attrs, parent = svg) => el(name, attrs, parent);
  const shape = (className, d, parent) =>
    add("path", { class: className, d }, parent);
  const block = (className, x, y, width, height, rx = 0, parent = svg) =>
    add("rect", { class: className, x, y, width, height, rx }, parent);
  const dot = (className, cx, cy, r, parent = svg) =>
    add("circle", { class: className, cx, cy, r }, parent);
  const defs = add("defs", {});
  const sky = (id, stops) => {
    const g = add("linearGradient", { id, x2: 0, y2: 1 }, defs);
    for (const [offset, color] of stops)
      add("stop", { offset, "stop-color": color }, g);
  };
  sky("dusk", [
    [0, "#10383c"],
    [0.36, "#2a6462"],
    [0.68, "#f0b38b"],
  ]);
  sky("noon", [
    [0, "#1b7791"],
    [0.4, "#6fbcc6"],
    [0.72, "#fbe6b8"],
  ]);
  block("", 0, 0, 300, 226).setAttribute("fill", "url(#dusk)");
  block("summer", 0, 0, 300, 226).setAttribute("fill", "url(#noon)");
  dot("a-moon", 268, 62, 8);
  dot("a-sun summer", 262, 66, 15);
  const flakes = [
    [20, 112],
    [58, 124],
    [94, 113],
    [122, 134],
    [148, 114],
    [276, 100],
    [289, 128],
    [40, 146],
    [106, 152],
    [150, 148],
    [284, 158],
    [284, 82],
  ].map(([x, y], i) => dot("a-snow winter", x, y, 1.1 + (i % 3) * 0.4));
  shape("a-far", "M0 158Q46 122 104 144T214 130T300 146V226H0Z");
  shape("a-near", "M0 178Q80 156 168 172T300 166V226H0Z");
  const pine = (x, y, s) => {
    const g = add("g", { transform: `translate(${x} ${y}) scale(${s})` });
    block("a-trunk", -2, -6, 4, 8, 0, g);
    shape("a-pine", "M-15-4L0-24L15-4ZM-12-16L0-34L12-16ZM-8-27L0-42L8-27Z", g);
    shape(
      "a-white winter",
      "M0-42L4.4-33.600Q0-30-4.400-33.600ZM-12-16L-6.500-24Q-6-19-12-16ZM15-4L8-13Q8-7 15-4Z",
      g,
    );
  };
  pine(26, 188, 1.15);
  pine(56, 182, 0.8);
  pine(287, 182, 0.95);

  // The house. The flue has its own little hat.
  const smoke = add("g", { class: "a-smoke" });
  for (const [x, y, r] of [
    [245, 92, 3.4],
    [250, 82, 4.8],
    [259, 71, 6.4],
  ])
    dot("", x, y, r, smoke);
  block("a-flue", 241, 104, 8, 32);
  block("a-dark", 238.5, 99, 13, 4, 1.5);
  shape("a-wall", "M170 202V146L215 110L260 146V202Z");
  shape(
    "a-boards",
    "M170 156H260M170 165H260M170 174H260M170 183H260M170 192H260",
  );
  shape("a-roof", "M160 151L215 105L270 151");
  shape("a-white a-cap winter", "M162 146L215 101.500L268 146");
  dot("a-trim", 215, 135, 7.5);
  dot("a-glass", 215, 135, 5.2);
  for (const x of [177, 233]) {
    block("a-trim", x, 160, 21, 21, 1.5);
    block("a-glass", x + 2.5, 162.5, 16, 16, 0.5);
    shape("a-bars", `M${x + 10.5} 162V179M${x + 2} 170.500H${x + 19}`);
  }
  block("a-trim", 205, 168, 20, 34, 1.5);
  block("a-door", 207.5, 170.5, 15, 31.5, 1);
  dot("a-knob", 219.5, 187, 1.2);
  const cooler = add("g", { class: "summer" });
  block("a-trim", 263, 186, 19, 17, 2, cooler);
  dot("a-dark", 272.5, 194.5, 5.8, cooler);
  shape("a-fan", "M272.500 189.500V199.500M267.500 194.500H277.500", cooler);
  shape("a-road", "M0 203Q150 199 300 202V226H0Z");
  shape(
    "a-light",
    "M172 203L200 203L206 214L160 214ZM230 203L257 203L270 214L226 214Z",
  );

  const van = add("g", { class: "a-van" });
  add("ellipse", { class: "a-shade", cx: 113, cy: 217, rx: 36, ry: 3 }, van);
  shape(
    "a-body",
    "M80 184Q80 180 84 180H122Q126 180 129 183L139 194L146 197Q149 198 149 202V212H80Z",
    van,
  );
  shape("a-stripe", "M80 204H149V212H80Z", van);
  shape("a-pane", "M119 185H124Q126 185 127.500 186.500L134 194H119Z", van);
  dot("a-lamp", 147, 201, 1.8, van);
  mark(add("g", { transform: "translate(90 183) scale(.95)" }, van), "#1d5a45");
  const wheels = [93, 134].map((x) => {
    const g = add("g", {}, van);
    dot("a-dark", x, 212, 6, g);
    dot("a-trim", x, 212, 2.6, g);
    return g;
  });
  return { flakes, van, wheels };
}
// The logo: a house with a little flue and a curl of smoke.
function mark(g, color) {
  el(
    "path",
    {
      d: "M2 18V9.500L9 3.800L16 9.500V18ZM12.700 6V2.500M12.700 0Q15.500-1.500 13.500-3.500",
      stroke: color,
      "stroke-width": 2,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      fill: "none",
    },
    g,
  );
}
const ICONS = [
  "M14.500 4.500a4 4 0 0 0-5 5L3.500 15.500a1.800 1.800 0 0 0 3 3l6-6a4 4 0 0 0 5-5l-2.500 2.500-2.500-.5-.5-2.500Z",
  "M3.500 15.500a7.500 7.500 0 1 1 15 0M11 15.500l3.500-5M3.500 18.500h15",
  "M4 18.500v-13h14v13ZM11 9v6M8 12h6",
];
function realCard() {
  let [season, job, day, time] = [0, 0, 0, 0];
  const logo = make("b");
  mark(
    el("svg", { viewBox: "0 -5 18 24", width: 15, height: 20 }, logo),
    "currentColor",
  );
  logo.append("Little Flue");
  const [thin, thick] = [make("span"), make("b")];
  const blurb = make("p");
  const [when, note] = [
    make("b"),
    make("span", "", "Not really. This company’s made up."),
  ];
  const icon = (d, name) => {
    const svg = el("svg", { viewBox: "0 0 22 22", "aria-hidden": "true" });
    el("path", { d }, svg);
    return [svg, name];
  };
  const TIMES = ["morning", "afternoon"];
  let made = null;
  const set = (change) => (n) => {
    change(n);
    made?.show();
  };
  const top = [
    logo,
    picks("Season", "h-season", ["Heat", "Cool"], 0, (n) => {
      season = n;
      thin.textContent = n ? "Hot house?" : "Cold house?";
      thick.textContent = n ? "Cool by lunch." : "Warm by supper.";
      blurb.textContent = n
        ? "We fix and install air conditioners, usually the same day you call."
        : "We fix and install furnaces and heat pumps, usually the same day you call.";
      if (!made) return;
      made.card.classList.toggle("cool", !!n);
      if (!n) snow();
    }),
  ];
  made = page("real", {
    top,
    headline: [thin, thick],
    front: [
      blurb,
      picks(
        "What do you need?",
        "h-jobs",
        [
          icon(ICONS[0], "Repair"),
          icon(ICONS[1], "Tune-up"),
          icon(ICONS[2], "New system"),
        ],
        0,
        (n) => (job = n),
      ),
    ],
    ask: [
      make("b", "", "When’s good?"),
      picks(
        "Day",
        "h-days",
        DAYS.map((d) => `${dayName(d, "short")} ${d.getDate()}`),
        0,
        set((n) => (day = n)),
      ),
      picks(
        "Time of day",
        "h-days",
        ["Morning", "Afternoon"],
        0,
        set((n) => (time = n)),
      ),
    ],
    done: [when, note],
    words: (step) =>
      [
        "Book a visit",
        `Book ${dayName(DAYS[day])} ${TIMES[time]}`,
        "Start over",
      ][step],
    then: (step) => {
      if (step === 2) {
        const what = ["", " for the tune-up", " to measure"][job];
        when.textContent = `See you ${dayName(DAYS[day])} ${TIMES[time]}${what}.`;
      }
    },
  });
  const { card, art, go } = made;
  const { flakes, wheels } = paintHouse(art);
  wheels.forEach((w) => w.classList.add("a-wheel"));
  function snow() {
    if (Hand.still) return;
    flakes.forEach((f, i) =>
      f.animate?.(
        [
          { transform: `translate(${8 + (i % 4) * 5}px, -90px)`, opacity: 0 },
          { opacity: 1, offset: 0.25 },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: 2600 + (i % 5) * 420,
          easing: "cubic-bezier(.2,.6,.4,1)",
          fill: "backwards",
        },
      ),
    );
  }
  if (Hand.still) return card;
  const nudge = hint(go, () => go.classList.add("wag"), 2);
  go.addEventListener("animationend", () => go.classList.remove("wag"));
  card.addEventListener("pointerdown", () => nudge.used());
  const root = $("#sheets");
  let seen = false;
  scene(card, () => {
    const mine = root.dataset.at === "3";
    go.toggleAttribute("data-rest", mine);
    if (mine && !seen) snow();
    seen = mine;
    return false;
  });
  return card;
}
