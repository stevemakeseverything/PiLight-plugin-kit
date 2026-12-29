// A plugin with a drawing tool: `draw` shows the arrow while the mouse is dragged, `done` puts it in the design.
const n = (v) => +v.toFixed(3);

function arrow({ from, to, shift = false }, { shaft, head, both }) {
  let dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
  if (shift && length) {
    const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    dx = Math.cos(a) * length; dy = Math.sin(a) * length;
  }
  if (length < 1) return null;
  const ux = dx / length, uy = dy / length;
  const h = Math.min(head, length / (both ? 2 : 1)), w = Math.max(h, shaft) / 2, s = Math.min(shaft / 2, w);
  // the outline in the arrow's own direction: along, across
  const end = length - h, right = [[both ? h : 0, s], [end, s], [end, w]];
  if (both) right.unshift([0, 0], [h, w]);
  const all = [...right, [length, 0], ...right.filter(([a, c]) => c).reverse().map(([a, c]) => [a, -c])];
  return { length, d: "M" + all.map(([a, c]) => `${n(from.x + ux * a - uy * c)} ${n(from.y + uy * a + ux * c)}`).join("L") + "Z" };
}

pilight.tools.on("arrow", {
  async draw(at) {
    const a = arrow(at, await pilight.panels.values("look"));
    return a && { shapes: [{ d: a.d }], note: `${a.length.toFixed(1)} mm` };
  },
  async done(at) {
    const a = arrow(at, await pilight.panels.values("look"));
    if (a) await pilight.design.add({ type: "path", name: "Arrow", d: a.d });
  },
});
pilight.panels.on("look", { draw: (values) => {
  const a = arrow({ from: { x: 0, y: 0 }, to: { x: values.head * 3, y: 0 } }, values), h = Math.max(values.head, values.shaft);
  return a && { width: values.head * 3, height: h, shapes: [{ d: a.d.replace(/([ML])(\S+) (\S+?)(?=[LZ])/g, (_, c, x, y) => `${c}${x} ${n(+y + h / 2)}`) }], note: "Drag with the arrow tool on the left." };
} });
