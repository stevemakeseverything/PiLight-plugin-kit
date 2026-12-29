// Code definitions for PiLight plugins, API 1 (draft: names can still change until version 1 is final).
//
// Your editor uses this file to suggest and check what you write. It isn't part of your plugin.
//   JavaScript: put `/// <reference path="./pilight.d.ts" />` on the first line of plugin.js, and `// @ts-check` on the second.
//   TypeScript: list this file in tsconfig.json. The plugin has to be one plain script in the end (see the guide).
//
// Lengths and positions are always mm. 0, 0 is the top left of the work area; x goes right and y goes down.

/** The plugin API. It exists only inside PiLight. */
declare const pilight: PiLight.Api;

/** Writes in the plugin's log: the Plugins window ▸ Show details. A line holds up to 2,000 characters. */
declare const console: { log(...a: unknown[]): void; info(...a: unknown[]): void; warn(...a: unknown[]): void; error(...a: unknown[]): void };

declare namespace PiLight {
  interface Api {
    /** the plugin API's number */
    readonly api: number;
    /** PiLight's version, such as "1.1.0" */
    readonly version: string;
    /** The language PiLight shows, such as "en", "de" or "zh-CN". Newer than PiLight 1.2.0. */
    readonly language: string;
    /** A text of the plugin in that language, from its `locales` folder; the text itself if it isn't there. `{name}` in it is
     *  filled in from `values`. Newer than PiLight 1.2.0. */
    t(text: string, values?: Record<string, string | number>): string;
    /** the app running this plugin: `id` is "com.stevemakeseverything.pilight" in PiLight. An app made from PiLight's code
     *  under another name has its own. Newer than PiLight 1.2.0, where `app` is missing */
    readonly app?: { readonly id: string };
    /** this plugin, as plugin.json has it */
    readonly plugin: { readonly id: string; readonly name: string; readonly version: string };
    readonly commands: Commands;
    readonly design: Design;
    readonly laser: Lasers;
    readonly network: Network;
    /** After PiLight 1.3.0, where `maps` is missing */
    readonly maps: Maps;
    readonly ui: Ui;
    readonly panels: Panels;
    readonly tools: Tools;
    readonly layers: Layers;
    /** Newer than PiLight 1.2.0 */
    readonly boxes: Boxes;
    readonly steps: Steps;
    readonly events: Events;
    /** The functions of the plugin's compiled code (`"wasm"` in plugin.json); null if it has none. They answer at once. */
    readonly wasm: Record<string, (...args: any[]) => any>;
  }

  type Maybe<T> = T | Promise<T>;

  // ---------------------------------------------------------------- buttons

  interface Commands {
    /**
     * What happens when the button or menu item with this id is pressed. An error is shown to the user, with the plugin's name.
     * `made` is there only when the user pressed Edit on something the plugin made with this command as its `edit`.
     */
    on(id: string, run: (made?: Made) => unknown): void;
  }
  /** Something the plugin made that the user wants to change */
  interface Made {
    /** for `design.redraw` */
    id: string;
    name: string;
    layer: string;
    /** how big its box is now, in mm, as if it weren't turned: the user may have resized it */
    width: number;
    height: number;
    /** what you gave when you made it. A project file can hold anything, so check it (`ui.form` does, for its fields). */
    values: AnyValues;
    /** the other objects you made with it (`parts` of `design.redraw`) that are still there (after PiLight 1.3.0) */
    parts?: string[];
  }

  // ---------------------------------------------------------------- the design

