// Focus Box: takes over Focus for the laser it's set up for, with a controller on the network that moves the head.
pilight.panels.on("box", {
  draw: (v) => (v.address ? { note: "Press Focus in the Job pane." } : { note: "For example http://192.168.1.60/focus?height={height}. Keep a hand on the power switch the first time." }),
  async press(button) {
    const laser = await pilight.laser.current();
    if (!laser) throw new Error("Add your laser first.");
    if (button === "only") {
      await pilight.laser.useWith([laser.id]);
      await pilight.ui.message(`Only for ${laser.name} now.`);
    }
  },
});

// PiLight's own focusing doesn't run, also when this fails. An error here is shown to the user.
pilight.steps.on("focus.instead", async () => {
  const { address, height } = await pilight.panels.values("box");
  if (!address) throw new Error("Fill in the address in the Focus Box panel first.");
  const r = await pilight.network.request(String(address).replace("{height}", String(height)), { timeout: 30 });
  if (r.status >= 400) throw new Error(`The controller answered ${r.status}.`);
  return Number(height);
});
