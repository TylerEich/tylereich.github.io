/* ---------- Small jobs ----------
   A pad with one made-up website on it, a page for each thing they asked for.
   The corner folds over a line halfway between where it was and where it is. */
{
  const root = $("#flip");
  const pad = $(".sheets", root);
  const asks = $("#small .asks");
  const ASKS = ["The first go.", "“Can you make the number bigger?”", "“Say we’re closed Mondays.”", "“People keep asking what it costs.”"];
  const site = (n) => {
    const page = make("div", `sheet v${n}`);
    const top = make("div", "s-top");
    top.append(make("b", "", "Corner Shoe Repair"));
    const hero = make("div", "s-hero");
    hero.append(make("strong", "", "Soles, heels and zippers."));
    hero.append(make("span", n < 1 ? "s-tel" : "s-tel s-big", n < 1 ? "Call 555-0142" : "Call 555-0142"));
    page.append(top, hero);
    if (n < 2) page.append(make("p", "s-text", "We’re open 8 to 5. Come on in."));
    else {
      const days = make("div", "s-days");
      [["Mon", "Closed"], ["Tue to Fri", "8 to 5"], ["Sat", "9 to 1"]].forEach(([d, t]) => {
        const row = make("p");
        row.append(make("span", "", d), make("b", "", t));
        days.append(row);
      });
      page.append(days);
    }
    if (n > 2) {
      const costs = make("div", "s-costs");
      [["Heels", "$18"], ["Soles", "$45"], ["Zipper", "$25"]].forEach(([d, t]) => {
        const one = make("p");
        one.append(make("b", "", t), make("span", "", d));
        costs.append(one);
      });
      page.append(costs);
    }
    return page;
  };
  const items = ASKS.map((text, i) => {
    const li = make("li");
    const button = make("button", "", text);
    button.type = "button";
    button.onclick = () => (mine(), go(i));
    li.append(button);
    asks.append(li);
    return li;
  });
  const sheets = ASKS.map((_, i) => site(i));
  const back = make("div", "sheet back");
  const corner = make("button", "corner");
  corner.type = "button";
  corner.setAttribute("aria-label", "Flip to the next page");
  let now = Hand.still ? ASKS.length - 1 : 0;
  let W = 300;
  let H = 400;
  let tip = [0, 0];

  // Cuts a polygon along a line, keeping the side that `side` says yes to.
  const cut = (points, side) =>
    points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length];
      const [da, db] = [side(a), side(b)];
      const out = da >= 0 ? [a] : [];
      if (da >= 0 !== db >= 0) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
      return out;
    });
  const clip = (points) => (points.length > 2 ? `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})` : "polygon(0 0, 0 0, 0 0)");

  // The corner of the top page is held at (x, y).
  function fold(x, y) {
    tip = [x, y];
    const [dx, dy] = [W - x, H - y];
    const length = Math.hypot(dx, dy) || 1;
    const [ux, uy] = [dx / length, dy / length];
    const mid = [(W + x) / 2, (H + y) / 2];
    const side = ([px, py]) => (mid[0] - px) * ux + (mid[1] - py) * uy;
    const page = [[0, 0], [W, 0], [W, H], [0, H]];
    const top = sheets[now];
    top.style.clipPath = clip(cut(page, side));
    const over = cut(page, (p) => -side(p)).map((p) => {
      const d = 2 * side(p);
      return [p[0] + ux * d, p[1] + uy * d];
    });
    back.style.clipPath = clip(over);
    back.style.background = `linear-gradient(${(Math.atan2(uy, ux) * 180) / Math.PI + 90}deg, var(--back) ${50 - (length / (W + H)) * 60}%, var(--back-dark) 60%, var(--back) 74%)`;
  }
  const lying = () => [W - 34, H - 30];
  const next = () => (now + 1) % sheets.length;

  function stackUp() {
    sheets.forEach((sheet, i) => {
      sheet.style.zIndex = i === now ? 3 : i === next() ? 2 : 1;
      sheet.style.visibility = i === now || i === next() ? "visible" : "hidden";
      sheet.style.clipPath = "none";
      sheet.setAttribute("aria-hidden", i !== now);
    });
    items.forEach((li, i) => {
      li.classList.toggle("on", i <= now);
      li.classList.toggle("now", i === now);
      $("button", li).setAttribute("aria-current", i === now);
    });
    fold(...lying());
  }
  function turn(done) {
    const [x, y] = tip;
    tween("flip", 760, (t) => {
      const s = smooth(t);
      // Up and over the binding.
      fold(mix(x, W * 0.86, s) - Math.sin(s * Math.PI) * W * 0.34, mix(y, -H, s));
    }, () => {
      now = next();
      stackUp();
      done?.();
    });
  }
  function relax() {
    const from = tip;
    const to = lying();
    tween("flip", 320, (t) => fold(mix(from[0], to[0], smooth(t)), mix(from[1], to[1], smooth(t))));
  }
  function go(i) {
    if (i === now) return relax();
    stop("flip");
    // Straight there: the page it lands on is the next one down.
    sheets.forEach((sheet, n) => {
      sheet.style.zIndex = n === now ? 3 : n === i ? 2 : 1;
      sheet.style.visibility = n === now || n === i ? "visible" : "hidden";
    });
    const [x, y] = tip;
    tween("flip", 760, (t) => {
      const s = smooth(t);
      fold(mix(x, W * 0.86, s) - Math.sin(s * Math.PI) * W * 0.34, mix(y, -H, s));
    }, () => {
      now = i;
      stackUp();
    });
  }

  pad.append(...sheets, back, corner);
  fit(root, () => {
    stop("flip");
    W = pad.clientWidth;
    H = pad.clientHeight;
    stackUp();
  });

  const peek = hint(root, () => {
    const [x, y] = lying();
    tween("flip", 1000, (t) => {
      const s = Math.sin(t * Math.PI);
      fold(x - s * 26, y - s * 22);
    });
  });
  let touched = false;
  function mine() {
    touched = true;
    peek.used();
    stop("flip");
  }
  corner.onpointerdown = (event) => {
    corner.setPointerCapture(event.pointerId);
    mine();
    const r = pad.getBoundingClientRect();
    let moved = 0;
    const from = [event.clientX, event.clientY];
    const start = tip;
    corner.onpointermove = (e) => {
      moved = Math.max(moved, Math.hypot(e.clientX - from[0], e.clientY - from[1]));
      let x = Math.min(W - 4, start[0] + e.clientX - from[0]);
      let y = Math.min(H - 4, start[1] + e.clientY - from[1]);
      // It's bound at the top, so the corner can only go as far as the paper lets it.
      const reach = Math.hypot(x - W, y);
      if (reach > H) {
        x = W + ((x - W) * H) / reach;
        y = (y * H) / reach;
      }
      fold(x, y);
    };
    corner.onpointerup = corner.onpointercancel = (e) => {
      corner.onpointermove = corner.onpointerup = corner.onpointercancel = null;
      corner.dataset.used = "1";
      const pulled = Math.hypot(W - tip[0], H - tip[1]);
      if (e.type === "pointerup" && (moved < 6 || pulled > W * 0.45)) turn();
      else relax();
    };
  };
  corner.onclick = (event) => {
    // Pointers are handled above. This one is for keyboards.
    if (event.detail === 0) {
      mine();
      turn();
    }
  };
  if (Hand.still) root.dataset.rest = "";
  else
    Hand.seen(root, 0.6, () => {
      const on = () => setTimeout(() => {
        if (touched) return;
        if (now < sheets.length - 1) turn(on);
        else root.dataset.rest = "";
      }, now ? 1100 : 900);
      on();
    });
}