  /** Reading needs the permission `design.read`; changing needs `design.write`. */
  interface Design {
    /** The page in front: its layers, units and work area. */
    info(): Promise<Info>;
    /** Its objects, from back to front; at most 20,000. */
    list(which?: { selected?: boolean; layer?: string }): Promise<Obj[]>;
    /** One object, with its outline. `curves`: with its curves as they are (PiLight 1.2). */
    get(id: string, settings?: { curves?: boolean }): Promise<Obj & {
      /** SVG path data in mm, with only M, L and Z: curves come as short straight pieces. With `curves`, as M, L, C and Z, a point for each of its nodes. Pictures have none. */
      path?: string;
    }>;
    /** Add one object, or up to 2,000. `group`: together, as one group. One Undo step. */
    add(what: New | readonly New[], settings?: { group?: boolean }): Promise<Obj[]>;
    /** Draw one of the plugin's own shapes again (one made with `edit`). It stays in its place, turned as it is, on its layer and in its group. One Undo step. */
    redraw(id: string, changes: { /** SVG path data in mm */ d: string; /** kept for the next time */ values: object; /** as in `edit` */ box?: Box; name?: string; /** the ids of other objects you made with it, so it can be edited from any of them; they take the place of those before (after PiLight 1.3.0) */ parts?: string[] }): Promise<Obj>;
    /** Give shapes new outlines, exactly where the path data says; up to 5,000 (PiLight 1.2). Each stays the same object, on its layer and in its group, but is a plain shape
     *  from then on: a text can't be typed in any more. One Undo step. */
    reshape(shapes: readonly ({ id: string; /** SVG path data in mm */ d: string; apart?: readonly BasicShape[] } | { id: string; /** instead: one of the shape tool's shapes, with its settings */ shape: BasicShape; /** new shapes that come out of it: they're put in a group with it, on its layer */ apart?: readonly BasicShape[] })[]): Promise<Obj[]>;
    /** A picture's pixels, as it was imported: not turned, mirrored or adjusted. PiLight usually keeps pictures in gray. `size`: its longer side, up to 2,048
     *  pixels (1,024 if left out); it's never made bigger than it is (PiLight 1.2). `original`: a picture that this plugin changed with `edit` as it was before, with
     *  the `values` it kept (PiLight 1.3). */
    picture(id: string, settings?: { size?: number; original?: boolean }): Promise<Pixels & { /** with `original`: what `edit` kept, if this plugin changed the picture before */ values?: any; /** the whole picture's size, in pixels */ fullWidth: number; fullHeight: number; /** it's engraved as a negative */ negative: boolean }>;
    /** What a photo shows, found by the computer itself (PiLight 1.3): one byte for each pixel of a copy as `picture` gives it with the same settings, 0 for the
     *  background and 255 for the subject, all 0 if nothing stands out. Null where the computer has no such finder: so far there's one on a Mac with macOS 14 or later.
     *  The picture doesn't leave the computer. */
    subject(id: string, settings?: { size?: number; original?: boolean }): Promise<{ width: number; height: number; opacity: Uint8ClampedArray } | null>;
    /** Change a picture, in its place and with its adjustments (PiLight 1.2). With `opacity`, the whole picture stays as fine as it is and is only cut out: one byte for
     *  each pixel of a copy of any size, 0 where it goes and 255 where it stays. With `pixels`, those are the picture from then on. Up to 2,048 pixels a side. One Undo step.
     *  With `edit`, the user can change it again: PiLight keeps the picture as it was before, runs the command with the values, and cuts the original each time (PiLight 1.3). */
    setPicture(id: string, picture: { width: number; height: number; opacity: Uint8Array | Uint8ClampedArray; edit?: PictureEdit } | (Pixels & { edit?: PictureEdit })): Promise<Obj>;
    /** Add a picture, up to 2,048 pixels a side, on a layer for pictures: `layer`, or else an empty or new one. Without `width` or `height` in mm, each pixel is 0.1 mm.
     *  One Undo step. (After PiLight 1.3.0: check that `pilight.design.addPicture` is there.) */
    addPicture(picture: Pixels, place?: Place & { /** mm; with only one of them, the other follows in proportion */ width?: number; height?: number }): Promise<Obj>;
    /** Move, resize, turn, rename, or put on another layer. Several objects change together, as one. */
    update(ids: readonly string[], changes: Changes): Promise<Obj[]>;
    /** Remove objects. Gives how many. It also takes what's on other pages, if it was made with something of yours (`parts` of `redraw`). */
    remove(ids: readonly string[]): Promise<number>;
    /** Moves objects to new pages after this one: a list of ids for each page, with this page's layers and settings. Gives the pages' names. (after PiLight 1.3.0) */
    toPages(pages: readonly (readonly string[])[]): Promise<string[]>;
    /** Select these and nothing else; an empty list selects nothing. Gives how many. */
    select(ids: readonly string[]): Promise<number>;
    /** Group objects. Gives the group's id. */
    group(ids: readonly string[]): Promise<string>;
    /** Combine shapes into one. Gives the result, which is selected. */
    combine(ids: readonly string[], how: "union" | "subtract" | "intersect" | "exclude"): Promise<Obj[]>;
    /** Outlines at a distance: outward, or inward when it's below 0 (-1,000 to 1,000 mm). Gives the result, which is selected. */
    offset(ids: readonly string[], settings: { distance: number; corners?: "round" | "bevel" | "sharp"; /** keep the original too (yes, if left out) */ keep?: boolean }): Promise<Obj[]>;
    /** Add a layer, with PiLight's usual speed and power: a plugin can't set those. */
    addLayer(layer?: { name?: string; type?: LayerType | "image" }): Promise<Layer>;
  }

