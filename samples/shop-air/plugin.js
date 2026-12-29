// Shop Air: talks to a device on the network. Turn On and Turn Off in its panel are also how the user allows the plug;
// after that it can be switched when a job starts or ends.
/** @param {string} address */
async function send(address) {
  const r = await pilight.network.request(address, { timeout: 5 });
  if (r.status >= 400) throw new Error(`The plug answered ${r.status}.`);
}

pilight.panels.on("air", {
  draw: (v) => (v.on && v.off ? {} : { note: "Many plugs have addresses like http://192.168.1.50/relay/0?turn=on. See the plug's manual." }),
  press: (button) => turn(button === "turnOn" ? "on" : "off"),
});

/** @param {"on" | "off"} way */
async function turn(way) {
  const address = (await pilight.panels.values("air"))[way];
  if (!address) throw new Error("Fill in the address in the Shop Air panel first.");
  await send(String(address));
  await pilight.ui.message(way === "on" ? "Turned on." : "Turned off.");
}
// the buttons in the Job panel
pilight.commands.on("airOn", () => turn("on"));
pilight.commands.on("airOff", () => turn("off"));

/** @param {"on" | "off"} way */
async function withJob(way) {
  const v = await pilight.panels.values("air");
  if (v.auto && v[way]) await send(v[way]).catch((e) => pilight.ui.message(`Couldn't switch the plug: ${e.message}`, "error"));
}
pilight.events.on("job.started", () => withJob("on"));
pilight.events.on("job.finished", () => withJob("off"));
pilight.events.on("job.stopped", () => withJob("off"));
