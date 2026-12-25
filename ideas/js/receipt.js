/* 22. What the page really took. Every number is counted when it prints. */
{
  const root = $("#receipt");
  const strip = $(".strip", root);
  let far = 0;
  let last = scrollY;
  addEventListener("scroll", () => {
    far += Math.abs(scrollY - last);
    last = scrollY;
  }, { passive: true });
  const line2 = (a, b) => {
    const p = make("p");
    p.append(make("span", "", a), make("b", "", b));
    return p;
  };
  function print() {
    const files = performance.getEntriesByType?.("resource").filter(({ name }) => name.startsWith(new URL(".", document.baseURI).href)) ?? [];
    const size = files.reduce((sum, f) => sum + (f.encodedBodySize || 0), 0);
    const strokes = $$("svg path").reduce((sum, p) => sum + (p.getAttribute("d").match(/M/g)?.length ?? 0), 0);
    const now = new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    strip.replaceChildren(
      make("p", "mid", "TYLER EICH"),
      make("p", "mid", now),
      make("hr"),
      line2("Files", String(files.length + 1)),
      ...(size ? [line2("Weight", `${Math.round(size / 1024)} KB`)] : []),
      line2("Pen strokes", strokes.toLocaleString("en-US")),
      line2("Frameworks", "0"),
      line2("Trackers", "0"),
      make("hr"),
      line2("You scrolled", `${(far / 96 / 12).toFixed(1)} feet`),
      make("hr"),
      make("p", "mid", "Need one of these?"),
      make("p", "mid", "me@tylereich.com"),
    );
    tween("print", 2600, (t) => {
      // It comes out in little jerks, like they do.
      const steps = 16;
      const at = (Math.floor(t * steps) + clamp(((t * steps) % 1) * 2)) / steps;
      strip.style.transform = `translateY(${(-104 + at * 104).toFixed(2)}%)`;
    });
  }
  seen(root, 0.45, print);
  $(".act", root).onclick = print;
}
