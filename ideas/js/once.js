/* 21. One sentence, five times, tighter every time. The last one works. */
{
  const root = $("#once");
  const list = $("ol", root);
  const status = $(".status", root);
  const row = (label, node) => {
    const li = make("li");
    li.append(make("small", "", label), node);
    list.append(li);
    return li;
  };
  const said = make("p", "said hand");
  const code = make("p", "mono", "when(order, \"ready\", () => text(order.phone, \"It’s ready.\"));");
  const check = make("p", "mono");
  check.append("Given an order that isn’t ready\nWhen somebody marks it ready\nThen one text goes out, once  ", make("b", "", "✓ passes"));
  const real = make("div", "real");
  const button = make("button", "", "Mark it ready");
  button.type = "button";
  const bubble = make("span", "bubble", "It’s ready.");
  real.append(button, bubble);
  const rows = [
    row("What you say", said),
    row("What I write down", make("p", "typed", "When an order is marked ready, text the customer.")),
    row("How we’ll know", check),
    row("What an agent writes and I read", code),
    row("What you get", real),
  ];
  say(said, "can it just text them when it’s ready");
  const later = (ms, f) => setTimeout(f, Hand.still ? 0 : ms);
  seen(root, 0.3, () => rows.forEach((li, i) => later(250 + i * 650, () => li.classList.add("on"))));
  button.onclick = () => {
    button.disabled = true;
    button.textContent = "Ready";
    rows.toReversed().forEach((li, i) => {
      later(i * 260, () => li.classList.add("lit"));
      later(i * 260 + 700, () => li.classList.remove("lit"));
    });
    later(500, () => bubble.classList.add("on"));
    later(1500, () => say(status, "That’s the whole job."));
    later(4200, () => {
      button.disabled = false;
      button.textContent = "Mark it ready";
      bubble.classList.remove("on");
    });
  };
}