  type LayerType = "cut" | "line" | "engrave";
  interface Info {
    /** the project's name, never its folder */
    project: string;
    page: string;
    pages: number;
    /** what the user sees lengths in; the API always uses mm */
    units: Units;
    /** the work area, in mm */
    width: number;
    height: number;
    layers: Layer[];
    /** the layer in use, by id */
    activeLayer: string;
    /** how many there are */
    objects: number;
    /** ids of what's selected */
    selection: string[];
  }
  type Units = "mm" | "in";
  interface Layer { id: string; name: string; color: string; type: LayerType | "image" | "tool"; hidden: boolean; locked: boolean }
  interface Box { /** left edge */ x: number; /** top edge */ y: number; width: number; height: number }
  interface Obj {
    id: string;
    name: string;
    /** "vector", "image", "text", "barcode", or "shape (rect)" and so on */
    kind: string;
    /** its layer's id */
    layer: string;
    /** its group's id, if it's in one */
    group?: string;
    /** a plugin made it, and the user can still edit it with that plugin (PiLight 1.2) */
    editable?: true;
    /** what a text says */
    text?: string;
    box: Box;
  }

  interface Pixels { width: number; height: number; /** red, green, blue and opacity (0 to 255) of each pixel */ pixels: Uint8ClampedArray | Uint8Array }

  /** Lets the user change a picture again: a button beside it runs this command, with `values` (up to 200,000 characters as JSON) */
  interface PictureEdit { command: string; values: object }

  interface Place {
    /** where the object's box goes: its top left corner, or its middle with `anchor: "center"` */
    x?: number;
    y?: number;
    anchor?: "corner" | "center";
    /** a layer's id; the layer in use, if left out */
    layer?: string;
    name?: string;
  }
  type New = NewPath | NewShape | NewText;
  interface NewPath extends Place {
    type: "path";
    /** SVG path data in mm. Without `x` and `y` it goes exactly where the path says. */
    d: string;
    /** with only one of them, the other follows in proportion */
    width?: number;
    height?: number;
    /** Lets the user edit it: a pencil beside it runs this command again, with `values`. Leave it out for something that can't be edited. */
    edit?: {
      command: string;
      /** up to 200,000 characters as JSON (20,000 in PiLight 1.2.0) */
      values: object;
      /** the box it's drawn in, where the outline itself doesn't show it: what's drawn later goes in the same place by it */
      box?: Box;
    };
  }
  interface NewShape extends Place {
    type: "rect" | "ellipse" | "polygon" | "star";
    width: number;
    height: number;
    cornerRadius?: number;
    /** 3 to 64 */
    sides?: number;
    /** a star's inner size, 0.1 to 0.95 of the outer */
    inner?: number;
  }
  interface BasicShape {
    type: "rect" | "ellipse" | "polygon" | "star" | "triangle" | "rtriangle" | "diamond" | "trapezoid" | "arrow" | "darrow" | "cross" | "ring";
    /** the box it's drawn in. A polygon's or a star's points are on the ellipse in that box, so they may not touch all of its sides. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** a rounded rectangle's, mm */
    cornerRadius?: number;
    /** 3 to 10 for a polygon, 3 to 64 for a star */
    sides?: number;
    /** 0.05 to 0.95: a star's inner size, a ring's hole, the top of a trapezoid, the width of an arrow's shaft or a cross's arms, as a part of the whole */
    inner?: number;
  }
  interface NewText extends Place {
    type: "text";
    /** 1 to 2,000 characters; \n starts a new line */
    text: string;
    /** mm */
    size?: number;
    font?: string;
    bold?: boolean;
    italic?: boolean;
    align?: "left" | "center" | "right";
  }
  interface Changes extends Place {
    /** move by this much */
    dx?: number;
    dy?: number;
    width?: number;
    height?: number;
    /** degrees */
    rotate?: number;
  }

  // ---------------------------------------------------------------- lasers

