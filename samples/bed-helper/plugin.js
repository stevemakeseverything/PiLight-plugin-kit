// A plugin with steps: its part at a set moment, while PiLight waits.

// After a photo: stretch it so its darkest parts are black and its brightest white. `pixels` is red, green, blue and
// see-through (0 to 255) for each pixel; giving back an array of the same size changes what's shown under the design.
pilight.steps.on("photo.after", ({ pixels }) => {
  const count = new Uint32Array(256);
  let all = 0;
  for (let i = 0; i < pixels.length; i += 64) if (pixels[i + 3]) { count[pixels[i + 1]]++; all++; }
  if (!all) return;
  const level = (part) => { let n = 0; for (let v = 0; v < 256; v++) if ((n += count[v]) >= all * part) return v; return 255; };
  const dark = level(0.01), bright = level(0.99);
  if (bright - dark < 10 || (dark < 15 && bright > 235)) return; // all one color, or fine already
  const to = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) to[v] = Math.round(((v - dark) / (bright - dark)) * 255);
  for (let i = 0; i < pixels.length; i += 4) { pixels[i] = to[pixels[i]]; pixels[i + 1] = to[pixels[i + 1]]; pixels[i + 2] = to[pixels[i + 2]]; }
  return pixels;
});

// A button beside Measure: PiLight shows the height it gives back and asks before using it.
pilight.steps.on("focus.measure", async () => {
  const height = (v) => Math.max(0, v.empty - v.material);
  const v = await pilight.ui.form({
    title: "Measure with a depth gauge", ok: "Next", text: "Measure down to the empty bed, then down to the top of the material, from the same place.",
    fields: [
      { type: "number", id: "empty", label: "Down to the bed", value: 50, min: 0, max: 300, step: 0.1, unit: "mm" },
      { type: "number", id: "material", label: "Down to the material", value: 47, min: 0, max: 300, step: 0.1, unit: "mm" },
    ],
  }, (v) => (v.material > v.empty ? { problem: "The material can't be lower than the bed." } : { note: `The material is ${height(v).toFixed(1)} mm high.` }));
  return v && height(v);
});
