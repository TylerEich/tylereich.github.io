/* 23. It's lit for whatever time it is at his desk. */
demo("lamp", (root, w) => {
  const stage = $(".stage", root);
  const range = $("input", root);
  const status = $(".status", root);
  const h = Math.min(330, w * 0.78);
  const svg = canvas(stage, w, h);
  const cx = w / 2;
  const floor = h - 22;
  const k = Math.min(1, w / 460);
  const at = (x, y) => [cx + x * k, floor + y * k];
  const beam = el("path", { class: "beam", d: `M${at(-14, -196).join(" ")}L${at(58, -176).join(" ")}L${at(150, -4).join(" ")}L${at(-170, -4).join(" ")}Z` }, svg);
  draw(svg, [line(12, floor, w - 12, floor)]);
  // the lamp
  draw(svg, [curve([at(118, -4), at(120, -12), at(168, -12), at(170, -4)]), line(...at(144, -12), ...at(108, -126)), line(...at(108, -126), ...at(34, -214)), ring(...at(108, -126), 5 * k), poly([at(26, -226), at(48, -212), at(62, -174), at(-18, -198), at(26, -226)])]);
  // paper, a pencil, a mug
  draw(svg, [poly([at(-118, -5), at(-96, -34), at(28, -34), at(20, -5)]), line(...at(-92, -26), ...at(-20, -26)), line(...at(-98, -18), ...at(-6, -18)), poly([at(36, -6), at(84, -22), at(92, -24), at(86, -17), at(38, -2)])]);
  draw(svg, [poly([at(-196, -52), at(-192, -4), at(-154, -4), at(-150, -52), at(-196, -52)]), curve([at(-196, -44), at(-216, -40), at(-212, -16), at(-193, -14)])]);
  const steam = draw(svg, [curve([at(-184, -62), at(-178, -74), at(-186, -86), at(-178, -98)]), curve([at(-166, -62), at(-160, -76), at(-168, -88), at(-160, -100)])], { tool: "pencil" }).g;

  const LINES = [[5, "It’s late here. Leave a note."], [8, "Coffee first."], [12, "It’s morning at my desk."], [17, "It’s the middle of the day here."], [21, "Lamp’s on."], [25, "It’s late here. Leave a note."]];
  const show = (hour) => {
    const day = clamp((hour - 6.4) / 0.9) * clamp((18.2 - hour) / 1.2);
    root.style.setProperty("--dark", (1 - day).toFixed(3));
    root.classList.toggle("late", day < 0.55);
    beam.style.visibility = day > 0.98 ? "hidden" : "visible";
    steam.style.opacity = hour >= 5 && hour < 11 ? 1 : 0;
    range.value = hour;
    const clock = `${Math.floor(hour) % 12 || 12}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")} ${hour % 24 < 12 ? "AM" : "PM"}`;
    range.setAttribute("aria-valuetext", clock);
    say(status, `${clock}. ${LINES.find(([until]) => hour < until)[1]}`);
  };
  const [hh, mm] = new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit", timeZone: "America/New_York" }).split(":").map(Number);
  const now = (hh % 24) + mm / 60;
  range.oninput = () => {
    root.moved = true;
    stopTween("lamp");
    show(+range.value);
  };
  if (root.moved || root.lit) return show(root.moved ? +range.value : now);
  show(Hand.still ? now : 13);
  // Starts in daylight and runs forward to right now.
  if (!Hand.still) seen(root, 0.5, () => {
    if (root.moved) return;
    root.lit = true;
    const to = now < 13 ? now + 24 : now;
    tween("lamp", 2600, (t) => show(mixHour(13, to, t)));
  });
});
const mixHour = (a, b, t) => (a + (b - a) * t) % 24;