  /** Needs the permission `laser.read`. A plugin can see lasers, but can't connect to, move, frame, start or stop one. */
  interface Lasers {
    /** the laser this project uses; null if there's none */
    current(): Promise<Laser | null>;
    list(): Promise<Laser[]>;
    /** Be there for just these lasers from now on, by their `id`; null: for all of them again. PiLight remembers it. */
    useWith(lasers: string[] | null): Promise<null>;
  }
  interface Laser {
    id: string;
    name: string;
    maker: string;
    model: string;
    /** "diode", "co2", "fiber", "mopa", "uv", "plasma" or "blade" */
    type: string;
    motion: "gantry" | "galvo";
    watts: number;
    /** the work area, in mm */
    width: number;
    height: number;
    connected: boolean;
    /** What the laser last said it's doing, in its own word: "Idle", "Run", "Hold", "Jog", "Home", "Alarm" and so on. `null` if it
     *  isn't connected or hasn't said. Only "Idle" means it's standing still, and many lasers say that during a pause in a job too. Never use it for safety. Newer than PiLight 1.2.0. */
    state?: string | null;
  }

  // ---------------------------------------------------------------- devices on the network

  /** Needs the permission `network.local`. Only devices on the user's own network, and only ones they've allowed. */
  interface Network {
    /**
     * Send one HTTP request to a device, such as "http://192.168.1.50/relay/0?turn=on". The first time for each device, PiLight asks the
     * user: only when the request comes from one of the plugin's buttons. An error status (404, 500) is an answer, not an error; a device
     * that doesn't answer, or that the user hasn't allowed, is one. Never a laser, this computer or the internet.
     */
    request(address: string, options?: NetworkOptions): Promise<NetworkAnswer>;
    /**
     * A picture from a device, such as a camera: a JPEG or PNG, or the first picture of an MJPEG stream, up to 10 MB. Give it back from
     * `draw` or a preview as `image` to show it. Anything but a picture is an error, also a status such as 404. The user allows the device
     * as for `request`. (After PiLight 1.2.0: check that `pilight.network.picture` is there.)
     */
    picture(address: string, options?: { headers?: Record<string, string>; auth?: Auth; /** seconds to wait, 0.1 to 30; 10 if you leave it out */ timeout?: number; /** its longer side at most, 16 to 2,048 pixels; 1,024 if you leave it out. It's never made bigger. */ size?: number }): Promise<Pixels & { /** its size as the device sent it */ fullWidth: number; fullHeight: number }>;
  }
  interface NetworkOptions {
    /** "GET" if you leave it out */
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    headers?: Record<string, string>;
    /** text, up to 200,000 characters; for JSON, `JSON.stringify(…)` and a Content-Type header */
    body?: string;
    /** seconds to wait, 0.1 to 30; 10 if you leave it out */
    timeout?: number;
    auth?: Auth;
  }
  /**
   * Sends the password the user typed in one of your panels' password fields. PiLight adds it, and asks the user the first time: you never see it.
   * After PiLight 1.2.0.
   */
  interface Auth {
    /** the password field's id, not the password */
    password: string;
    /** "basic" if you leave it out: a user name and password. "bearer": an Authorization header with the password as its token. "header": in the header you name. */
    type?: "basic" | "bearer" | "header";
    /** for "basic" */
    user?: string;
    /** for "header", such as "X-Api-Key" */
    header?: string;
  }
  interface NetworkAnswer {
    status: number;
    /** its Content-Type */
    type: string;
    /** what the device sent, up to 1 MB */
    text: string;
  }

  // ---------------------------------------------------------------- maps

