/* 9, 10, the map at the top and the list at the bottom. */

/* ---------- 9. the ending ---------- */
demo("ending", (root, w) => {
  const mail = $(".mail", root);
  const body = $(".body", mail);
  const send = $(".send", mail);
  const mine = $(".mine", root);
  const lines = () => {
    const d = story.did;
    return [
      "Hi Tyler,",
      d.thread && "I’ve got a thing that’s all in a knot.",
      d.tree ? `Customers keep calling. I’d start with “${d.tree.toLowerCase()}”.` : !d.thread && "I’ve got a thing I need built.",
      d.built && `I’m after ${{ website: "a website", app: "an app", workflow: "a workflow" }[d.built]}${d.sent ? ", and I’ll probably send some of it back" : ""}.`,
      d.pad && `I even drew you a screen with ${d.pad} ${d.pad === 1 ? "thing" : "things"} on it.`,
      d.workflow && "I’m tired of typing things in twice.",
      "Can you help?",
      d.lingo && `P.S. I found ${d.lingo === 5 ? "all five" : d.lingo} of the agent words.`,
    ].filter(Boolean);
  };
  const write = () => {
    const now = lines();
    const had = new Set([...body.children].map((p) => p.textContent));
    body.replaceChildren(...now.map((text) => {
      const p = make("p", had.size && !had.has(text) ? "fresh" : "", text);
      return p;
    }));
    send.href = `mailto:me@tylereich.com?subject=${encodeURIComponent("Need a guy")}&body=${encodeURIComponent(now.join("\n\n"))}`;
  };
  if (!root.listening) story.listeners.push(write);
  root.listening = true;
  write();

  const room = w < 860 ? w - 48 : w / 2 - 90;
  const size = Math.min(92, room / Hand.measure("I’m your guy.", 1));
  const svg = canvas(mine, Hand.measure("I’m your guy.", size) + 8, size * 1.35);
  const sign = (speed) => draw(svg, letters("I’m your guy.", { y: size * 0.9, size, loose: 0.8 }), { speed, pause: 40 });
  if (root.signed || Hand.still) sign(0);
  else seen(mine, 0.9, () => {
    root.signed = true;
    sign(size * 16);
  });
  mine.style.setProperty("--nib", `${size * 0.055}px`);
});

/* ---------- 10. the light switch ---------- */
{
  const lamp = $("#switch");
  const root = document.documentElement;
  const dark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  const paint = () => {
    const on = !dark();
    const svg = canvas(lamp, 44, 64);
    draw(svg, [box(4, 4, 34, 54, 6), ring(21, 12, 1.6), ring(21, 50, 1.6), ...(on ? [box(15, 20, 12, 12, 2), line(15, 32, 15, 40), line(27, 32, 27, 40), line(15, 40, 27, 40)] : [box(15, 30, 12, 12, 2), line(15, 30, 15, 22), line(27, 30, 27, 22), line(15, 22, 27, 22)])]);
    lamp.setAttribute("aria-pressed", !on);
  };
  lamp.onclick = () => {
    root.dataset.theme = dark() ? "light" : "dark";
    paint();
    story.tell("switch");
  };
  paint();
}

