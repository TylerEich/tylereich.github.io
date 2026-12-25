const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* ---------- The time clock ----------
   One list of people, two screens. The tablet changes a person, and both
   screens are drawn again from the same list. */

const CODE = "1234";
const MINUTE = 60_000;
const kiosk = $("#kiosk");
const hint = $("#hint");
const rows = $$("#sheet tr");
const start = Date.now();

// today and week are milliseconds already worked; since is when this stretch began.
const people = [
  {
    state: "in",
    since: start - 187 * MINUTE,
    today: 0,
    week: 24 * 60 * MINUTE,
  },
  {
    state: "in",
    since: start - 41 * MINUTE,
    today: 236 * MINUTE,
    week: 23.5 * 60 * MINUTE,
  },
  {
    state: "lunch",
    since: start - 12 * MINUTE,
    today: 214 * MINUTE,
    week: 16 * 60 * MINUTE,
  },
  { state: "out", since: 0, today: 0, week: 24 * 60 * MINUTE },
];
const marcus = people.at(-1);

const clock = (ms) =>
  new Date(ms).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
const worked = (person) =>
  person.today + (person.state === "in" ? Date.now() - person.since : 0);
const words = {
  in: { is: "Clocked in", note: "Have a good shift." },
  lunch: { is: "On lunch", note: "Enjoy your lunch." },
  out: { is: "Clocked out", note: "See you next time." },
};
const describe = ({ state, since }) => {
  if (!since) return "Not in yet";
  if (state === "lunch") return "On lunch";
  return `${state === "in" ? "In since" : "Out at"} ${clock(since)}`;
};

function drawOffice() {
  people.forEach((person, i) => {
    const today = Math.floor(worked(person) / 1000);
    const [h, m, s] = [today / 3600, (today / 60) % 60, today % 60].map(
      Math.floor,
    );
    const [first, week] = $$("td", rows[i]);
    $("small", rows[i]).textContent = describe(person);
    first.textContent = `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    week.textContent = ((person.week + worked(person)) / 3_600_000).toFixed(2);
  });
  $("[data-now]").textContent = new Date().toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function drawKiosk(view) {
  const { state, since } = marcus;
  const typing = kiosk.contains(document.activeElement);
  kiosk.dataset.view = view;
  kiosk.dataset.state = state;
  $(".state b").textContent = words[state].is;
  $(".state span").textContent =
    since && state !== "out" ? `since ${clock(since)}` : "";
  $(".note b").textContent = words[state].is;
  $(".note span:last-child").textContent =
    `at ${clock(since)}. ${words[state].note}`;
  // Someone on a keyboard keeps their place when the screen changes.
  if (typing) kiosk.focus({ preventScroll: true });
}

let typed = "";
let home;
function type(key) {
  if (kiosk.dataset.view !== "pad") return;
  if (key === "clear") typed = "";
  else if (key === "back") typed = typed.slice(0, -1);
  else if (typed.length < CODE.length) typed += key;
  const dots = $(".dots");
  $$("i", dots).forEach((dot, i) =>
    dot.classList.toggle("on", i < typed.length),
  );
  dots.classList.remove("no");
  if (typed.length < CODE.length) return;
  const right = typed === CODE;
  setTimeout(() => {
    type("clear");
    if (right) {
      drawKiosk("person");
      hint.textContent =
        marcus.state === "in" ? "Take lunch, or go home." : "Now clock in.";
    } else {
      dots.classList.add("no");
      hint.textContent = "That’s nobody’s code. Try 1234.";
    }
  }, 180);
}

function punch(to) {
  if (to !== "cancel") {
    const now = Date.now();
    marcus.today = worked(marcus);
    marcus.state = to;
    marcus.since = now;
    drawOffice();
    const row = rows.at(-1);
    row.classList.add("new");
    setTimeout(() => row.classList.remove("new"), 900);
    drawKiosk("done");
    hint.textContent = "The office has it already.";
    home = setTimeout(goHome, 3200);
  } else goHome();
}
function goHome() {
  clearTimeout(home);
  drawKiosk("pad");
  hint.textContent =
    marcus.state === "in"
      ? "Enter 1234 again to take lunch or clock out."
      : "The code is 1234.";
}

$(".keys").addEventListener("click", ({ target }) => {
  const key = target.closest("button");
  if (key) type(key.dataset.key ?? key.textContent.trim());
});
$(".person").addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (button) punch(button.dataset.to);
});
$(".done").addEventListener("click", goHome);
kiosk.addEventListener("keydown", ({ key }) => {
  if (/^\d$/.test(key)) type(key);
  else if (key === "Backspace") type("back");
});

drawOffice();
drawKiosk("pad");
setInterval(() => document.hidden || drawOffice(), 1000);

/* ---------- The drawing of one change ---------- */

const log = $("#log");
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  log.classList.add("wait");
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      log.classList.add("drawn");
      observer.disconnect();
    },
    { rootMargin: "0px 0px -35% 0px" },
  ).observe(log);
}

/* ---------- What this page weighed, measured in the visitor's browser ---------- */

addEventListener("load", () =>
  setTimeout(() => {
    const [page] = performance.getEntriesByType("navigation");
    const files = [page, ...performance.getEntriesByType("resource")];
    const size = files.reduce((sum, file) => sum + file.encodedBodySize, 0);
    if (!size || !page.loadEventEnd) return;
    $("#weight").textContent =
      `No framework, no tracking. ${Math.round(size / 1000)} KB, loaded in ${(page.loadEventEnd / 1000).toFixed(1)} seconds.`;
  }),
);
