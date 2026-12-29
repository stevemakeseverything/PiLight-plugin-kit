/// <reference path="../../types/pilight.d.ts" />
// @ts-check

pilight.commands.on("make", async (made) => {
  const values = await pilight.ui.form({
    title: "Row of Holes",
    ok: made ? "Change" : "Make",
    values: made?.values, // editing: what it was made with
    fields: [
      { type: "number", id: "count", label: "Holes", value: 5, min: 1, max: 100, whole: true },
      { type: "number", id: "size", label: "Diameter", value: 4, min: 0.5, max: 100, step: 0.5, unit: "mm" },
      { type: "number", id: "apart", label: "Center to center", value: 10, min: 1, max: 200, unit: "mm" },
    ],
  }, (v) => {
    if (v.apart <= v.size) return { problem: "The holes would touch. Put them farther apart." };
    const length = (v.count - 1) * v.apart + v.size;
    return { width: length, height: v.size, shapes: holes(v).map((d) => ({ d })), note: `${length.toFixed(1)} mm long` };
  });
  if (!values) return; // canceled

  const d = holes(values).join(""); // the whole row is one shape
  if (made) return pilight.design.redraw(made.id, { d, values });

  const layer = await pilight.design.addLayer({ name: "Holes", type: "cut" });
  const { width, height } = await pilight.design.info();
  await pilight.design.add({
    type: "path", d, layer: layer.id, name: "Row of Holes",
    x: width / 2, y: height / 2, anchor: "center", // in the middle of the work area
    edit: { command: "make", values }, // the pencil beside it runs "make" again, with these values
  });
});

/** One circle for each hole, as SVG path data in mm */
function holes({ count, size, apart }) {
  const r = size / 2;
  return Array.from({ length: count }, (_, i) => `M${i * apart} ${r}a${r} ${r} 0 1 0 ${size} 0a${r} ${r} 0 1 0 ${-size} 0Z`);
}
