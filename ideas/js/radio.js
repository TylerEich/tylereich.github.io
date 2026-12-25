/* ---------- The radio ----------
   Static until it's on a station. Each station is something people really call
   about, and the smallest thing that would fix it. It tunes itself once. */
{
  const STATIONS = [
    [14, "We type everything in twice.", "Join the two up. That’s a small job."],
    [38, "The last guy left halfway through.", "I’ll read it and tell you what it needs."],
    [63, "They keep calling to ask if it’s ready.", "Text them when it is. You don’t need an app."],
    [87, "Should this be an app?", "Maybe. Let’s try a web page first."],
  ];
  const HOME = 63;
  const root = $("#radio");
  const air = $(".air", root);
  const set = $(".set", root);
  const words = make("div", "words");
  const answer = make("p", "hand answer");
  const heard = make("p", "sr");
  const range = Object.assign(document.createElement("input"), { type: "range", min: 0, max: 100, step: 0.1 });
  range.setAttribute("aria-label", "Tune the radio");
  air.append(words, heard, answer);
  let at = Hand.still ? HOME : 2;
  let touched = false;

  fit(root, (w) => {
    /* the words, and where each point of each stroke drifts to when it's off */
    const size = w < 480 ? 27 : 36;
    const lh = size * 1.35;
    const wrap = (text) => {
      const lines = [""];
      for (const word of text.split(" ")) {
        const next = `${lines.at(-1)} ${word}`.trim();
        if (lines.at(-1) && Hand.measure(next, size) > w - 8) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      return lines;
    };
    const tall = Math.max(...STATIONS.map(([, text]) => wrap(text).length));
    const svg = canvas(words, w, tall * lh + 8);
    const says = STATIONS.map(([v, text]) => {
      const lines = wrap(text);
      const lift = ((tall - lines.length) * lh) / 2;
      const strokes = lines.flatMap((words, i) => letters(words, { size, y: lift + lh * (i + 0.78), loose: 0.9 }));
      return { v, points: strokes.map(({ p }) => p.map(([x, y]) => [x, y, Hand.around(1), Hand.around(1), Hand.around(3)])) };
    });
    const loud = el("path", { class: "ink" }, svg);
    loud.style.strokeWidth = `${size * 0.062}px`;

    /* the radio */
    const H = w < 480 ? 176 : 196;
    const box1 = canvas(set, w, H);
    const left = w < 480 ? 92 : 128;
    const knob = [w - (w < 480 ? 46 : 60), H * 0.56, w < 480 ? 29 : 36];
    const scale = [left + 14, knob[0] - knob[2] - 26];
    const X = (v) => scale[0] + ((scale[1] - scale[0]) * v) / 100;
    draw(box1, [box(3, 22, w - 6, H - 38, 18), line(26, H - 16, 26, H - 6), line(w - 26, H - 16, w - 26, H - 6), line(w * 0.72, 22, w * 0.9, 2)]);
    draw(box1, [ring((left + 6) / 2 + 4, H * 0.54, left * 0.34), ring((left + 6) / 2 + 4, H * 0.54, left * 0.08)]);
    draw(box1, [shade((left + 6) / 2 + 4 - left * 0.24, H * 0.54 - left * 0.24, left * 0.48, left * 0.48, 7)], { tool: "pencil" });
    draw(box1, [box(left, 44, scale[1] - left + 14, H - 84, 8)]);
    draw(box1, Array.from({ length: 21 }, (_, i) => line(X(i * 5), 54, X(i * 5), i % 5 ? 61 : 67)), { tool: "pencil" });
    draw(box1, STATIONS.map(([v]) => ring(X(v), H - 53, 2.4)), { tool: "pencil" });
    draw(box1, [ring(...knob), ring(knob[0], knob[1], knob[2] * 0.72)]);
    const needle = draw(box1, [line(0, 50, 0, H - 46)]).g;
    needle.style.strokeWidth = "2.6px";
    const pointer = draw(box1, [line(0, -knob[2] * 0.2, 0, -knob[2] * 0.64)]).g;
    pointer.style.strokeWidth = "3px";
    set.append(range);
    Object.assign(range.style, { left: `${scale[0] - 14}px`, width: `${scale[1] - scale[0] + 28}px`, top: "44px", height: `${H - 84}px` });
    const grip = make("i", "grip");
    set.append(grip);
    Object.assign(grip.style, { left: `${knob[0] - knob[2] - 6}px`, top: `${knob[1] - knob[2] - 6}px`, width: `${knob[2] * 2 + 12}px`, height: `${knob[2] * 2 + 12}px` });

    const show = (v) => {
      at = clamp(v, 0, 100);
      range.value = at;
      needle.setAttribute("transform", `translate(${X(at).toFixed(1)} 0)`);
      pointer.setAttribute("transform", `translate(${knob[0]} ${knob[1]}) rotate(${(at * 2.7 - 135).toFixed(1)})`);
      const near = says.reduce((a, b) => (Math.abs(b.v - at) < Math.abs(a.v - at) ? b : a));
      const off = clamp((Math.abs(near.v - at) - 0.6) / 9);
      const noise = off ** 1.4;
      const hiss = at * 1.7;
      loud.setAttribute(
        "d",
        near.points
          .map((p) => "M" + p.map(([x, y, dx, dy, f]) => {
            const s = Math.sin(hiss * 3 + f * 40);
            return `${(x + (dx + s) * noise * size * 0.9).toFixed(1)} ${(y + (dy + s) * noise * size * 0.75).toFixed(1)}`;
          }).join("L"))
          .join(""),
      );
      loud.style.opacity = mix(1, 0.32, off);
      answer.classList.toggle("on", off === 0);
      if (off === 0) {
        const [, said, fix] = STATIONS[says.indexOf(near)];
        if (heard.textContent !== said) heard.textContent = said;
        say(answer, fix);
      }
    };
    root.show = show;
    show(at);

    // Turn the knob sideways, or slide along the scale. Up and down still scrolls.
    grip.onpointerdown = (event) => {
      grip.setPointerCapture(event.pointerId);
      const from = event.clientX;
      const was = at;
      mine();
      grip.onpointermove = (e) => show(was + (e.clientX - from) * 0.45);
      grip.onpointerup = grip.onpointercancel = () => {
        grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
        // A plain tap goes to the next station.
        if (Math.abs(at - was) < 0.5) glide((STATIONS.find(([v]) => v > was + 1) ?? STATIONS[0])[0], 900);
        else settle();
      };
    };
  });

  const wiggle = hint(root, () => {
    const from = at;
    tween("radio", 1100, (t) => root.show(from + Math.sin(t * Math.PI * 2) * 3.2 * (1 - t)), () => root.show(from));
  });
  function mine() {
    touched = true;
    wiggle.used();
    stop("radio");
  }
  const glide = (to, ms) => {
    const from = at;
    tween("radio", ms, (t) => root.show(mix(from, to, smooth(t))));
  };
  // It never stays between stations.
  function settle() {
    const [to] = STATIONS.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a));
    glide(to, 420);
  }
  range.oninput = () => {
    mine();
    root.show(+range.value);
  };
  range.onchange = settle;
  range.onkeydown = (event) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    mine();
    const i = STATIONS.findIndex(([v]) => Math.abs(v - at) < 12);
    glide(STATIONS[clamp(i + step, 0, STATIONS.length - 1)][0], 500);
  };
  if (Hand.still) root.dataset.rest = "";
  else
    Hand.seen(root, 0.55, () => {
      if (touched) return;
      const from = at;
      // Past the others, a little too far, and back.
      tween("radio", 4200, (t) => root.show(t < 0.8 ? mix(from, HOME + 6, 1 - (1 - t / 0.8) ** 1.7) : mix(HOME + 6, HOME, smooth((t - 0.8) / 0.2))), () => (root.dataset.rest = ""));
    });
}
