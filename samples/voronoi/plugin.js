// Voronoi Panel: the window and the drawing. The cells come from Rust (rust/src/lib.rs, built into voronoi.wasm).
const { cells } = pilight.wasm;
const n = (v) => v.toFixed(2);

const holes = (v, x, y) => cells(x, y, v.width, v.height, v.count, v.even, v.wall, v.round / 100, v.pattern);

pilight.commands.on("make", async (made) => {
  // as big as what's selected, and in its place
  const picked = await pilight.design.list({ selected: true });
  const x = Math.min(...picked.map((i) => i.box.x)), y = Math.min(...picked.map((i) => i.box.y));
  const w = Math.max(...picked.map((i) => i.box.x + i.box.width)) - x, h = Math.max(...picked.map((i) => i.box.y + i.box.height)) - y;
  const fits = picked.length && w >= 10 && h >= 10;

  const v = await pilight.ui.form({
    title: made ? "Change Voronoi Panel" : "Make Voronoi Panel",
    ok: made ? "Change" : "Make",
    values: made && { ...made.values, width: made.width, height: made.height }, // as big as it is now
    fields: [
      { type: "number", id: "width", label: "Width", value: fits ? w : 200, min: 10, max: 1500, unit: "mm" },
      { type: "number", id: "height", label: "Height", value: fits ? h : 150, min: 10, max: 1500, unit: "mm" },
      { type: "number", id: "count", label: "Cells", value: 120, min: 2, max: 3000, whole: true },
      { type: "number", id: "wall", label: "Wall between cells", value: 2, min: 0.2, max: 20, step: 0.1, unit: "mm" },
      { type: "slider", id: "even", label: "Even them out", value: 8, min: 0, max: 60 },
      { type: "slider", id: "round", label: "Round corners", value: 60, min: 0, max: 100, step: 5, unit: "%" },
      { type: "number", id: "pattern", label: "Pattern", value: 1 + Math.floor(Math.random() * 999), min: 1, max: 999, whole: true, hint: "Each number puts the cells in other places" },
      { type: "check", id: "outline", label: "Cut the outside edge too", value: true },
    ],
  }, (v) => {
    const d = holes(v, 0, 0);
    if (!d) return { problem: "The walls leave no room for the cells." };
    const edge = `M0 0H${n(v.width)}V${n(v.height)}H0Z`;
    return { width: v.width, height: v.height, shapes: [{ d: edge, look: v.outline ? "line" : "faint" }, { d }], note: `${d.split("\n").length - 1} cells` };
  });
  if (!v) return; // canceled

  const at = fits && !made ? [x, y] : [10, 10], box = { x: at[0], y: at[1], width: v.width, height: v.height };
  // one shape, so it can be edited
  const d = holes(v, ...at) + (v.outline ? `M${n(at[0])} ${n(at[1])}H${n(at[0] + v.width)}V${n(at[1] + v.height)}H${n(at[0])}Z` : "");
  if (made) return pilight.design.redraw(made.id, { d, box, values: v });
  const layer = (await pilight.design.addLayer({ name: "Voronoi", type: "cut" })).id;
  await pilight.design.add({ type: "path", d, layer, name: "Voronoi", edit: { command: "make", values: v, box } });
});
