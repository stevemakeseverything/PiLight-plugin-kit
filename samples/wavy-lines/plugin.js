// A plugin with a layer setting: it gets the layer's shapes just before a job is made, and gives back wavy ones.
// Every d has only M, L and Z in it: lines and curves both come as short straight pieces, in mm.
const n = (v) => +v.toFixed(3);

function wavy(points, closed, v) {
  if (closed) points = [...points, points[0]];
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const all = far[far.length - 1];
  if (!(all > 0)) return "";
  // a whole number of waves, so a closed shape meets itself
  const waves = Math.max(1, Math.round(all / v.length)), steps = Math.min(20000, waves * 16), out = [];
  for (let s = 0, i = 1; s <= steps; s++) {
    const at = (all * s) / steps;
    while (i < points.length - 1 && far[i] < at) i++;
    const [ax, ay] = points[i - 1], [bx, by] = points[i], len = far[i] - far[i - 1] || 1, k = (at - far[i - 1]) / len;
    const side = (Math.sin((2 * Math.PI * waves * s) / steps) * v.height) / 2;
    out.push(`${n(ax + (bx - ax) * k - ((by - ay) / len) * side)} ${n(ay + (by - ay) * k + ((bx - ax) / len) * side)}`);
  }
  return "M" + out.join("L") + (closed ? "Z" : "");
}

pilight.layers.on(({ values, shapes }) =>
  shapes.map(({ id, d }) => ({
    id,
    d: (d.match(/M[^M]+/g) ?? []).map((part) => wavy(part.replace("Z", "").slice(1).split("L").map((p) => p.split(" ").map(Number)), part.includes("Z"), values)).join(""),
  })));
