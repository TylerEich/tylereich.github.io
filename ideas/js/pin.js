/* ---------- Business Time Tracker ----------
   The tablet stays put and the page slides past it. Each stretch shows it the
   way it looked at that point, and the last one is the real thing. */
{
  const track = $("#pin");
  const pin = $(".pin", track);
  const layers = $$(".layer", pin);
  const cuts = $$(".line", pin);
  const [first, second, third] = layers.map((layer) => $(".device", layer));
  const kiosk = $("#kiosk");
  const tablet = $(".tablet", pin);

  // The idea, before anybody has thought about it.
  function scribble(w, h) {
    const svg = canvas(first, w, h);
    const X = (n) => (n * w) / 100;
    const Y = (n) => (n * h) / 100;
    const put = (strokes, tool = "pencil") => (draw(svg, strokes, { tool }).g.style.strokeWidth = "2.3px");
    const word = (text, x, y, size, loose = 3) => put(letters(text, { x: X(x), y: Y(y), size: X(size), loose }));
    put([poly([[X(3), Y(2)], [X(97), Y(-1)], [X(101), Y(98)], [X(1), Y(101)], [X(2), Y(0)]], 4)]);
    word("time clock", 14, 16, 13);
    put([curve([[X(13), Y(20)], [X(45), Y(18)], [X(76), Y(20)]])]);
    word("1 2 3", 17, 37, 12);
    word("4 5 6", 19, 49, 12);
    word("7 8 9", 16, 61, 12);
    put([ring(X(36), Y(46), X(31), Y(22), 1.7)]);
    word("big!!", 74, 37, 9);
    put(arrow([[X(80), Y(41)], [X(78), Y(47)], [X(71), Y(51)]], X(4)));
    word("in / out / lunch", 11, 81, 9.5);
    word("who’s here?", 42, 93, 8.5);
    put(arrow([[X(38), Y(91)], [X(28), Y(92)], [X(20), Y(86)]], X(4)));
  }

  function wire() {
    const plain = tablet.cloneNode(true);
    plain.classList.add("wire");
    plain.inert = true;
    plain.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    const screen = $(".screen", plain);
    screen.dataset.view = "pad";
    $(".ask", plain).textContent = "enter code";
    $(".mark", plain).textContent = "time_clock";
    $("time", plain).textContent = "00:00";
    third.replaceChildren(plain);
  }

  const place = () => {
    const r = track.getBoundingClientRect();
    const view = pin.clientHeight;
    if (r.top > innerHeight || r.bottom < 0) return;
    // Three crossings, with a rest at the start and a longer one at the end.
    const p = clamp(-r.top / (r.height - view)) * 3.75 - 0.2;
    for (let i = 1; i < 4; i++) {
      const edge = Hand.still ? 0 : 1 - clamp((p - (i - 1)) / 0.84);
      layers[i].style.clipPath = edge ? `inset(${(edge * 100).toFixed(2)}% 0 0 0)` : "none";
      cuts[i - 1].style.transform = `translateY(${(edge * view).toFixed(1)}px)`;
      cuts[i - 1].style.opacity = edge > 0 && edge < 1 ? 1 : 0;
    }
  };

  fit(tablet, () => {
    const was = kiosk.dataset.view;
    kiosk.dataset.view = "pad";
    const [w, h] = [tablet.offsetWidth, tablet.offsetHeight];
    scribble(w, h);
    trace(tablet, canvas(second, w, h));
    wire();
    kiosk.dataset.view = was;
    place();
  });
  addEventListener("scroll", place, { passive: true });
  addEventListener("resize", place);
  // Somebody using a keyboard gets the finished one.
  pin.addEventListener("focusin", ({ target }) => {
    if (target.matches(":focus-visible") && track.getBoundingClientRect().bottom > innerHeight + 4)
      scrollTo({ top: scrollY + track.getBoundingClientRect().bottom - innerHeight, behavior: "instant" });
  });

  // On a wide screen the office sits beside the tablet. On a phone it's underneath.
  const office = $(".office");
  const wide = matchMedia("(min-width: 960px)");
  const seat = () => $(wide.matches ? ".wide-slot" : ".low-slot").append(office);
  wide.addEventListener?.("change", seat);
  seat();
}
