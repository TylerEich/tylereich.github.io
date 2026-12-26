"use strict";
/* ---------- what I care about ----------
   Five small pictures. Each one plays as you scroll it into view, and again if
   you tap it. */
{
  const ease = (t) => smooth(clamp(t));
  const trace = (node, t) =>
    node.setAttribute("stroke-dasharray", `${clamp(t).toFixed(3)} 2`);
  const path = (svg, d, className = "") =>
    el("path", { d, class: className, pathLength: 1 }, svg);
  const VIEW = [120, 84];

  const DRAW = {
    // A question turns into a yes.
    check(svg) {
      const frame = el(
        "rect",
        { x: 34, y: 16, width: 52, height: 52, rx: 10, class: "soft" },
        svg,
      );
      frame.setAttribute("stroke-dasharray", "5 5");
      const solid = path(
        svg,
        "M44 16H76Q86 16 86 26V58Q86 68 76 68H44Q34 68 34 58V26Q34 16 44 16",
      );
      const ask = el("g", {}, svg);
      el("path", { d: "M53 36Q53 28 60 28T67 36Q67 41 60 44V48" }, ask);
      el("path", { d: "M60 56V56.1", class: "heavy" }, ask);
      const yes = path(svg, "M46 42L57 54L82 20", "hot heavy");
      return (p) => {
        ask.style.opacity = 1 - ease(p / 0.35);
        ask.setAttribute("transform", `translate(0 ${-8 * ease(p / 0.35)})`);
        trace(yes, ease((p - 0.32) / 0.36));
        yes.style.opacity = p > 0.32 ? 1 : 0;
        trace(solid, ease((p - 0.5) / 0.5));
        solid.style.opacity = p > 0.5 ? 1 : 0;
      };
    },
    // A finger comes in and presses the only button.
    early(svg) {
      el("rect", { x: 39, y: 5, width: 42, height: 74, rx: 8, class: "" }, svg);
      el("path", { d: "M48 19H72M48 27H64", class: "soft" }, svg);
      const button = el(
        "rect",
        { x: 47, y: 44, width: 26, height: 14, rx: 7, class: "soft" },
        svg,
      );
      const on = el(
        "rect",
        { x: 47, y: 44, width: 26, height: 14, rx: 7, class: "fill" },
        svg,
      );
      const wave = el("circle", { cx: 60, cy: 51, r: 10, class: "hot" }, svg);
      const tip = el("g", {}, svg);
      el("circle", { r: 7.5, class: "tip" }, tip);
      return (p) => {
        const come = ease(p / 0.45);
        const press = p > 0.45 && p < 0.62 ? 0.8 : 1;
        tip.setAttribute(
          "transform",
          `translate(${mix(104, 63, come)} ${mix(80, 53, come)}) scale(${press})`,
        );
        const w = clamp((p - 0.5) / 0.5);
        on.style.opacity = ease((p - 0.48) / 0.12);
        button.style.opacity = 1 - on.style.opacity;
        wave.setAttribute("r", mix(8, 30, w));
        wave.style.opacity = p > 0.5 ? (1 - w) * 0.9 : 0;
      };
    },
    // A mess of little squares puts itself away.
    chores(svg) {
      const all = Array.from({ length: 12 }, (_, i) => {
        const a = i * 2.4;
        return {
          from: [
            60 + Math.cos(a) * (18 + ((i * 7) % 30)),
            42 + Math.sin(a) * (12 + ((i * 5) % 20)),
            ((i * 47) % 160) - 80,
          ],
          to: [33 + (i % 4) * 18, 24 + ((i / 4) | 0) * 18],
          node: el(
            "rect",
            {
              x: -6,
              y: -6,
              width: 12,
              height: 12,
              rx: 2.6,
              class: i === 6 ? "fill" : "",
            },
            svg,
          ),
        };
      });
      return (p) =>
        all.forEach(({ from, to, node }, i) => {
          const t = ease((p - i * 0.045) / 0.5);
          node.setAttribute(
            "transform",
            `translate(${mix(from[0], to[0], t).toFixed(1)} ${mix(from[1], to[1], t).toFixed(1)}) rotate(${(from[2] * (1 - t)).toFixed(1)})`,
          );
        });
    },
    // A tangle pulls out straight.
    simple(svg) {
      const n = 90;
      const line = el("path", { class: "heavy" }, svg);
      const ends = [0, 1].map(() => el("circle", { r: 4, class: "fill" }, svg));
      return (p) => {
        const t = ease(p / 0.92);
        const pts = Array.from({ length: n + 1 }, (_, i) => {
          const u = i / n;
          const a = u * Math.PI * 2;
          const loose = Math.sin(u * Math.PI) ** 0.6 * (1 - t);
          return [
            mix(16, 104, u) +
              loose * (26 * Math.sin(a * 3.1) + 13 * Math.cos(a * 5.3 + 1)),
            42 + loose * (24 * Math.cos(a * 2.6) + 14 * Math.sin(a * 4.7 + 2)),
          ];
        });
        line.setAttribute(
          "d",
          `M${pts.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}`,
        );
        ends.forEach((e, i) => {
          const [x, y] = pts[i ? n : 0];
          e.setAttribute("cx", x);
          e.setAttribute("cy", y);
        });
      };
    },
    // A plain shop front gets its awning and its lights.
    good(svg) {
      el("path", { d: "M27 38V74H93V38" }, svg);
      const glow = el("path", { d: "M35 46H63V64H35Z", class: "lamp" }, svg);
      el("path", { d: "M35 46H63V64H35ZM72 74V46H85V74" }, svg);
      const cloth = Array.from({ length: 6 }, (_, i) => {
        const x = 21 + i * 13;
        const tx = 27 + i * 11;
        return el(
          "path",
          {
            d: `M${tx} 20H${tx + 11}L${x + 13} 36Q${x + 13} 42 ${x + 6.5} 42T${x} 36Z`,
            class: i % 2 ? "stripe" : "fill stripe-hot",
          },
          svg,
        );
      });
      el("path", { d: "M27 20H93" }, svg);
      const star = el(
        "path",
        {
          d: "M98 2Q99.500 9 106 10.500Q99.500 12 98 19Q96.500 12 90 10.500Q96.500 9 98 2Z",
          class: "fill",
        },
        svg,
      );
      return (p) => {
        cloth.forEach((c, i) => {
          const t = ease((p - i * 0.07) / 0.3);
          c.setAttribute(
            "transform",
            `translate(0 ${(20 * (1 - t)).toFixed(1)}) scale(1 ${Math.max(0.02, t).toFixed(3)})`,
          );
          c.style.opacity = t > 0.02 ? 1 : 0;
        });
        glow.style.opacity = ease((p - 0.6) / 0.25);
        const s = ease((p - 0.74) / 0.26);
        star.setAttribute(
          "transform",
          `translate(98 10.500) scale(${s.toFixed(3)}) rotate(${((1 - s) * 90).toFixed(1)}) translate(-98 -10.500)`,
        );
      };
    },
  };

  for (const tile of $$(".care li[data-draw]")) {
    const button = $("button", tile);
    const svg = el("svg", {
      viewBox: `0 0 ${VIEW.join(" ")}`,
      "aria-hidden": "true",
    });
    button.prepend(svg);
    const draw = DRAW[tile.dataset.draw](svg);
    if (Hand.still) {
      draw(1);
      continue;
    }
    const p = new Spring(0, 60, 15);
    let again = null; // playing it once more, by itself
    draw(0);
    scene(tile, (dt) => {
      const r = spot(tile);
      p.to = clamp(1.32 - (r.top + r.height / 2) / innerHeight / 0.72);
      if (again !== null) {
        again += dt / 1.3;
        draw(clamp(again));
        if (again < 1) return true;
        again = null;
        p.at = p.to = 1;
        tile.dataset.kept = "";
        return false;
      }
      if (tile.dataset.kept !== undefined) return false;
      const moving = p.tick(dt);
      draw(clamp(p.at));
      return moving;
    });
    button.onclick = () => {
      again = 0;
      wake();
    };
  }
}