  /**
   * Places and maps of the whole world, for things to cut or engrave. Needs the permission `maps`. PiLight downloads them itself, from public
   * services, and only while one of the plugin's buttons is being carried out, its window included. After PiLight 1.3.0.
   */
  interface Maps {
    /** Places with this name (up to 100 characters), the best match first, from Wikidata, in the user's language where it can. */
    find(text: string): Promise<MapPlace[]>;
    /** Heights above the sea, in meters, evenly spread over the area: `width` × `height` of them, 2 to 1,024 each. "mapterhorn" (if left out) is finest on
     *  land and has no sea floor; "terrain-tiles" has the sea floor too. */
    heights(area: MapArea, settings: { width: number; height: number; source?: "mapterhorn" | "terrain-tiles" }): Promise<{ width: number; height: number; lowest: number; highest: number; /** row by row, from the north and the west */ heights: Float32Array; /** has to be named with the map */ credit: string }>;
    /** The map's own data, from OpenStreetMap: vector tiles (MVT, not compressed) of the OpenMapTiles kind, up to 64 at once. `zoom` 0 to 14 (14 if left out):
     *  each step has four times as many tiles. */
    tiles(area: MapArea, settings?: { zoom?: number }): Promise<{ zoom: number; /** where each tile is in `bytes`. One that isn't there is all sea or empty. */ tiles: { x: number; y: number; start: number; length: number }[]; bytes: Uint8Array; /** has to be named with the map */ credit: string }>;
  }
  /** In degrees. `east` may be more than 180, for an area over the date line. It's cut into squares as in Web Mercator, as online maps are. */
  interface MapArea { west: number; south: number; east: number; north: number }
  interface MapPlace {
    id: string;
    name: string;
    /** what it is, in a few words */
    about: string;
    latitude: number;
    longitude: number;
    country?: string;
    region?: string;
    population?: number;
    populationYear?: number;
    /** m above the sea */
    elevation?: number;
    /** km² */
    area?: number;
    /** the year; below 0: BC */
    founded?: number;
  }

  // ---------------------------------------------------------------- windows

  interface Ui {
    /** A short message in PiLight, with the plugin's name in front (up to 200 characters, 5 in 10 seconds). */
    message(text: string, kind?: "info" | "error"): Promise<null>;
    /**
     * Open a window with fields. Gives their values, or null if the user canceled. Only from a button, a tool or a step.
     * `preview` runs when it opens and at each change, and says what to show beside the fields.
     */
    form<const F extends readonly Field[]>(form: { title: string; text?: string; /** the OK button's label */ ok?: string; /** start with these instead of the fields' own values, where they fit */ values?: object | null; /** ids of fields that start with what the user chose the last time, unless `values` has them (after PiLight 1.3.0, which refuses it) */ remember?: readonly string[]; fields: F }, preview?: (values: Values<F>) => Maybe<Picture | null | undefined | void>): Promise<Values<F> | null>;
  }

  interface FieldBase { /** letters and numbers, starting with a letter */ id: string; label: string; /** shown when the mouse rests on it */ hint?: string; when?: When | readonly When[] }
  /** Show a field only while a choice or check box beside it has one of these values, or, with a list, only while all of these are so. It keeps its value while it's away. (After PiLight 1.3.0) */
  interface When { field: string; is: readonly (string | boolean)[] }
  interface NumberField extends FieldBase {
    /** a slider needs `min` and `max` */
    type: "number" | "slider";
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    /** "mm" shows in the user's units, and still arrives as mm */
    unit?: "mm" | "%" | "°" | "×" | "s";
    whole?: boolean;
  }
  interface CheckField extends FieldBase { type: "check"; value?: boolean }
  interface ChoiceField extends FieldBase { type: "choice"; value?: string; options: readonly (string | { value: string; label: string })[] }
  interface TextField extends FieldBase { type: "text"; value?: string; /** characters, 1 to 20,000 (200 if left out; 2,000 is the most in PiLight 1.3.0) */ most?: number }
  interface ColorField extends FieldBase { type: "color"; /** #rrggbb */ value?: string }
  /** Lets the user paint on the preview's `image`, with one of these kinds of stroke. One in a window; not in panels or layers' settings (PiLight 1.2). */
  interface BrushField extends FieldBase { type: "brush"; value?: readonly Stroke[]; /** its width to start with, in the image's pixels, 2 to 400 */ size?: number; options: readonly (string | { value: string; label: string })[] }
  interface Stroke { /** the option's value */ kind: string; /** how wide, in the image's pixels */ size: number; /** where it went: x, y, x, y and so on */ points: number[] }
  /** Lets the user drag the preview's picture about and zoom it with the wheel, as with a map: you draw it again for the new view. One in a window, and not beside a
   *  brush; not in panels or layers' settings (after PiLight 1.3.0). */
  interface ViewField extends FieldBase { type: "view"; value?: View; /** the least and most `size` can be (0.01 and 100 if left out) */ min?: number; max?: number }
  /** What shows, next to what showed at the start: how far its middle moved, in widths and heights of the picture at the start, and how much wider it is (0.5: twice as close) */
  interface View { x: number; y: number; size: number }
  interface NoteField { type: "note"; text: string; when?: When | readonly When[] }
  type Field = NumberField | CheckField | ChoiceField | TextField | ColorField | BrushField | ViewField | NoteField;
  /** The fields' values, by id */
  type Values<F extends readonly Field[]> = { [K in Exclude<F[number], NoteField> as K["id"]]: K extends NumberField ? number : K extends CheckField ? boolean : K extends BrushField ? Stroke[] : K extends ViewField ? View : string };

