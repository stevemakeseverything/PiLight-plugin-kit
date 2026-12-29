// Event Watcher: every event, in this plugin's log.
/** @type {(keyof PiLight.EventData)[]} */
const ALL = ["tab.opened", "tab.activated", "tab.closed", "project.opened", "project.saved", "design.changed", "selection.changed", "page.changed",
  "layer.added", "layer.changed", "layer.removed", "laser.added", "laser.changed", "laser.removed", "laser.connected", "laser.disconnected",
  "job.prepared", "job.started", "job.paused", "job.resumed", "job.finished", "job.stopped", "units.changed"];
for (const name of ALL) pilight.events.on(name, (data) => console.log(name, data));
pilight.events.on("laser.added", (laser) => pilight.ui.message(`${laser.name} was added.`));
