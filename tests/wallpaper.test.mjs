import test from "node:test";
import assert from "node:assert/strict";
import {
  fitPhoto,
  optimizePhoto,
  backgroundMode,
  randomColor,
  defaults,
} from "../lib/wallpaper.ts";

test("wallpapers keep their proportions without upscaling small images", () => {
  assert.deepEqual(fitPhoto(3840, 2160), { width: 2560, height: 1440 });
  assert.deepEqual(fitPhoto(2160, 3840), { width: 1440, height: 2560 });
  assert.deepEqual(fitPhoto(4000, 4000), { width: 1920, height: 1920 });
  assert.deepEqual(fitPhoto(800, 600), { width: 800, height: 600 });
  assert.deepEqual(fitPhoto(8000, 1), { width: 2560, height: 1 });
});

test("unsupported and oversized files are rejected before decoding", async () => {
  await assert.rejects(
    optimizePhoto({ type: "image/svg+xml", size: 20 }),
    /JPEG/,
  );
  await assert.rejects(
    optimizePhoto({ type: "image/jpeg", size: 20 * 1024 * 1024 + 1 }),
    /20/,
  );
});

test("older backgrounds keep their colour or photo until a preset is selected", () => {
  const photo = new Blob();
  assert.equal(backgroundMode({ ...defaults, color: "#123456" }), "solid");
  assert.equal(backgroundMode({ ...defaults, photo }), "photo");
  assert.equal(backgroundMode({ ...defaults, photo, mode: "ocean" }), "ocean");
});
test("random colours stay in the selected theme and avoid consecutive repeats", () => {
  for (const light of [true, false]) {
    let previous = "#425367";
    for (let i = 0; i < 100; i++) {
      const hex = randomColor(light, previous);
      assert.match(hex, /^#[a-f0-9]{6}$/);
      assert.notEqual(hex, previous);
      const channels = hex
        .slice(1)
        .match(/../g)
        .map((pair) => Number.parseInt(pair, 16));
      assert.ok(channels.every((n) => (light ? n >= 218 : n <= 53)));
      previous = hex;
    }
  }
});
