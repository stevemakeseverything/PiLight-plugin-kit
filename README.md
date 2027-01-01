# PiLight plugin kit

Everything you need to write a plugin for [PiLight](https://pilight.app), the laser design and control app.

A plugin adds a feature to PiLight without changing PiLight itself: a button that draws something, a panel, a drawing tool, a
setting on layers, a type of box, or a part in taking photos and measuring height. You write it in JavaScript or TypeScript, and
heavy calculations can be in Rust. A plugin can't start or move the laser, or change speed or power.

**Start with [Writing a PiLight plugin](guide/PLUGIN-GUIDE.md).** Its first plugin takes a text editor and PiLight 1.3.0 or newer.

| Folder | What's in it |
|---|---|
| `guide/` | The guide: every part of PiLight a plugin can use, with examples |
| `types/pilight.d.ts` | Definitions for your editor, so it suggests names and points out mistakes |
| `samples/` | Eleven small plugins to copy from |
| `rust/pilight-plugin/` | The Rust library for heavy calculations |

## Trying a sample

PiLight loads a plugin file only on the computers it names. In PiLight, choose **Tools ▸ Plugins…** and turn on **Developer Mode**:
it shows this computer's ID. On a Mac or Linux, with [Rust](https://rustup.rs) for the Simple Voronoi sample:

```bash
rustup target add wasm32-unknown-unknown
```

```bash
sh samples/pack.sh 7K3F-9QXA-2MWD
```

with your own ID. The files are then in `samples/mine`: drop one on PiLight's window. On Windows, add the ID to the sample's
`plugin.json` and zip its files, as the guide shows.

## Good to know

- **This is a draft for API 1.** Names and rules can still change. The guide says which parts need a PiLight newer than 1.3.0.
- **You can share a plugin with testers** by adding their computers' IDs, up to 100.
- **Something wrong or missing?** Open an issue here.

## Sending in your plugin

Is your plugin ready for everyone? Open a pull request here with its source in a folder of its own, `plugins/<name>`.

- Use an `id` of your own in `plugin.json`, not `com.pilight.…`.
- Say what it does and what you tried it on. If nobody has tried it on a real laser yet, say that too.
- Pick the license you want, and add it as a `LICENSE` file in the plugin's folder. It stays your plugin.
- Send only code that you wrote, or whose license allows it, and name where it comes from.

The source is public here. **Want to keep it private?** Don't open a pull request: fill in
[this form](https://github.com/stevemakeseverything/PiLight-plugin-kit/issues/new?template=private-plugin.yml), without the code, and we'll arrange another way.

We review it, sign the plugin, and put it in the registry, where everyone finds it under
**Tools ▸ Plugins…** in PiLight.

## License

The kit is under the MIT license or the Apache License 2.0, whichever you prefer. What you make with it is yours.
Plugins that people sent in, in `plugins`, are under the license in their own folder.