  interface Shape {
    /** SVG path data, in mm */
    d: string;
    /** PiLight picks the colors, so they fit the theme. "line" if left out */
    look?: "line" | "accent" | "faint" | "fill";
  }
  /** What to show for the values as they are */
  interface Picture {
    /** the picture's size, in mm: needed with `shapes` */
    width?: number;
    height?: number;
    shapes?: readonly Shape[];
    /** a picture made of pixels, under the shapes, up to 2,048 a side; the shapes and `width` and `height` are then in its pixels. In a window (PiLight 1.2) or a panel (after PiLight 1.2.0). */
    image?: Pixels;
    /** words on it, in the font the user's new texts get; `y` is the line they stand on (after PiLight 1.3.0) */
    texts?: readonly { text: string; x: number; y: number; size: number; align?: "left" | "center" | "right"; bold?: boolean }[];
    /** in a window: new options for some of its choices, by the field's id, such as what was found for a text the user typed (after PiLight 1.3.0) */
    options?: Readonly<Record<string, readonly (string | { value: string; label: string })[]>>;
    /** in a window: a small table under it: label, value (after PiLight 1.3.0) */
    rows?: readonly (readonly [string, string | number])[];
    /** a line of text under it */
    note?: string;
    /** why these values can't be used: shown in red, and OK is off */
    problem?: string;
  }

  // ---------------------------------------------------------------- panels, tools and layers

  /** A panel's or a layer's values: plugin.json has their fields, so your editor can't know their types */
  type AnyValues = any;

  interface Panels {
    /** The panel with this id. `draw` runs when it comes into view and at each change; `press` when one of its buttons is pressed. */
    on(id: string, panel: { draw?(values: AnyValues): Maybe<(Picture & { /** a small table: label, value */ rows?: readonly (readonly [string, string | number])[]; /** ids of the panel's buttons that can't be pressed now (after PiLight 1.2.0) */ off?: readonly string[] }) | null | undefined | void>; press?(button: string, values: AnyValues): unknown }): void;
    /** Ask for `draw` again: five times a second at most, and only while the panel is in view. */
    redraw(id: string, options?: { /** seconds from now, up to 3,600 (after PiLight 1.2.0; 1.2.0 leaves it out). Asked more than once, the soonest counts. */ after?: number }): Promise<null>;
    /** The values of a panel's fields as they are now */
    values(id: string): Promise<AnyValues>;
  }

  interface Tools {
    /** `draw` says what to show while the mouse is dragged (a dashed line, if left out). `done` runs when it's let go, and may change the design. */
    on(id: string, tool: { draw?(at: Drag): Maybe<{ shapes?: readonly Shape[]; note?: string; problem?: string } | null | undefined | void>; done(at: Drag): unknown }): void;
  }
  interface Drag { from: { x: number; y: number }; to: { x: number; y: number }; /** Shift is held */ shift: boolean }

  interface Layers {
    /**
     * Change the shapes of a layer that has the plugin's setting on, just before a job is made. Needs `job.shapes`.
     * Give back a list of shapes: `id` is the one each is made from, as often as you like. One you leave out isn't cut.
     */
    on(run: (layer: { type: LayerType; values: AnyValues; shapes: { id: string; name: string; /** only M, L and Z, in mm */ d: string }[] }) => Maybe<readonly { id: string; name?: string; d: string }[]>): void;
  }

  // ---------------------------------------------------------------- boxes

