// Network Camera: the picture of a camera on the network, in a panel. PiLight only asks draw for one while the panel is in view.
let allowed = false;
/** @param {any} v @param {number} size */
const photo = (v, size) => pilight.network.picture(v.address, { size, timeout: 5, auth: v.secret ? { password: "secret", user: v.user } : undefined });

pilight.panels.on("camera", {
  async draw(v) {
    if (!v.address) return { note: "Many ESP32 cameras have their picture at an address like http://192.168.1.60/capture." };
    if (!allowed && !v.live) return { note: "Press Show Picture." };
    try {
      const image = await photo(v, 800);
      return { image, note: `${image.fullWidth} × ${image.fullHeight}` };
    } finally {
      // the next one, once this is shown; also after one that failed, in case the camera comes back
      if (v.live) await pilight.panels.redraw("camera");
    }
  },
  // the button is also how the user allows the camera
  async press(button, v) {
    if (!v.address) throw new Error("Fill in the camera's address first.");
    await photo(v, 16);
    allowed = true;
    await pilight.panels.redraw("camera");
  },
});
