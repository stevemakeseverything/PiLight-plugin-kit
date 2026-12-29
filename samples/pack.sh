#!/bin/sh
# Makes a .piplugin of each sample, in samples/built. One with a rust folder has its code built first
# (rustup target add wasm32-unknown-unknown).
# To load them, PiLight wants the computer's ID in them (Plugins window, Developer Mode): sh pack.sh 7K3F-9QXA-2MWD …
# puts the IDs in and makes the files in samples/mine instead, which isn't kept in the repository.
set -e
ids=$(printf '"%s", ' "$@"); ids=${ids%, }; out=built; [ $# = 0 ] || out=mine
cd "$(dirname "$0")" && mkdir -p $out
# no folder names of this computer in the compiled code
export RUSTFLAGS="--remap-path-prefix=$(cd .. && pwd)=plugins --remap-path-prefix=$HOME=home"
for d in */; do
  d=${d%/}; [ -f "$d/plugin.json" ] || continue; rm -f "$out/$d.piplugin"
  if [ -d "$d/rust" ]; then (cd "$d/rust" && cargo build -q --release --target wasm32-unknown-unknown && cp target/wasm32-unknown-unknown/release/*.wasm ..); fi
  if [ $# = 0 ]; then (cd "$d" && zip -q -X -r "../$out/$d.piplugin" . -x "rust/*"); continue; fi
  t=$(mktemp -d); (cd "$d" && tar cf - --exclude rust .) | tar xf - -C "$t"
  sed "1s/{/{ \"computers\": [$ids],/" "$d/plugin.json" > "$t/plugin.json"
  (cd "$t" && zip -q -X -r x.zip .); mv "$t/x.zip" "$out/$d.piplugin"; rm -r "$t"; done
ls -l $out