/* ---------- the map ---------- */
const squig = (x, y, len, size = 4) => curve(Array.from({ length: Math.round(len / 5) }, (_, i) => [x + i * 5, y + (i % 2 ? size : -size)]));
const ICONS = {
  margin: () => [line(34, 4, 34, 68), squig(42, 16, 42, 3), squig(42, 30, 34, 3), squig(42, 44, 40, 3), squig(8, 20, 20, 3), tick(12, 50, 15)],
  tape: () => [curve([[8, 50], [24, 40], [34, 46], [48, 30], [62, 36], [88, 18]]), poly([[34, 22], [64, 50], [54, 60], [24, 32], [34, 22]]), line(32, 32, 42, 22), line(46, 46, 56, 36)],
  walk: () => [curve([[6, 62], [30, 52], [54, 60], [90, 46]]), ring(46, 14, 6), line(46, 21, 45, 38), curve([[45, 38], [38, 46], [36, 56]]), curve([[45, 38], [52, 46], [54, 57]]), curve([[36, 34], [46, 26], [56, 32]])],
  undo: () => [curve([[24, 24], [48, 14], [72, 24], [74, 46], [54, 58], [34, 54]]), poly([[34, 10], [22, 25], [40, 34]])],
  shadow: () => [poly([[20, 8], [50, 6], [51, 46], [21, 47], [20, 8]], 3), box(40, 30, 40, 36, 6), shade(44, 34, 32, 28, 6)],
  pile: () => [0, 1, 2, 3, 4].map((i) => poly([[14 + (i % 2) * 3, 60 - i * 9], [50, 66 - i * 9], [82 + (i % 2) * 2, 56 - i * 9], [46, 50 - i * 9], [14 + (i % 2) * 3, 60 - i * 9]])),
  fold: () => [poly([[8, 14], [34, 6], [60, 14], [88, 6], [88, 58], [60, 66], [34, 58], [8, 66], [8, 14]]), line(34, 6, 34, 58), line(60, 14, 60, 66), curve([[16, 50], [30, 30], [48, 40], [74, 22]]), ring(74, 22, 3)],
  knot: () => [curve(Array.from({ length: 70 }, (_, i) => [48 + 34 * Math.sin(i * 0.52) * (0.7 + 0.3 * Math.cos(i * 0.2)), 36 + 26 * Math.cos(i * 0.71 + 1)]))],
  tree: () => [ring(12, 36, 6), curve([[20, 35], [34, 32], [44, 14], [58, 12]]), curve([[20, 36], [36, 36], [58, 36]]), curve([[20, 37], [34, 40], [44, 58], [58, 60]]), box(60, 4, 28, 16, 4), box(60, 28, 28, 16, 4), box(60, 52, 28, 16, 4)],
  drawing: () => [box(12, 6, 72, 60, 5), squig(22, 20, 40), squig(22, 32, 28, 3), box(22, 46, 30, 12, 4)],
  crew: () => [curve([[8, 36], [24, 34], [32, 12], [84, 11]]), curve([[8, 36], [30, 36], [84, 36]]), curve([[8, 36], [24, 38], [32, 60], [84, 61]]), ring(88, 11, 4), ring(62, 36, 4), ring(76, 61, 4)],
  half: () => [box(12, 6, 72, 60, 6), line(48, 0, 48, 72), squig(20, 22, 24, 3), squig(20, 36, 22, 3), shade(52, 10, 28, 52, 7)],
  stack: () => [0, 1, 2].map((i) => poly([[16, 50 - i * 15], [50, 64 - i * 15], [82, 46 - i * 15], [48, 33 - i * 15], [16, 50 - i * 15]])),
  sign: () => [box(10, 8, 76, 54, 5), ...letters("hi", { x: 22, y: 44, size: 32 }), tick(54, 48, 20)],
  corner: () => [poly([[14, 6], [82, 6], [82, 46], [64, 66], [14, 66], [14, 6]]), curve([[82, 46], [70, 48], [64, 66]]), squig(24, 24, 40, 3)],
  cross: () => [0, 1, 2, 3].flatMap((i) => [box(14 + i * 17, 26, 17, 17, 1), ...(i === 1 ? [box(31, 9, 17, 17, 1), box(31, 43, 17, 17, 1)] : [])]),
  napkin: () => [poly([[14, 8], [82, 8], [82, 64], [14, 64], [14, 8]]), line(48, 8, 48, 64), line(14, 36, 82, 36), curve([[52, 60], [66, 50], [78, 40]])],
  eraser: () => [poly([[30, 44], [54, 18], [74, 34], [50, 60], [30, 44]]), line(41, 32, 62, 47), squig(8, 64, 34, 3)],
  glass: () => [ring(40, 30, 22), line(56, 46, 80, 66), box(28, 22, 24, 14, 3)],
  notes: () => [poly([[12, 12], [38, 8], [42, 32], [15, 36], [12, 12]]), poly([[46, 20], [72, 16], [76, 40], [49, 44], [46, 20]]), poly([[26, 42], [50, 46], [46, 68], [22, 65], [26, 42]])],
  dial: () => [ring(48, 38, 24), line(48, 38, 62, 22), ...[0, 1, 2, 3, 4].map((i) => { const t = Math.PI * (1 + i / 4); return line(48 + Math.cos(t) * 30, 38 + Math.sin(t) * 30, 48 + Math.cos(t) * 35, 38 + Math.sin(t) * 35); })],
  window: () => [box(12, 6, 72, 60, 3), curve([[24, 48], [38, 22], [48, 46], [60, 20], [74, 44]]), line(12, 36, 22, 36)],
  plane: () => [poly([[10, 38], [84, 10], [52, 62], [44, 44], [10, 38]]), line(44, 44, 84, 10), squig(6, 60, 26, 3)],
  checks: () => [0, 1, 2].flatMap((i) => [box(16, 8 + i * 21, 13, 13, 2), tick(17, 21 + i * 21, 14), line(40, 15 + i * 21, 80 - i * 9, 15 + i * 21)]),
};
$$("[data-icon]").forEach((node) => draw(canvas(node, 96, 72), ICONS[node.dataset.icon](), { tool: node.dataset.tool ?? "ink" }));

/* ---------- words, and the ones worth keeping ---------- */
$$(".write").forEach((node) => say(node, node.textContent.trim().replace(/\s+/g, " ")));
const kept = new Set();
const listed = () => {
  const all = [...kept].sort((a, b) => a - b);
  return all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : `${all[0] ?? ""}`;
};
function choices() {
  const words = $("#words-to-send");
  words.textContent = kept.size ? `Build ${kept.size > 1 ? "ideas" : "idea"} ${listed()} into the blend.` : "Nothing circled yet.";
  $("#send").disabled = !kept.size;
}
$$(".num").forEach((button) => {
  const n = +button.dataset.n;
  const size = button.classList.contains("tiny") ? 40 : 56;
  const svg = canvas(button, size, size);
  draw(svg, letters(String(n), { x: size / 2, y: size * 0.68, size: size * 0.52, align: 0.5 }));
  let loop;
  button.setAttribute("aria-label", `Keep idea ${n}`);
  button.setAttribute("aria-pressed", false);
  button.onclick = () => {
    const on = !kept.has(n);
    kept[on ? "add" : "delete"](n);
    button.setAttribute("aria-pressed", on);
    if (on) loop = draw(svg, [ring(size / 2, size / 2, size * 0.42, size * 0.4, 1.12)], { tool: "blue", speed: 420 }).g;
    else loop?.remove();
    choices();
  };
});
choices();

// Hands the list over, where the page can. The words are there to copy either way.
const button = $("#send");
const note = $("#sent");
window.claude?.use?.("room").then(async (room) => {
  const can = await room?.canSendToClaudeSession?.().catch(() => "off");
  button.hidden = can !== "available";
  const deliver = "userActivation" in MessageEvent.prototype ? "send" : "stage";
  button.onclick = () => {
    note.textContent = "";
    room.sendToClaudeSession({ choice: $("#words-to-send").textContent }, { deliver })
      .then(() => { note.textContent = "Check the channel."; })
      .catch(() => { note.textContent = "This may not have reached Claude."; });
  };
}).catch(() => {});
