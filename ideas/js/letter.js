/* ---------- The note ----------
   Whatever got ticked goes on it. Sending folds it into a plane and opens your
   own email app. Nothing here sends anything by itself. */
{
  const root = $("#post");
  const note = $(".letter", root);
  const lines = $(".lines", note);
  const send = $(".send", note);
  const mail = $("#contact .mail a");
  const base = mail.href;
  const ticked = new Set();
  const list = $$(".boxes li");

  function write() {
    const asks = list.filter((_, i) => ticked.has(i)).map((li) => li.dataset.ask);
    const says = ["Hi Tyler,", asks.length ? "I could use a hand with:" : "I’ve got a thing I could use a hand with.", ...asks.map((ask) => `- ${ask}`)];
    lines.replaceChildren(
      ...says.map((text) => {
        const p = make("p", "hand", text);
        return p;
      }),
    );
    $$("p", lines).forEach((p) => {
      Hand.rewrite(p);
      p.classList.add("ready");
    });
    send.href = mail.href = asks.length ? `${base}&body=${encodeURIComponent(`Hi Tyler,\n\nI could use a hand with:\n${asks.map((ask) => `- ${ask}`).join("\n")}\n\n`)}` : base;
  }

  // Tick a box and it goes on the note.
  list.forEach((li, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "checkbox");
    button.setAttribute("aria-label", li.dataset.ask);
    li.prepend(button);
    const svg = el("svg", { width: 24, height: 32, "aria-hidden": "true" }, button);
    draw(svg, [box(1, 8, 16, 16, 2)]);
    let mark;
    const set = (on) => {
      button.setAttribute("aria-checked", on);
      ticked[on ? "add" : "delete"](i);
      if (on) {
        mark = draw(svg, [tick(3, 21, 17)], { speed: 150 }).g;
        mark.style.strokeWidth = "2.6px";
      } else mark?.remove();
      write();
    };
    button.setAttribute("aria-checked", false);
    li.addEventListener("click", ({ target }) => target.closest("a") || set(!ticked.has(i)));
  });
  write();

  /* folding: a sheet, two corners in, the sides over, and it's a plane */
  const at = (stops, t) => {
    const n = stops.length - 1;
    const i = Math.min(n - 1, Math.floor(t * n));
    const s = smooth(t * n - i);
    return stops[i].map((p, k) => [mix(p[0], stops[i + 1][k][0], s), mix(p[1], stops[i + 1][k][1], s)]);
  };
  function fly() {
    const w = note.offsetWidth;
    const h = note.offsetHeight;
    const c = (0.5 * w) / h;
    const svg = el("svg", { class: "fold", width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" }, root);
    Object.assign(svg.style, { left: `${note.offsetLeft}px`, top: `${note.offsetTop}px` });
    const plane = el("g", {}, svg);
    const parts = ["body", "flap", "flap"].map((name) => el("path", { class: `p-${name}` }, plane));
    const shape = {
      body: [[[0, 0], [0.5, 0], [1, 0], [1, 1], [0, 1]], [[0, c], [0.5, 0], [1, c], [1, 1], [0, 1]], [[0.34, 0.55], [0.5, 0], [0.66, 0.55], [0.8, 1], [0.2, 1]]],
      left: [[[0, 0], [0.5, 0], [0, c]], [[0.5, c], [0.5, 0], [0, c]], [[0.5, 0.94], [0.5, 0], [0.2, 1]]],
      right: [[[1, 0], [0.5, 0], [1, c]], [[0.5, c], [0.5, 0], [1, c]], [[0.5, 0.94], [0.5, 0], [0.8, 1]]],
    };
    const d = (points) => `M${points.map(([x, y]) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`).join("L")}Z`;
    const pose = (t) => [shape.body, shape.left, shape.right].forEach((stops, i) => parts[i].setAttribute("d", d(at(stops, t))));
    pose(0);
    note.classList.add("gone");
    const trail = el("path", { class: "pencil trail" }, svg);
    const dots = [];
    tween("fold", 620, pose, () => {
      const [ox, oy] = [w / 2, h / 2];
      const far = Math.max(innerWidth, 700);
      tween("fly", 1150, (t) => {
        // Down a little, then up and away.
        const x = far * (0.06 * Math.sin(t * 6) * (1 - t) + t * t * 0.95);
        const y = 60 * Math.sin(t * Math.PI * 1.1) - 900 * t ** 3;
        const last = dots.at(-1) ?? [ox, oy];
        dots.push([ox + x, oy + y]);
        const aim = (Math.atan2(oy + y - last[1], ox + x - last[0]) * 180) / Math.PI + 90;
        plane.setAttribute("transform", `translate(${ox + x} ${oy + y}) rotate(${mix(0, aim, clamp(t * 4)).toFixed(1)}) scale(${mix(1, 0.34, clamp(t * 1.6)).toFixed(3)}) translate(${-ox} ${-oy})`);
        trail.setAttribute("d", `M${dots.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}`);
      }, () => {
        plane.remove();
        trail.classList.add("fade");
        setTimeout(() => {
          svg.remove();
          lines.replaceChildren();
          for (const text of ["It’s in your email app now.", "It isn’t sent until you press send there."]) {
            const p = make("p", "hand", text);
            lines.append(p);
            Hand.rewrite(p);
            p.classList.add("ready");
          }
          note.classList.remove("gone");
        }, 500);
      });
    });
  }
  send.addEventListener("click", (event) => {
    if (Hand.still || note.classList.contains("gone") || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const { href } = send;
    fly();
    // Long enough to see it fold, short enough that it's still your click.
    setTimeout(() => Object.assign(document.createElement("a"), { href }).click(), 900);
  });
  const lift = hint(root, () => note.animate([{ rotate: "-1.2deg" }, { rotate: "0.8deg", translate: "0 -7px" }, { rotate: "-1.2deg" }], { duration: 1100, easing: "ease-in-out" }));
  root.dataset.rest = "";
  send.addEventListener("click", () => lift.used());
}