  /** Types of box in the Box Maker (Newer than PiLight 1.2.0) */
  interface Boxes {
    /** The parts of the box with this id, for the values as they are. PiLight draws them, makes up for the kerf and puts them in the design. It takes no permission. */
    on(id: string, run: (box: { values: AnyValues; /** the sheet's, in mm */ thickness: number }) => Maybe<BoxParts>): void;
  }
  interface BoxParts {
    /** up to 200; none only with a `problem` */
    parts?: readonly BoxPart[];
    /** the finished box's length, width and height, in mm */
    outside?: Vec;
    inside?: Vec;
    /** up to 5 texts to show under the sizes, such as how to put it together */
    notes?: readonly string[];
    /** why these values can't be used: shown in red, and the box can't be added */
    problem?: string;
  }
  interface BoxPart {
    name: string;
    /** SVG path data in mm, at its real size and as seen from outside the box: one closed outline, with its holes, and open lines for cuts that end */
    d: string;
    /** where it goes in the finished box, for the 3D view. Without it the part isn't in that view. */
    place?: Place3D;
  }
  /** x runs from left to right, y from front to back and z up */
  type Vec = readonly [number, number, number];
  interface Place3D {
    /** where the drawing's 0, 0 goes */
    at: Vec;
    /** which way the drawing's x runs; [1, 0, 0] if left out */
    right?: Vec;
    /** which way its y runs; [0, 1, 0] if left out. The sheet's thickness goes towards right × down: up, if both are left out. */
    down?: Vec;
    /** it's hidden when Show the lid is off */
    lid?: boolean;
    /** Where the part is bent, from left to right: from one x of its drawing to another, by so many degrees towards the sheet's
     *  thickness (away from it if negative). At most 50. */
    bends?: readonly { from: number; to: number; angle: number }[];
  }

  // ---------------------------------------------------------------- steps

  /** The laser it's about, for a plugin that also has the permission `laser.read` */
  interface AtLaser { laser?: Laser }
  /** The plugin's part at a set moment, while PiLight waits. `photo.…` needs the permission `camera`, `focus.…` needs `focus`. */
  interface Steps {
    /** Before a photo of the bed, or before measuring. Give back false to call it off. */
    on(at: "photo.before" | "focus.before", run: (now: AtLaser) => Maybe<boolean | void>): void;
    /** After a photo. Give back an array of the same size to change what's shown under the design. */
    on(at: "photo.after", run: (photo: AtLaser & { width: number; height: number; mmPerPixel: number; /** red, green, blue and opacity (0 to 255) of each pixel */ pixels: Uint8ClampedArray }) => Maybe<Uint8ClampedArray | Uint8Array | void>): void;
    /** After measuring (`focus.after`), or your own way to measure (`focus.measure`). Give back a height, 0 to 80 mm; the user is asked before it's used. */
    on(at: "focus.after" | "focus.measure", run: (now: AtLaser & { height: number }) => Maybe<number | null | void>): void;
    /** Focus the laser instead of PiLight, when the user presses Focus. Finish once the head stands still; throw an error if it didn't work. Give back the height if you know it. */
    on(at: "focus.instead", run: (now: AtLaser & { height: number }) => Maybe<number | null | void>): void;
  }

  // ---------------------------------------------------------------- events

  interface Events {
    /** Be told when something has happened. Gives a function that stops it. A plugin isn't told about its own changes. */
    on<K extends keyof EventData>(name: K, run: (data: EventData[K]) => unknown): () => void;
  }
  /** Every event says which laser it's about: the one that did something, or else the project's; null if there's none. It takes the permission `laser.read`. */
  interface About { laser?: Laser | null }
  interface InTab extends About { tab: string }
  interface JobData extends InTab { laser: Laser | null }
  interface EventData {
    "tab.opened": InTab;
    "tab.activated": InTab & { project: string };
    "tab.closed": InTab;
    "project.opened": InTab & { project: string };
    "project.saved": InTab & { project: string };
    /** ids of objects, at most 2,000 in each list; several quick changes come as one event */
    "design.changed": About & { added: string[]; changed: string[]; removed: string[] };
    "selection.changed": About & { ids: string[] };
    "page.changed": About & { page: string };
    "layer.added": LayerData;
    "layer.changed": LayerData;
    "layer.removed": LayerData;
    "laser.added": Laser & { laser: Laser };
    "laser.changed": Laser & { laser: Laser };
    "laser.removed": { id: string; name: string; laser: Laser };
    "laser.connected": JobData;
    /** What the laser says it's doing changed: `laser.state`. Newer than PiLight 1.2.0. */
    "laser.state": JobData;
    "laser.disconnected": JobData;
    /** a preview or a job was worked out: how long it will take */
    "job.prepared": { seconds: number; laser: Laser | null };
    "job.started": JobData & { seconds: number | null };
    "job.paused": JobData;
    "job.resumed": JobData;
    "job.finished": JobData & { seconds: number; errors: boolean };
    "job.stopped": JobData & { seconds: number };
    "units.changed": About & { units: Units };
  }
  interface LayerData extends About { id: string; name: string; color: string }
}
