// A plugin with a panel: draw() says what's under its fields, press() is its button.
const n = (v) => +v.toFixed(3);

/** The selected shapes and the box round them; null if there's nothing to copy */
async function picked() {
  const all = (await pilight.design.list({ selected: true })).filter((i) => i.kind !== "image");
  if (!all.length) return null;
  const x = Math.min(...all.map((i) => i.box.x)), y = Math.min(...all.map((i) => i.box.y));
  return { all, x, y, w: Math.max(...all.map((i) => i.box.x + i.box.width)) - x, h: Math.max(...all.map((i) => i.box.y + i.box.height)) - y };
}
/** Rows and columns of a w × h piece on the sheet */
function plan(w, h, v) {
  const fits = (pw, ph) => ({ pw, ph, across: Math.floor((v.width + v.gap + 1e-6) / (pw + v.gap)), down: Math.floor((v.height + v.gap + 1e-6) / (ph + v.gap)) });
  const a = fits(w, h), b = fits(h, w), turned = v.turn && b.across * b.down > a.across * a.down, p = turned ? b : a;
  return { ...p, turned, most: Math.max(0, p.across * p.down), places: Array.from({ length: Math.min(v.wanted, Math.max(0, p.across * p.down)) }, (_, i) => [(i % p.across) * (p.pw + v.gap), Math.floor(i / p.across) * (p.ph + v.gap)]) };
}

pilight.panels.on("sheet", {
  async draw(v) {
    const s = await picked();
    if (!s || !(s.w > 0 && s.h > 0)) return { note: "Select a shape to see how many fit." };
    const p = plan(s.w, s.h, v);
    if (!p.most) return { problem: "It's bigger than the sheet." };
    return {
      width: v.width, height: v.height,
      shapes: [{ d: `M0 0H${v.width}V${v.height}H0Z`, look: "faint" }, { d: p.places.map(([x, y]) => `M${n(x)} ${n(y)}h${n(p.pw)}v${n(p.ph)}h${n(-p.pw)}z`).join(""), look: "accent" }],
      rows: [["Fit on the sheet", p.most], ["Sheets for " + v.wanted, Math.ceil(v.wanted / p.most)], ["Sheet used", Math.round((100 * p.places.length * s.w * s.h) / (v.width * v.height)) + " %"]],
    };
  },
  async press(button, v) {
    let s = await picked();
    if (!s) throw new Error("Select a shape first.");
    let p = plan(s.w, s.h, v);
    if (!p.most) throw new Error("It's bigger than the sheet.");
    if (p.turned) {
      await pilight.design.update(s.all.map((i) => i.id), { rotate: 90 });
      s = (await picked()) ?? s;
      p = plan(s.w, s.h, { ...v, turn: false });
    }
    const parts = [];
    for (const i of s.all) parts.push({ i, d: (await pilight.design.get(i.id)).path ?? "" });
    // the first place is where the selected shapes go themselves
    /** @type {PiLight.NewPath[]} */
    const all = [];
    for (const [x, y] of p.places.slice(1)) for (const { i, d } of parts) if (d) all.push({ type: "path", d, layer: i.layer, name: i.name, x: x + i.box.x - s.x, y: y + i.box.y - s.y });
    await pilight.design.update(s.all.map((i) => i.id), { dx: -s.x, dy: -s.y });
    if (all.length) await pilight.design.add(all);
    await pilight.ui.message(`${p.places.length} laid out.`);
  },
});
pilight.events.on("selection.changed", () => pilight.panels.redraw("sheet"));
pilight.events.on("design.changed", () => pilight.panels.redraw("sheet"));
