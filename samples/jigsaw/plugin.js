// Jigsaw Maker: cut lines with a tab in every piece, over the selected shape or picture.
const MOST = 50; // pieces each way
const SMALLEST = 5; // mm

// one side of a piece, from 0 to 1 along it: [along, out] of each Bézier point, tab to one side
const TAB = [[0.2, 0], [0.44, -0.04], [0.4, 0.07], [0.3, 0.28], [0.7, 0.28], [0.6, 0.07], [0.56, -0.04], [0.8, 0], [1, 0]];
const n = (v) => v.toFixed(2);

/** The same numbers every time for the same pattern, so the picture is what gets cut */
const dice = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/** A cut from one edge of the puzzle to the other. `at(along, out)`: where that is, in mm. */
function cut(sides, length, size, tab, roll, at) {
  const [x0, y0] = at(0, 0);
  let d = `M${n(x0)} ${n(y0)}`;
  for (let i = 0; i < sides; i++) {
    const way = roll() < 0.5 ? 1 : -1;
    // a smaller tab is narrower too
    d += "C" + TAB.map(([a, o], k) => at((i + (k > 0 && k < 7 ? 0.5 + (a - 0.5) * tab : a)) * length, way * o * tab * size).map(n).join(" ")).join(" ");
  }
  return d;
}

/** Every line of a puzzle at x, y, in mm */
function puzzle(x, y, w, h, v) {
  const pw = w / v.across, ph = h / v.down, size = Math.min(pw, ph), tab = v.tab / 100, roll = dice(v.pattern * 7919);
  for (let i = 0; i < 5; i++) roll();
  const lines = v.outline ? [`M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`] : [];
  for (let c = 1; c < v.across; c++) lines.push(cut(v.down, ph, size, tab, roll, (a, o) => [x + c * pw + o, y + a]));
  for (let r = 1; r < v.down; r++) lines.push(cut(v.across, pw, size, tab, roll, (a, o) => [x + a, y + r * ph + o]));
  return lines;
}

pilight.commands.on("make", async (made) => {
  // editing one: as big as it is now. A new one goes over what's selected
  const picked = made ? [{ box: { x: 0, y: 0, width: made.width, height: made.height } }] : await pilight.design.list({ selected: true }), info = await pilight.design.info();
  const x = Math.min(...picked.map((i) => i.box.x)), y = Math.min(...picked.map((i) => i.box.y));
  const w = Math.max(...picked.map((i) => i.box.x + i.box.width)) - x, h = Math.max(...picked.map((i) => i.box.y + i.box.height)) - y;
  if (Math.min(w, h) < 2 * SMALLEST) throw new Error("Select something at least 10 mm wide and high.");

  const inch = info.units === "in", len = (v) => (inch ? (v / 25.4).toFixed(2) : v.toFixed(1)), unit = inch ? "in" : "mm";
  const usual = (v) => Math.min(MOST, Math.max(2, Math.round(v / 25)));
  const layers = info.layers.filter((l) => l.type === "cut" && !l.hidden && !l.locked);
  const v = await pilight.ui.form({
    title: made ? "Change Jigsaw" : "Make Jigsaw",
    ok: made ? "Change" : "Make",
    values: made?.values,
    fields: [
      { type: "number", id: "across", label: "Pieces across", value: usual(w), min: 1, max: MOST, whole: true },
      { type: "number", id: "down", label: "Pieces down", value: usual(h), min: 1, max: MOST, whole: true },
      { type: "slider", id: "tab", label: "Tab size", value: 100, min: 50, max: 120, step: 5, unit: "%" },
      { type: "number", id: "pattern", label: "Pattern", value: 1 + Math.floor(Math.random() * 999), min: 1, max: 999, whole: true, hint: "Each number turns the tabs a different way" },
      { type: "check", id: "outline", label: "Cut the outside edge too", value: true },
      ...(made ? [] : [/** @type {const} */ ({ type: "choice", id: "layer", label: "Layer", options: [{ value: "", label: "New cut layer" }, ...layers.map((l) => ({ value: l.id, label: l.name }))] })]),
    ],
  }, (v) => {
    const pw = w / v.across, ph = h / v.down;
    if (v.across * v.down < 2) return { problem: "Make at least two pieces." };
    if (Math.min(pw, ph) < SMALLEST) return { problem: `The pieces would be ${len(pw)} × ${len(ph)} ${unit}. Use fewer.` };
    const lines = puzzle(0, 0, w, h, v), edge = `M0 0H${n(w)}V${n(h)}H0Z`;
    /** @type {PiLight.Shape[]} */
    const shapes = lines.map((d) => ({ d }));
    if (!v.outline) shapes.unshift({ d: edge, look: "faint" });
    return {
      width: w, height: h, shapes, note: `${v.across * v.down} pieces, ${len(pw)} × ${len(ph)} ${unit} each`,
    };
  });
  if (!v) return; // canceled

  // one shape, so it can be edited; its box is the whole puzzle, even without the outside edge
  const d = puzzle(x, y, w, h, v).join(""), box = { x, y, width: w, height: h };
  if (made) return pilight.design.redraw(made.id, { d, box, values: v });
  const layer = v.layer || (await pilight.design.addLayer({ name: "Jigsaw", type: "cut" })).id;
  await pilight.design.add({ type: "path", d, layer, name: "Jigsaw", edit: { command: "make", values: v, box } });
});
