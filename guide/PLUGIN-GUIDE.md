# Writing a PiLight plugin

**Draft for API 1.** Names and rules can still change until version 1 is final. Plugins run in PiLight 1.1.0 and newer.

A plugin adds a feature to PiLight without changing PiLight itself: a button that draws something, a panel, a drawing tool, a setting on
layers, or a part in taking photos and measuring height. You write it in JavaScript or TypeScript. Heavy calculations can be in Rust.

Contents: [Your first plugin](#your-first-plugin) · [plugin.json](#pluginjson) · [What a plugin can and can't do](#what-a-plugin-can-and-cant-do) ·
[Working with the design](#working-with-the-design) · [Windows](#windows) · [Panels](#panels) · [Drawing tools](#drawing-tools) ·
[Layer settings](#layer-settings) · [Photo and height steps](#photo-and-height-steps) · [For certain lasers](#for-certain-lasers) · [Lasers and events](#lasers-and-events) · [Rust](#rust) ·
[Limits](#limits) · [Testing](#testing) · [Handing it in](#handing-it-in)

## Your first plugin

It adds a row of round holes, with a window that asks how many. You need a text editor and PiLight.

**1.** Make a folder with a file named `plugin.json`. It says what the plugin is, what it may do and where its button goes:

```json
{
  "id": "com.example.holes",
  "name": "Row of Holes",
  "version": "1.0.0",
  "api": 1,
  "publisher": "Your Name",
  "description": "Adds a row of evenly spaced round holes.",
  "main": "plugin.js",
  "permissions": ["design.read", "design.write"],
  "contributes": {
    "commands": [{ "id": "make", "title": "Row of Holes…" }],
    "menus": [{ "menu": "tools", "command": "make" }]
  }
}
```

**2.** Put `pilight.d.ts` (from `types/`) in the same folder. It lets your editor suggest names and point out mistakes. Then make `plugin.js`:

```js
/// <reference path="./pilight.d.ts" />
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
```

**3.** Pack the two files as a zip whose name ends in `.piplugin`. On a Mac or Linux, in that folder:

```bash
zip -X holes.piplugin plugin.json plugin.js
```

On Windows, select both files, compress them into a ZIP file, and change the ending from `.zip` to `.piplugin`. The files must be at the top of the zip,
not inside a folder.

**4.** In PiLight, choose **Tools ▸ Plugins…** and turn on **Developer Mode**.
It shows this computer's ID. PiLight loads a plugin file only on the computers it lists, so add yours to `plugin.json`, after `"api"`:

```json
"computers": ["7K3F-9QXA-2MWD"],
```

Make `holes.piplugin` again, choose **Load from File…** (or drop the file on PiLight's window) and press **Install**. PiLight warns that nobody has checked it, which is right for a plugin you're writing.
PiLight 1.2.0 is different: it has no Developer Mode, loads any plugin file, and refuses a `plugin.json` with `computers` in it.

**5.** Choose **Tools ▸ Row of Holes…**. The picture in the window changes as you type. **Make** puts the holes in the design, and one Undo takes it back.
Select the row and press the pencil beside it: the window opens again with the values you used, and **Change** draws the row again in its place.

After a change, pack it again and load the file again: it replaces the one that's there. If something goes wrong, **Show details** in the Plugins window has
the plugin's messages and errors.

The [samples](../samples) show each of the other parts: Simple Jigsaw (a window), Sheet Planner (a panel), Arrow Tool (a drawing tool), Shop Air (a device on the network), Network Camera (a camera's picture in a panel), Focus Box (focusing instead of PiLight, for one laser), Wavy Lines (a layer
setting), Bed Helper (photo and height), Simple Voronoi (Rust) and Event Watcher (events).

## plugin.json

| Setting | What it is |
|---|---|
| `id` | A name nobody else has, as a reverse web address in lowercase: `com.example.holes`. It never changes. Ids that start with `com.pilight.` are for PiLight's own plugins. |
| `name` | Up to 40 characters. It can't start with "PiLight". |
| `version` | Three numbers: `1.0.0`. |
| `api` | `1`. |
| `publisher`, `description` | Shown before installing: up to 60 and 300 characters. |
| `main` | The JavaScript file. |
| `wasm` | The compiled code, if there is any ([Rust](#rust)). |
| `platforms` | What it's for, if not for everything PiLight runs on: a list of `"mac"`, `"windows"` and `"linux"` (a Raspberry Pi too). The Plugins window shows it; anywhere else the plugin can't be installed. Newer than PiLight 1.2.0. |
| `computers` | The IDs of the computers its file loads on while you write and test it, up to 100; see [Testing](#testing). Newer than PiLight 1.2.0. |
| `permissions` | What it may do; see below. Ask only for what you use: the user sees the list before installing. |
| `lasers` | The lasers it's for, if not all of them; see [For certain lasers](#for-certain-lasers). |
| `contributes` | What it adds to PiLight; see below. |
| `activate` | Events that start the plugin, such as `["event:job.finished"]`. Its buttons, panels, tools, layer settings and steps start it anyway. |

PiLight refuses a plugin with a setting it doesn't know, so a spelling mistake shows at once.

**Permissions**

| Permission | Lets the plugin |
|---|---|
| `design.read` | See the shapes, the layers and the project's name |
| `design.write` | Add, change and remove things in the design |
| `job.shapes` | Change what a layer cuts or engraves, on layers where the user turns it on |
| `camera` | Take part when a photo of the bed is taken, and see that photo |
| `focus` | Take part when the material or the focus is measured, or do it instead of PiLight, and suggest a height |
| `laser.read` | See which lasers there are, and when jobs start and end |
| `network.local` | Talk to devices on the user's network, after they allow each one |
| `maps` | Look up places and get maps and heights of them, which PiLight downloads from public map services. Newer than PiLight 1.3.0 |

**What it adds** (`contributes`)

| Part | Each one has | At most |
|---|---|---|
| `commands` | `id`, `title`, and if you like `icon` and `"needs": "selection"` (it only runs with something selected) | |
| `menus` | `menu` and `command`. Menus: `file`, `edit`, `arrange`, `tools`, `view`, `help`, and `workspace` (right-click on the design). Newer than 1.2.0: `when` shows a `workspace` item only with some things selected, a list of `"nothing"`, `"shapes"`, `"pictures"` and `"nodes"` (the menu while editing a shape's nodes). Without it, it's there for all but `"nodes"` | 20 |
| `toolbar` | `bar` and `command`. Bars: `file`, `edit`, `view`, `arrange`, `shape`, `modes`, `settings`, `plugins` (a bar for plugins only), and in PiLight newer than 1.2.0 two pullouts on the left, `apps` and `nodes`. Newer than 1.2.0 too: `"position": "start"` puts it before PiLight's own buttons instead of after them (on `nodes`: in the top row, beside the node tools) | 10 |
| `panelButtons` | `panel` and `command`, and if you like `whileRunning`. PiLight's panels: `layers`, `laser`, `console`, `move`, `job`, `history`, `printcut`, `rotary` | 2 in each panel |
| `panels` | `id`, `title`, `fields` | 4 |
| `tools` | `id`, `title`, `icon`, and if you like `hint` | 4 |
| `layer` | `title`, `types`, `fields` (one per plugin) | 1 |
| `steps` | `at`, and if you like `title` | one per moment |
| `boxes` | `id`, `title`, `fields`, and if you like `hint`: types of box in the Box Maker. Newer than 1.2.0 | 20 |
| `files` | `extensions` (such as `["stl"]`) and `command`: files of these kinds, dropped on the design or picked in Import, run the command with `{ file }`. Not for kinds PiLight opens itself. PiLight 1.6.0 or newer | |

Commands, panels, tools, the layer settings, steps and boxes can each have `lasers` too.

An **icon** is an SVG file in the package, up to 20 KB, with a `viewBox` and only plain shapes (`g`, `path`, `circle`, `ellipse`, `rect`, `line`, `polyline`,
`polygon`). Use `currentColor` so it fits light and dark themes.

## Other languages

PiLight comes in twelve languages (Danish will be the thirteenth, after 1.3.0), and your plugin can too. Put a file for each in a `locales` folder in the package, named after the language:
`cs`, `da`, `de`, `es`, `fi`, `fr`, `he`, `it`, `ru`, `sv`, `uk` or `zh-CN`, such as `locales/de.json`. It has your English texts and what they are in that language:

```json
{
  "Row of Holes…": "Lochreihe…",
  "{count} holes": "{count} Löcher"
}
```

- PiLight uses it for what's in `plugin.json`: titles, labels, hints, notes and the description.
- In your code, `pilight.t` gives a text in the user's language, with the values you give in its `{…}`. A text that isn't in the file stays as it is.
- `pilight.language` is the language itself, such as `"de"`.
- The rest of PiLight uses the same words again and again: look at how it says *layer* or *cut* in that language, and use those.

```js
/// <reference path="./pilight.d.ts" />
const { t } = pilight;
pilight.commands.on("count", async () => {
  const { length } = await pilight.design.list({ selected: true });
  await pilight.ui.message(t("{count} holes", { count: length }));
});
```

Newer than PiLight 1.2.0, which has no `pilight.t` and shows the English of `plugin.json`.

## What a plugin can and can't do

A plugin runs in a sandbox and reaches PiLight only through `pilight`. It **can't** connect to, move, frame, start or stop a laser, set a layer's speed or
power, see or write machine code, read or write files, reach the internet (PiLight gets [maps](#maps) for it), or draw its own web page in PiLight. If your idea needs one of these, tell us: some may
come later with rules of their own.

- It's plain JavaScript (ES2023), in one file. There's no `import`, `setTimeout`, `fetch`, `document`, `crypto` or Node.js. `Date` and `Math.random` work.
- To use TypeScript, or code in several files, turn it into one plain script first:

  ```bash
  npx esbuild src/plugin.ts --bundle --format=iife --target=es2022 --outfile=plugin.js
  ```
- Everything it asks PiLight for takes a moment, so use `await`. If PiLight says no, you get an error that says why.
- An error you don't catch in a button, a tool or a step is shown to the user with the plugin's name, so write it for them:
  `throw new Error("Select a shape first.")`.
- A plugin starts when it's first needed and may be stopped at any time. What it keeps in variables is lost then. The fields of panels and layer
  settings are remembered, and so are a window's fields you list in `remember`; nothing else is.

## Working with the design

Lengths are always **mm**, whatever the user sees. **0, 0 is the top left** of the work area; x goes right and y goes down.

```js
const { units, layers } = await pilight.design.info();
const picked = await pilight.design.list({ selected: true });
for (const thing of picked) console.log(thing.name, thing.box.width, units, layers.length);

const [first] = picked;
if (first) {
  const { path } = await pilight.design.get(first.id); // its outline; a picture has none
  if (path) await pilight.design.add({ type: "path", d: path, layer: first.layer, name: "Copy", x: first.box.x + 10, y: first.box.y });
}
```

| Function | What it does |
|---|---|
| `design.info()` | The page in front: work area, units, layers, what's selected |
| `design.list({ selected, layer })` | Its objects, with a box round each |
| `design.get(id)` | One object with its outline, as SVG path data. Curves come as short straight pieces; `design.get(id, { curves: true })` gives them as they are. |
| `design.add(object or list, { group })` | Adds `path`, `rect`, `ellipse`, `polygon`, `star` or `text` objects |
| `design.redraw(id, { d, values, box, name, parts })` | Draws a shape the plugin made again, in its place (see [Letting the user edit it](#letting-the-user-edit-it)) |
| `design.reshape([{ id, d }, …])` | Gives any shapes new outlines, where they are. A text or a shape with settings becomes a plain shape for good. With `shape` instead of `d`, it becomes one of the shape tool's shapes: `{ id, shape: { type: "ellipse", x, y, width, height } }`. `apart` is a list of such shapes that become new objects, in a group with it. |
| `design.picture(id, { size })` | A picture's pixels, with its longer side at most `size` (up to 2048; 1024 if you leave it out). `original: true`: as it was before your plugin changed it (see [below](#pictures-they-can-change-again)). After PiLight 1.3.0: `cropped: true` makes what the user cropped away see-through, and `corners` tells where its top left, top right, bottom right and bottom left are in the design, turned and mirrored as it is, so you can put shapes exactly on it. |
| `design.subject(id, { size })` | What a photo shows, found by the computer itself: `{ width, height, opacity }`, a byte for each pixel of a copy like `design.picture`'s, 0 for the background and 255 for the subject, all 0 if nothing stands out. `null` where the computer can't: it works on a Mac with macOS 14 or later, and on Windows and Linux after PiLight 1.4.1 if the user lets PiLight download what it needs, so have another way too. Newer than 1.2.0: check that `pilight.design.subject` is there. The picture stays on the computer. |
| `design.setPicture(id, { width, height, opacity })` | Cuts a picture out: a byte for each pixel of your copy, 0 where it goes and 255 where it stays. The picture itself stays as fine as it was. With `pixels` instead, those are the picture. `edit` lets the user change it again. |
| `design.setCrystal({ shape, width, depth, height, index, dots, name, edit })` | Adds a piece of crystal with dots inside it, for Inner Engraving, or changes the one with this `id`. `dots` is a `Uint16Array` with three numbers for each dot: from the left, the front and the bottom, 0 to 65535 across the crystal. It gets a page of its own if there's anything else to engrave. PiLight 1.6.0 or newer. |
| `design.addPicture({ width, height, pixels }, place)` | Adds a picture: four bytes for each pixel, up to 2048 a side. `place` has `x`, `y`, `anchor`, `width` and `height` in mm, `layer` (one for pictures) and `name`. Newer than 1.3.0: check that `pilight.design.addPicture` is there. |
| `design.update(ids, changes)` | Moves (`x`, `y`, or `dx`, `dy`), resizes, turns (`rotate`), renames, or changes the layer. Several objects change as one. |
| `design.remove(ids)` · `design.select(ids)` · `design.group(ids)` | Remove, select, group |
| `design.combine(ids, how)` | `"union"`, `"subtract"`, `"intersect"` or `"exclude"` |
| `design.offset(ids, { distance, corners, keep })` | Outlines at a distance; inward below 0 |
| `design.addLayer({ name, type, color })` | A `"cut"`, `"line"`, `"engrave"` or (after PiLight 1.3.0) `"image"` layer, with PiLight's usual speed and power. `color` (`#rrggbb`, after PiLight 1.3.0) is a wish: PiLight picks another if a layer has it already or it's too light to see. |

- Add many objects in one `add`, not in a loop: it's faster.
- All that one press of a button changes is one Undo step, however many calls it took. In PiLight 1.2.0 each call is a step of its own.
- Things on a hidden or locked layer can't be changed.
- The design can't change while your window is open, in `draw`, in a step, or while PiLight gets a job ready.
- If the user brings another project to the front meanwhile, changes are refused, so nothing lands in the wrong one.
- `ui.message(text)` shows a short message with the plugin's name.
- `ui.form`, `ui.read` and `ui.saveFile`: windows, and the files the user picks in them. See "Windows".

## Letting the user edit it

You decide whether what your plugin makes can be edited later. Without anything special it's plain shapes, like any others. To make it editable:

1. Draw all of it as **one `path`**: one object, as a text is. Its `d` can hold as many outlines as you need. It's on one layer.
2. Give the path an `edit`: `{ command, values }`. `command` is one of your commands, and `values` is whatever you need to draw it again, up to 200,000
   characters as JSON. They're saved in the project.
3. In that command, look at what it's given. It's empty when the user presses your button, and `made` when they edit something:

```js
pilight.commands.on("make", async (made) => {
  const values = await pilight.ui.form({ title: "Square", values: made?.values, fields: [{ type: "number", id: "size", label: "Size", value: 20, min: 1, max: 500, unit: "mm" }] });
  if (!values) return;
  const d = `M0 0h${values.size}v${values.size}h${-values.size}Z`;
  if (made) await pilight.design.redraw(made.id, { d, values });
  else await pilight.design.add({ type: "path", d, name: "Square", edit: { command: "make", values } });
});
```

PiLight then shows a pencil beside the shape when it's selected, and **Edit in** (your plugin's name) in its right-click menu. Neither is there while your
plugin is off or not installed; the shape stays and is cut as usual.

- `made` has `id`, `name`, `layer`, `values`, and `width` and `height`: how big it is now, in mm, as if it weren't turned. The user may have resized it, so use
  those two if your values say how big it is. If you don't, it goes back to the size your values give.
- `redraw` keeps its middle where it is, turned and mirrored as the user left it, on the same layer and in the same group. It's one Undo step.
- If the outline doesn't fill the area it's meant for, say so with `box` (`{ x, y, width, height }`, in the same mm as `d`), in `edit` and in `redraw`. Jigsaw
  Maker does, because its lines may not reach the edges.
- `values` in a form starts the fields with those that fit. A project can come from anyone, so check values you use in any other way.
- If it can't be one path (parts on several layers, texts), add them all, and give one of them the `edit`. Then call `redraw` on that one with `parts`: the ids
  of all the others. The pencil shows on each of them, and `made.parts` has those that are still there: remove them once the new ones are in the design.
  Newer than 1.3.0.
- What doesn't fit the work area can go on more pages: add it all, call `redraw` with `parts`, then `design.toPages([ids, ids])` with a list for each new
  page. The pencil works there too, and `made.parts` and `design.remove` include the parts on those pages. Newer than 1.3.0.
- A copy is edited on its own. Editing its points, breaking it apart, combining it or converting it to a path makes it a plain shape for good.

### Pictures they can change again

Give `setPicture` an `edit` too, with your command and your values. PiLight then keeps the picture as it was before, in the project as well, and shows a button
with your command's icon beside the picture. Your command is given `made` with the `id` and the `values`, as above.

- Read the picture with `original: true`. If your plugin changed it before, you get the picture as it was then, and your `values` with it. That also works when
  the user presses your button again instead of the one beside the picture.
- Your `opacity` always cuts the original, so what was cut away can come back, and nothing gets worse from changing it often.
- `setPicture` without `edit`, from any plugin, makes it a plain picture for good.

## Windows

`ui.form(form, preview)` opens a window that PiLight draws, and gives the values, or `null` if the user canceled. The first plugin above uses it. It opens
only from a button, a tool or a step, one at a time, and never while the laser is working.

| Field | Its own settings | Value |
|---|---|---|
| `number`, `slider` | `min`, `max`, `step`, `whole`, `unit` (`mm`, `%`, `°`, `×`, `s`). A slider needs `min` and `max`. | number |
| `check` | | true or false |
| `choice` | `options`: texts, or `{ value, label }` | text |
| `text` | `most`: how many characters | text |
| `color` | | `#rrggbb` |
| `colors` | `options`: `{ value, label, color }` each, to click on and off, such as the colors found in a picture | a list of the ones that are off, by `value` |
| `brush` | `options`: kinds of stroke, as for `choice`. `size`: its width to start with, 2 to 400 | a list of strokes: `{ kind, size, points: [x, y, x, y, …] }` |
| `view` | `min`, `max`: how close and how far it zooms | `{ x, y, size }`: which part shows |
| `file` | `extensions`: such as `["stl"]`. The user picks a file or drops one on the window. PiLight 1.6.0 or newer | `{ name, size, key }`, or `null` |
| `place` | `min`, `max`: its longest side, in mm. `reach`: how far it can go. For something in the preview's `scene`. PiLight 1.6.0 or newer | `{ x, y, z, a, b, c, size }` |
| `note` | `text`: words between the fields | |

Each field also has `id`, `label`, and if you like `value` (what it starts with) and `hint`. The form's `values` go before those, by `id`, where they fit. `remember: ["size"]` in the form lists fields that start with what the user chose the last time, on this computer; `values` still goes before that. It needs a PiLight newer than 1.3.0, and older ones refuse a form that has it. A field with the unit `mm` shows inches to someone who works in
inches, and still gives you mm.

`when: { field: "kind", is: ["round", "oval"] }` shows a field only while a choice or check box beside it has one of those values (`true` or `false` for a check box). It
keeps its value while it's away.

`tabs: [{ label: "Size", fields: ["width", "height"] }, { label: "Look", fields: ["color"] }]` in the form puts a long list of fields behind tabs, at most 6. A field
is in one tab. Those in none of them, and notes, stay above the tabs. A tab can't be picked while none of its fields show. It needs PiLight 1.6.0 or newer.

A `view` field lets the user drag the preview's picture about and zoom it, as with a map. `x` and `y` say how far its middle has moved, in widths and heights of
the picture you began with, and `size` how much wider it is: 0.5 is twice as close. PiLight moves the old picture until your preview has drawn the new one. A
window has one `view` or one `brush`, and `remember` can't have either, nor a `colors` field.

All of these need a PiLight newer than 1.3.0, and so does `colors`.

`preview(values)` runs at each change. Give back any of:

- `shapes` with `width` and `height`: a picture. Each shape has `d` (SVG path data in mm, from 0, 0) and a `look`: `line`, `accent`, `faint` or `fill`.
  PiLight picks the colors.
- `image: { width, height, pixels }`: a picture made of pixels, up to 2048 a side, with four bytes for each (red, green, blue, opacity). See-through parts show
  a checkerboard. With a `brush` field, the user paints on it, and the strokes are in its pixels. The first, third, … kinds of stroke are drawn in the theme's color, the others in red. Any `shapes` go over it, in its pixels too.
- `texts`: words on the picture, each with `text`, `x`, `y` (the line they stand on), `size`, and if you like `align` and `bold`. Newer than 1.3.0.
- `rows`: a small table under it, such as `[["Pieces", 12]]`. In a window: newer than 1.3.0.
- `options`: new options for some of the window's choices and `colors`, by `id`, such as what was found for a text the user typed: `{ which: [{ value, label }, …] }`. Newer than 1.3.0.
- `scene`: a 3D view instead of a picture, for windows. See below. PiLight 1.6.0 or newer.
- `values`: what some fields are to have from now on, by `id`, such as a size that fits the file just picked. PiLight 1.6.0 or newer.
- `note`: a line of text.
- `problem`: why the values can't be used. It switches the OK button off.

A preview and a button may take 2 minutes without a pause (2 and 10 seconds in PiLight 1.4.1 and older), but nobody likes to wait: aim for under a second. For longer work, do a part, wait for any answer from PiLight (`await pilight.design.info()`), and
go on: the time starts again. The window can already be open meanwhile, and says "Working…" until its first preview is there.

### Files and 3D

PiLight 1.6.0 or newer. A `file` field gives the file's name and size, never where it is. `ui.read(file, from, length)` reads up to 8 MB of it in one go, so a big
one is best read in parts. `ui.saveFile(name, part)` saves one where the user says: `part(0)`, `part(1)` and so on give what goes in it, until one gives nothing.
Call it once the window is closed. Neither takes a permission, since the user picks each file.

```js
pilight.commands.on("show", async () => {
  let points = new Float32Array();
  const v = await pilight.ui.form({ title: "Points", ok: "Save…", fields: [
    { type: "file", id: "file", label: "Points", extensions: ["xyz"] },
    { type: "place", id: "place", label: "Place", max: 100, when: { field: "file", is: ["there"] } },
  ] }, async ({ file, place }) => {
    const solids = [{ kind: "box", size: [50, 50, 80] }];
    if (!file) return { scene: { solids }, problem: "Choose a file." };
    const numbers = String.fromCharCode(...(await pilight.ui.read(file, 0, 30000))).trim().split(/\s+/).map(Number);
    points = Float32Array.from(numbers.slice(0, numbers.length - (numbers.length % 3)), (n, i) => n + [place.x, place.y, place.z + 40][i % 3]);
    return { scene: { solids, middle: [0, 0, 40], placed: place, points }, rows: [["Points", points.length / 3]] };
  });
  if (v) await pilight.ui.saveFile("points.xyz", (part) => (part ? null : points.join(" ")));
});
```

In a `scene`, x goes right, y to the back and z up, in mm, and a solid's `at` is the middle of its bottom. While the user drags what the `place` field stands for,
PiLight moves the points you gave along, so say in `placed` which place they were made with, and make them again for the new one.

`plates` in a `scene` are pieces of sheet lying flat, such as layers of wood: `{ d, z, thick, lines }`, where `d` is the outline with its holes as path data seen from above (x to the right, y to the front), `z` is how high
its underside is, and `lines` is what's engraved on top. With an `x` instead of `z` and `lines`, a plate stands upright with its left side there, and `d` is its outline seen from the left (x to the front, y down from 0: what's above 0 has a y below 0). With a `y` instead, it faces the front, with its front side there, and `d` is seen from the front (x to the right). `warn: true` draws a plate in red: use it for a piece with something wrong, and say what in `note`. A lying one can be bent: `bends: [{ from: 40, to: 90, angle: 90 }]` rolls up what's between x = 40 and 90 by 90°, and what's right of it goes along; it's put in the middle of the view. They're lit like material, each in another shade than the one under it, and they follow the window's first `place` field. A `place` with `reach: 0` stays where it is: it's only rotated and scaled.

A window can have up to 4 `place` fields. The handles are for the one on the open tab. Give the points of each in turn, and say in `parts` how many are whose:
`parts: [{ field: "model", count: 5000, placed: model }, { field: "words", count: 800, placed: words }]`.

STEP and IGES files hold surfaces, not triangles. `const ply = await pilight.ui.convert(file)` turns one into a PLY file, which you read with `ui.read`
as usual. The reader that does it is 7.6 MB (2.3 MB in your package), so it isn't in PiLight: add `dist/occt-import-js.wasm` from
[occt-import-js](https://github.com/kovacsv/occt-import-js) 0.0.23 to your package, unchanged, with its licenses (LGPL-2.1), and name it in plugin.json:
`"solids": "occt-import-js.wasm"`. PiLight takes only that version.

For a photo, `pilight.ui.image(file, { size })` gives its pixels, and `pilight.ui.subject(file, { size })` which of them are its subject.
`pilight.ui.depth(file)` gives how near each place in it is: `{ width, height, near }`, from 0 (the farthest) to 65,535 (the nearest), or `null` where the computer
can't tell or the user doesn't want the download it needs (about 300 MB, once; PiLight asks).

For words, a `font` field lists the user's fonts, a `text` field with `lines: true` takes more than one line, and `ui.textOutline(text, { font, size })` gives the
outline of the words as path data.

## Panels

A tab on the right, and in the View menu. The fields go in `plugin.json`, the same as a window's, plus buttons:

```json
"panels": [{ "id": "sheet", "title": "Sheet", "fields": [
  { "type": "number", "id": "width", "label": "Sheet width", "value": 300, "min": 10, "max": 5000, "unit": "mm" },
  { "type": "button", "id": "place", "label": "Lay Them Out" }
] }]
```

```js
pilight.panels.on("sheet", {
  draw: (values) => ({ rows: [["Width", values.width + " mm"]], note: "Select a shape." }),
  async press(button, values) {
    if (button === "place") await pilight.design.add({ type: "rect", width: values.width, height: 50, x: 0, y: 0 });
  },
});
pilight.events.on("selection.changed", () => pilight.panels.redraw("sheet"));
```

`draw` gives back what a window's `preview` does, plus `rows` for a small table. It runs when the panel comes into view and at each change. Call
`panels.redraw(id)` when something else changed. `panels.values(id)` gives the values anywhere in the plugin.

**Its buttons.** `press` gets the button's id and the panel's values. Two buttons, one after the other in `fields`, sit side by side. In a PiLight newer than
1.2.0:

- They're gray while the laser is framing or running a job, unless the button in `plugin.json` has `"whileRunning": true`. In 1.2.0 they always work, and it
  doesn't know `whileRunning` here: it refuses to install a plugin that has it on a panel's own button.
- `draw` can give back `off: ["zUp"]`, the ids of the buttons that can't be pressed now, such as Z Up when the axis is at its top. 1.2.0 doesn't know `off`
  either, and shows nothing under the fields: leave it out there (`pilight.version`).

To keep a panel up to date, such as with a position read from a device, ask again at the end of `draw`:

```js
pilight.panels.on("status", {
  async draw(v) {
    try {
      const r = await pilight.network.request(v.address);
      return { rows: [["Z", JSON.parse(r.text).z + " mm"]] };
    } finally {
      await pilight.panels.redraw("status", { after: 1 });
    }
  },
});
```

`after` is in seconds and needs a PiLight newer than 1.2.0, which draws again at once instead (five times a second at most). It stops by itself while the
panel is out of view, and `draw` runs again when it's back. In `finally`, it also goes on after an error.

### Buttons in PiLight's own panels

A command can also have a button at the bottom of one of PiLight's panels, such as Job or Move:

```json
"commands": [{ "id": "airOn", "title": "Air On" }],
"panelButtons": [{ "panel": "job", "command": "airOn", "whileRunning": true }]
```

It shows the command's `title`, and its `icon` if there is one, so keep the title short. While the laser is framing or running a job the button is gray, unless
it has `"whileRunning": true`. Use that only for something that's safe then: no window can open during a job, and a new device can't be allowed. The command's
`lasers` and `needs` count here too. For fields, use a panel of your own.

## Drawing tools

A button in the bar on the left. The user drags on the design. Needs `design.write`.

```js
pilight.tools.on("frame", {
  draw: ({ from, to }) => ({ shapes: [{ d: `M${from.x} ${from.y}H${to.x}V${to.y}H${from.x}Z` }], note: `${Math.abs(to.x - from.x).toFixed(1)} mm` }),
  done: ({ from, to }) => pilight.design.add({ type: "path", d: `M${from.x} ${from.y}H${to.x}V${to.y}H${from.x}Z` }),
});
```

`draw` runs while the mouse moves; keep it quick. `done` runs when the mouse is let go. Esc calls it off. `shift` tells whether Shift is held. For a tool's
settings, add a panel and read it with `panels.values(id)`, as the Arrow Tool sample does.

## Layer settings

A switch in a layer's settings, with fields under it. When it's on, the plugin changes the layer's shapes just before a job is made. The design itself stays
as it is. Needs `job.shapes`.

```json
"layer": { "title": "Double lines", "types": ["cut", "line"], "fields": [
  { "type": "number", "id": "apart", "label": "Apart", "value": 1, "min": 0.1, "max": 20, "step": 0.1, "unit": "mm" }
] }
```

```js
pilight.layers.on(({ values, shapes }) => shapes.flatMap(({ id, d }) => [
  { id, d },
  { id, d: d.replace(/([ML])(\S+)/g, (_, letter, x) => letter + (Number(x) + values.apart)) },
]));
```

- `d` has only `M`, `L` and `Z`, written like `M0 0L10 5Z`. `types` are the kinds of layer it works on: `cut`, `line`, `engrave`; all three if left out.
- Give back every shape that should be cut or engraved, with the `id` of the one it's made from. **A shape you leave out isn't cut.**
- What you give back is used for the preview, framing and the job, so what the preview shows is what gets cut.
- If the plugin fails, is off or isn't installed, PiLight doesn't make the job and says why.

## Types of box

A type of box in the Box Maker's **Type** pulldown, beside PiLight's own. Your plugin works out the parts; PiLight shows the fields, the parts and the
box in 3D, makes up for the kerf, and adds the parts to the design. It takes no permission. Newer than PiLight 1.2.0.

```json
"boxes": [{ "id": "tray", "title": "Glued tray", "fields": [
  { "type": "number", "id": "width", "label": "Length", "value": 120, "min": 20, "max": 1000, "step": 1, "unit": "mm" },
  { "type": "number", "id": "depth", "label": "Width", "value": 80, "min": 20, "max": 1000, "step": 1, "unit": "mm" },
  { "type": "number", "id": "height", "label": "Height", "value": 30, "min": 5, "max": 1000, "step": 1, "unit": "mm" }
] }]
```

```js
/// <reference path="./pilight.d.ts" />
pilight.boxes.on("tray", ({ values: { width, depth, height }, thickness }) => {
  const plate = (w, h) => `M0 0H${w}V${h}H0Z`, long = depth - 2 * thickness, wall = height - thickness;
  if (long < 10) return { problem: "Make it wider." };
  return {
    parts: [
      { name: "Bottom", d: plate(width, depth), place: { at: [0, 0, 0] } },
      { name: "Front", d: plate(width, wall), place: { at: [0, 0, height], right: [1, 0, 0], down: [0, 0, -1] } },
      { name: "Back", d: plate(width, wall), place: { at: [width, depth, height], right: [-1, 0, 0], down: [0, 0, -1] } },
      { name: "Left side", d: plate(long, wall), place: { at: [0, depth - thickness, height], right: [0, -1, 0], down: [0, 0, -1] } },
      { name: "Right side", d: plate(long, wall), place: { at: [width, thickness, height], right: [0, 1, 0], down: [0, 0, -1] } },
    ],
    outside: [width, depth, height],
    inside: [width - 2 * thickness, long, wall],
  };
});
```

- **Draw each part at its real size**, as seen from outside the box. Don't allow for the kerf: PiLight sets it on the layer. Allow only for parts that have to move.
- PiLight has the fields for the sheet's thickness, the kerf and the space between parts, so don't add those.
- `place` is where a part goes in the finished box: `at` is where its drawing's 0, 0 goes, and `right` and `down` are the ways its x and y run. x runs from
  left to right, y from front to back and z up. The thickness goes towards right × down, which is into the box for the walls above.
- `"bends": [{ "from": 40, "to": 71.4, "angle": 90 }]` in `place` shows a bent wall: from one x of its drawing to another, by so many degrees towards the
  thickness (away from it if negative). The stretch is as long as the middle of the sheet once bent. Draw the relief cuts yourself, as open lines.
- `"lid": true` in `place` hides the part when the user turns off **Show the lid**.
- `notes` are shown under the sizes: say there how to put the box together.

## Photo and height steps

PiLight waits for the plugin at these moments. In `plugin.json`: `"steps": [{ "at": "photo.after" }]`.

| `at` | Permission | Give back |
|---|---|---|
| `photo.before` | `camera` | `false` to call the photo off |
| `photo.after` | `camera` | The changed `pixels`, or nothing. It changes what's shown under the design; alignment uses the photo as taken. |
| `focus.before` | `focus` | `false` to call the measuring off |
| `focus.after` | `focus` | Another height in mm, or nothing |
| `focus.measure` | `focus` | A height in mm. It gets its own button beside Measure, named by `title`. |
| `focus.instead` | `focus` | Focuses the laser instead of PiLight; the height in mm, or nothing |

```js
pilight.steps.on("photo.after", ({ pixels }) => {
  for (let i = 0; i < pixels.length; i += 4) for (let c = 0; c < 3; c++) pixels[i + c] = Math.min(255, pixels[i + c] * 1.2);
  return pixels;
});
```

**A wrong height can make the laser's head touch the material**, so PiLight shows a height from a plugin and asks before using it. Never guess one.
With the permission `laser.read`, every step also gets the `laser` it's about, so the plugin can decide for itself:

```js
pilight.steps.on("focus.after", ({ laser, height }) => laser?.type === "diode" ? height + 1.5 : null);
```

`laser.type` is the kind of laser. For one particular laser, compare `laser.id`, which stays the same on that computer.

### Focusing instead of PiLight

With `focus.instead` the plugin does the focusing itself, for example with a controller of your own that moves the head. The Focus button (or Measure) then runs
your plugin, also on a laser PiLight can't focus.

```js
pilight.steps.on("focus.instead", async () => {
  const r = await pilight.network.request("http://192.168.1.60/focus", { timeout: 30 });
  if (r.status >= 400) throw new Error(`The controller answered ${r.status}.`);
});
```

- PiLight's own focusing doesn't run, also when yours fails. Throw an error that says what to do.
- Wait until the head stands still before you finish. PiLight starts no job or frame meanwhile. You have 60 seconds.
- If PiLight or another plugin can focus the same laser too, the user picks under **Focus with**, and PiLight remembers it for that laser.
- `focus.before` still runs first, also those of other plugins. It never runs by itself, only when the user presses the button.
- Say which lasers it's for, or it takes over on all of them.

`samples/focus-box` is a whole one.

## For certain lasers

There are two ways, and you can use both. What isn't for the laser in use isn't shown, and comes back in its place with the right laser.

**In `plugin.json`**, when you know the lasers beforehand. `lasers` can stand at the top, for the whole plugin, or in one command, panel, tool, step or the layer
settings:

```json
"lasers": [{ "type": "diode" }, { "maker": "xTool", "model": "P3" }]
```

Any one of them is enough. Within one, everything given has to fit. Types: `diode`, `co2`, `fiber`, `mopa`, `uv`, `plasma`, `blade`. A `model` needs its `maker`.

**While it runs**, for one particular laser, such as the one the user built your controller into. It needs `laser.read`:

```js
const laser = await pilight.laser.current();
if (laser) await pilight.laser.useWith([laser.id]); // null: for all lasers again
```

PiLight remembers it, and until then the plugin is there for every laser. The user can undo it in the Plugins window. If those lasers are removed, the plugin
is there for all again.

A layer that uses your settings on a laser they aren't for stops the job with a message; PiLight never leaves them out quietly. Events aren't limited: they say
which laser they're about.

## Lasers and events

`laser.current()` and `laser.list()` say which lasers there are: name, maker, model, type, watts, work area, whether each is connected, and what the connected one is doing. Needs `laser.read`.

**What it's doing** is `state`, in the laser's own word: `Idle`, `Run`, `Hold`, `Jog`, `Home`, `Alarm` and so on. It's `Run` while framing too, which has no
job events. It's `null` while the laser isn't connected or hasn't said. Lasers differ in their words, so ask only whether it's `Idle`, and take everything else as moving:

```js
const still = (/** @type {{ state?: string | null } | null} */ laser) => laser?.state === "Idle";
pilight.events.on("laser.state", ({ laser }) => console.log(still(laser) ? "standing still" : "moving, or not known"));
```

`laser.state` comes each time the word changes, also when the laser is disconnected. It's what the laser last told PiLight, so it's always a moment late. Many lasers
also say `Idle` when a job pauses between two moves, so go by the job events as well. Some say nothing about moves started from their own buttons. Look again right before you act, and never use it in place of a real interlock: a switch that stops
your device by itself. Newer than PiLight 1.2.0.

```js
pilight.events.on("job.finished", ({ laser, seconds }) => pilight.ui.message(`${laser?.name ?? "The laser"} took ${Math.round(seconds / 60)} minutes.`));
```

For this one the plugin has to be running when the job ends, so `plugin.json` needs `"activate": ["event:job.finished"]`.

| Events | Permission |
|---|---|
| `tab.opened`, `tab.activated`, `tab.closed`, `project.opened`, `project.saved`, `page.changed` | `design.read` |
| `design.changed`, `selection.changed`, `layer.added`, `layer.changed`, `layer.removed` | `design.read` |
| `laser.added`, `laser.changed`, `laser.removed`, `laser.connected`, `laser.disconnected`, `laser.state` | `laser.read` |
| `job.prepared`, `job.started`, `job.paused`, `job.resumed`, `job.finished`, `job.stopped` | `laser.read` |
| `units.changed` | none |

With the permission `laser.read`, every event also has the `laser` it's about: the one that did something, or else the one the project uses (`null` if there's
none). So one plugin can act on just the diode lasers, or on one particular laser:

```js
pilight.events.on("project.opened", ({ project, laser }) => { if (laser?.type === "diode") console.log(`${project} is for a diode laser`); });
```

Events come after the fact: a plugin can't hold anything up with them. It isn't told about its own changes, and a slow plugin misses some.
`pilight.d.ts` has what comes with each.

## Devices on the network

A plugin can talk to a device on the user's own network over HTTP: a smart plug, an air filter, Home Assistant. It needs `network.local`.

```js
pilight.commands.on("fan", async () => {
  const r = await pilight.network.request("http://192.168.1.50/rpc/Switch.Set", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: 0, on: true }), timeout: 5,
  });
  if (r.status !== 200) throw new Error(`The plug answered ${r.status}.`);
  console.log(JSON.parse(r.text));
});
```

`network.request(address, options)` gives back `status`, `type` (its Content-Type) and `text`.

- **The user allows each device.** PiLight asks the first time, and only when the request comes from one of the plugin's buttons, so give it one, such as
  Test or Turn On. After that it may send from events too, such as `job.started`. A device is an address and port, so a camera on another port of the same device is asked about too. The user can take it back in the
  Plugins window, under **Show details**, so be ready for an error.
- **Only devices on the network:** addresses like `192.168.…`, `10.…` and `172.16.…` to `172.31.…`, or names like `plug.local` or `plug`. Not the
  internet, and not the computer PiLight runs on.
- **Never a laser.** Many start with a single message, so the addresses of the user's lasers are refused, and so are the ports lasers take commands on.
- Let the user type the address in a panel or window field: it's different for everyone. For a password, use a [password field](#passwords).
- It doesn't follow redirects: you get the 301 or 302. `request` only gives back text: for a picture, use `network.picture`. A device with `https` needs a certificate the computer
  trusts, which most don't have: use `http`.

`samples/shop-air` switches an air filter on when a job starts and off when it ends.

### Pictures from a camera

This needs a PiLight newer than 1.2.0. If your plugin should also run in 1.2.0, check `if (pilight.network.picture)` first.

```js
pilight.panels.on("camera", {
  async draw(v) {
    const image = await pilight.network.picture(v.address, { size: 800 });
    return { image, note: `${image.fullWidth} × ${image.fullHeight}` };
  },
});
```

`network.picture(address, { headers, timeout, size })` gives back `width`, `height` and `pixels`, ready to use as `image` in a panel or a window's preview,
and `fullWidth` and `fullHeight`, the size the camera sent.

- The address must give a JPEG or PNG, or an MJPEG stream, from which you get one picture. Up to 10 MB. Anything else is an error, also a status such as 404.
- `size` is the longer side at most, up to 2048; 1024 if you leave it out. Smaller is faster.
- **For a picture that moves,** call `panels.redraw(id)` at the end of `draw`, with `{ after: 1 }` for one a second. Without it, that's a few times a second at most. It stops by
  itself when the panel is out of view. Each picture counts as a request (50 in 10 seconds).
- **To turn it by 180 degrees** and keep the picture you measure in as it was:
  `const turned = new Uint8Array(new Uint32Array(image.pixels.slice().buffer).reverse().buffer);`, then show
  `{ width: image.width, height: image.height, pixels: turned }`.
- For a bigger view, the user can drag the panel's tab out and make it as large as they like. The picture keeps going there.
- The user allows the camera as any other device, so give the panel a button that asks for a picture.

`samples/net-camera` is a whole one.

### Passwords

This needs a PiLight newer than 1.2.0, which refuses a plugin with a password field. Only a panel can have one, and it needs `network.local`:

```json
{ "type": "password", "id": "secret", "label": "Password" }
```

PiLight keeps what the user types in the computer's own password store, and never gives it to your plugin: `values.secret` is only `true` or `false`, whether
there is one. To send it, name the field:

```js
pilight.commands.on("status", async () => {
  const r = await pilight.network.request("http://192.168.1.50/status", { auth: { password: "secret", user: "admin" } });
  if (r.status === 401) throw new Error("The device didn't accept the password.");
});
```

- `auth.type` is `basic` (a user name and password, if you leave it out), `bearer` (`Authorization: Bearer …`) or `header`, with the header's name in
  `header`, such as `X-Api-Key`. It works with `network.picture` too. Digest isn't there, nor a password in the address or the body.
- PiLight asks the user before a password goes to a device for the first time, and again for another device or a new password. As with a new device, that takes one of the
  plugin's buttons.
- With `http`, the password isn't encrypted on its way, and the question says so.
- Each password field needs an id of its own, in all your panels together. A computer without a password store forgets the password when PiLight quits.

### Devices that move something

PiLight doesn't know what a request does. If yours moves an axis or switches something that can hurt someone, keep every limit and interlock in the device
itself, never only in the plugin. Leave `whileRunning` off for buttons that move something, so they can't be pressed during a job. In PiLight 1.2.0 the buttons in
a plugin's own panel still can be, so have the device refuse then too.

## Maps

With the permission `maps`, PiLight downloads places, heights and map data for a plugin. The plugin itself never goes online, and can't pick the server. It
works from one of the plugin's buttons, its window included, and needs a PiLight newer than 1.3.0 (`if (!pilight.maps)`).

```js
const [place] = await pilight.maps.find("Mont Blanc");           // name, latitude, longitude, country, population, elevation, …
const area = { west: 6.8, south: 45.8, east: 6.95, north: 45.9 }; // degrees
const land = await pilight.maps.heights(area, { width: 400, height: 380 });
console.log(land.highest, land.heights[0]);                       // meters; row by row from the northwest
const map = await pilight.maps.tiles(area, { zoom: 12 });         // vector tiles (MVT), to read with the mvt format's rules
```

- **Places** come from Wikidata, in the user's language where it can.
- **Heights** come from Mapterhorn, or with `source: "terrain-tiles"` from Terrain Tiles, which have the sea floor too.
- **Map data** (water, roads, buildings, parks) is OpenStreetMap's, by OpenFreeMap: tiles of the OpenMapTiles kind. At most 64 at once, so pick a lower
  `zoom` for a larger area.
- **Name the source.** Each answer has a `credit`. Show it in your window, and offer to put it on what's made: whoever shares or sells a map from
  OpenStreetMap has to name it.
- What was downloaded lately is kept for a while, so asking again while the user drags the map is quick. Ask only for what shows.
- The user may be offline: catch the error, and say so with `problem`.

## Rust

For heavy work. You write the calculation in Rust; the button, the window and the drawing stay in JavaScript.

```rust
fn total(points: Vec<f64>, scale: f64) -> Result<f64, String> { Ok(points.iter().sum::<f64>() * scale) }
pilight_plugin::export!(total(points: Vec<f64>, scale: f64));
```

```js
const sum = pilight.wasm.total(new Float64Array([1, 2]), 3); // 9, at once: no await
```

1. Make a library with `crate-type = ["cdylib"]` that uses `rust/pilight-plugin`. `samples/voronoi/rust` is a whole one to copy.
2. `rustup target add wasm32-unknown-unknown`, then `cargo build --release --target wasm32-unknown-unknown`.
3. Put the `.wasm` file in the package, with `"wasm": "total.wasm"` in `plugin.json`.

In and out go `f64`, `bool`, `String`, `Vec<u8>` (Uint8Array) and `Vec<f64>` (Float64Array). Anything else arrives as JSON in a `String`; give back
`Json(text)` for the opposite. An `Err` or a panic is an exception in the JavaScript. `pilight_plugin::log("…")` writes in the plugin's log. Rust can't
reach files, the network, the clock or random numbers: pass in what it needs. Threads and SIMD aren't supported.

## Limits

A plugin that goes past one of the times, or uses up its memory, is stopped, and PiLight tells the user.

| | |
|---|---|
| Starting | 10 seconds |
| A button, a panel's button, a tool's `done`, `preview` | 2 minutes of work at a stretch; Cancel ends it sooner |
| `draw`, a box's parts, an event | 10 seconds |
| A step, or a layer's shapes | 20 seconds in all; an open window doesn't count for a step |
| Memory | 64 MB, and 128 MB for Rust |
| The package | 5 MB, and 20 MB unpacked |
| One `add` | 2,000 objects, a million points |
| Changes from one button press | 1,000 |
| Changes from events | 30 in 10 seconds |
| Fields in a window, a panel or a box | 80 (40 in PiLight 1.3.0) |
| A box | 200 parts, 300,000 points |
| Messages | 5 in 10 seconds |
| Requests to devices | 4 at once, 50 in 10 seconds; 30 seconds each, 200,000 characters out, 1 MB back (10 MB for a picture) |

## Testing

- **Someone else can test it once you've added their computer's ID.** They open the Plugins window, turn on **Developer Mode**, and send you the ID it shows. Add it to
  `computers`, make the file again and send it to them. On any other computer PiLight refuses the file. Everyone else gets plugins from PiLight's own list.
- Use a new project, and look at **Show details** in the Plugins window after each try. `console.log` writes there.
- Try it with nothing selected, a picture selected, a locked layer, a very small and a very big shape, and with PiLight set to inches.
- Press Undo after each command, and Cancel in each window.
- Look at your window and panel in a light and a dark theme.
- **For a layer setting, check the preview first**, then a job on the Virtual Laser. If you try it on a real laser, use low power on scrap and stay beside it.
- If PiLight won't work properly with your plugin on, **Help ▸ Start Without Plugins…** starts it with every plugin off.

## Handing it in

The rules may still change. For now:

1. You open a pull request on the [plugin kit](https://github.com/stevemakeseverything/PiLight-plugin-kit) with the plugin's source, the Rust source too, and the license you want.
   It's public there. To keep it private, fill in [this form](https://github.com/stevemakeseverything/PiLight-plugin-kit/issues/new?template=private-plugin.yml) instead, without the code.
2. A person reads it and tries it. Asking for few permissions, and saying what each is for, makes that quicker.
3. PiLight signs it. It's then marked as checked, and shows in **Browse** in the Plugins window.

A signed plugin runs only in the official PiLight, and needs no `computers`: take them out before you send it. Your own unsigned file is only for the computers it lists.
Anyone who has that file could change the list, so give it only to people you trust.

**Only want to support PiLight?** In a PiLight newer than 1.2.0, `pilight.app.id` says which app is running your plugin. An app made from PiLight's code under
another name has its own ID, or no `pilight.app` at all, like PiLight 1.2.0. Put this first in your plugin:

```js
if (pilight.app?.id !== "com.stevemakeseverything.pilight" && pilight.version !== "1.2.0") {
  throw new Error("This plugin is only for PiLight. Get it at pilight.app.");
}
```

This is a polite check: people can take it out of an unsigned plugin, or change their app to give PiLight's ID. Only signing really ties a plugin to PiLight.
