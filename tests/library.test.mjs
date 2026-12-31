import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  append,
  makeGroup,
  makeLink,
  stamp,
  visible,
  merge,
  url,
  schema,
  uid,
  spaces,
  setSpaceName,
  removeSpace,
  snapshot,
  importCopy,
} from "../lib/model.ts";
import { compact, pack, unpack, plan, bytes, LIMIT } from "../lib/codec.ts";
const seed = () => {
  const d = blank(),
    g = makeGroup("Проект");
  append(d, g, [makeLink(g.id, "Сайт", "example.org")]);
  return stamp(blank(), d, "A");
};
test("only web links, no embedded credentials", () => {
  for (const u of [
    "javascript:alert(1)",
    "file:///path",
    "data:text/html,x",
    "https://user:pass@example.org",
  ])
    assert.throws(() => url(u));
  assert.equal(url("example.org"), "https://example.org/");
});
test("untrusted backups and broken references", () => {
  const d = seed();
  d.links[0].group = "missing";
  assert.equal(schema.safeParse(d).success, false);
  d.links[0].group = d.groups[0].id;
  d.links[0].u = "javascript:alert(1)";
  assert.equal(schema.safeParse(d).success, false);
});

test("0.2.2 Sync keeps the original format and current-tab default", async () => {
  const raw = JSON.stringify([
    2,
    ["A"],
    [1, 0, 0, 1, 0, 2],
    [["g", 1, 0, 0, "Рабочее", 0, 2, "#123456", "folder", 0, 0, 0]],
    [["l", 1, 0, 0, 0, "Сайт", "https://example.org/", null, 0]],
  ]);
  const d = (await unpack(await pack(raw))).library;
  assert.equal(compact(d), raw);
  assert.equal(!!d.prefs.newTab, false);
  assert.equal(d.links[0].brand, undefined);
  assert.deepEqual(spaces(d), [
    { id: 1, name: "Работа" },
    { id: 2, name: "Личное" },
  ]);
  assert.equal(d.groups[0].space, 2);
});

test("custom space, renamed default, brand and tab settings sync and restore from JSON", async () => {
  const original = seed();
  const custom = uid();
  const draft = structuredClone(original);
  setSpaceName(draft, custom, "  Графика ");
  setSpaceName(draft, 1, "Проекты");
  draft.groups[0].space = custom;
  draft.links[0].brand = "openai-icon";
  draft.prefs.newTab = true;
  const changed = stamp(original, draft, "A");
  const raw = compact(changed);
  assert.equal(JSON.parse(raw)[0], 3);
  const synced = (await unpack(await pack(raw))).library;
  assert.equal(compact(synced), raw);
  assert.equal(synced.groups[0].space, custom);
  assert.equal(synced.links[0].brand, "openai-icon");
  const json = schema.parse(JSON.parse(JSON.stringify(snapshot(synced))));
  const dest = blank();
  importCopy(dest, json);
  assert.deepEqual(
    spaces(dest).map((s) => s.name),
    ["Проекты", "Личное", "Графика"],
  );
  assert.notEqual(dest.groups[0].space, custom);
  assert.equal(dest.groups[0].space, spaces(dest)[2].id);
  assert.equal(dest.prefs.newTab, true);
  assert.equal(dest.links[0].brand, "openai-icon");
  importCopy(dest, json);
  assert.equal(spaces(dest).length, 3);
  assert.equal(dest.groups[0].space, dest.groups[1].space);
  assert.ok(schema.safeParse(dest).success);
});

test("manual icon and new-tab opt-in sync independently and can be reset", async () => {
  const d = seed();
  const a = structuredClone(d),
    b = structuredClone(d);
  a.links[0].brand = "openai-icon";
  b.prefs.newTab = true;
  const relay = async (data) =>
    (await unpack(await pack(compact(data)))).library;
  const left = await relay(stamp(d, a, "A"));
  const right = await relay(stamp(d, b, "B"));
  const merged = merge(left, right);
  assert.equal(merged.links[0].brand, "openai-icon");
  assert.equal(merged.prefs.newTab, true);
  const next = structuredClone(merged);
  delete next.links[0].brand;
  next.prefs.newTab = false;
  const reset = await relay(stamp(merged, next, "B"));
  const replay = merge(reset, merged);
  assert.equal(replay.links[0].brand, undefined);
  assert.equal(!!replay.prefs.newTab, false);
  assert.equal(JSON.parse(compact(replay))[0], 2);
});

test("space membership and brand keys are validated before import", () => {
  const d = seed();
  for (const brand of [
    "",
    "foo.svg",
    "../icon",
    "https://site",
    "x/y",
    "x#hash",
  ]) {
    d.links[0].brand = brand;
    assert.equal(schema.safeParse(d).success, false);
  }
  delete d.links[0].brand;
  d.groups[0].space = uid();
  assert.equal(schema.safeParse(d).success, false);
  setSpaceName(d, d.groups[0].space, "Сервисы");
  assert.ok(schema.safeParse(d).success);
  for (const title of ["все", " РАБОТА ", "", "СЕРВИСЫ", "x".repeat(101)])
    assert.throws(() => setSpaceName(d, uid(), title));
  assert.throws(() => removeSpace(d, 1, 2));
  assert.throws(() => removeSpace(d, d.groups[0].space, uid()));
  assert.throws(() => removeSpace(d, d.groups[0].space, d.groups[0].space));
});

test("section rows merge independently of appearance settings and other sections", () => {
  const d = blank(),
    a = blank(),
    b = blank();
  setSpaceName(a, uid(), "Документация");
  setSpaceName(b, uid(), "Команда");
  setSpaceName(a, 1, "Дела");
  b.prefs.light = true;
  const left = stamp(d, a, "A"),
    right = stamp(d, b, "B");
  const combined = merge(left, right);
  assert.equal(compact(combined), compact(merge(right, left)));
  assert.equal(combined.prefs.light, true);
  assert.deepEqual(
    spaces(combined)
      .map((s) => s.name)
      .sort(),
    ["Дела", "Документация", "Команда", "Личное"].sort(),
  );
});

test("deleting a section moves groups and preserves offline additions and backups", async () => {
  const d = seed();
  const custom = uid();
  setSpaceName(d, custom, "Команда");
  d.groups[0].space = custom;
  const original = stamp(blank(), d, "A");
  const next = structuredClone(original);
  removeSpace(next, custom, 2);
  const deleted = stamp(original, next, "A");
  const remote = (await unpack(await pack(compact(deleted)))).library;
  const replay = merge(original, remote);
  assert.equal(spaces(replay).length, 2);
  assert.equal(replay.groups[0].space, 2);
  assert.equal(replay.links[0].group, replay.groups[0].id);
  assert.equal(snapshot(replay).sections.length, 0);
  const offline = structuredClone(original);
  append(offline, makeGroup("Новая", 0, custom), []);
  const combined = merge(remote, stamp(original, offline, "B"));
  assert.equal(spaces(combined).at(-1).name, "Команда");
  assert.equal(visible(combined.groups)[1].space, custom);
  const restored = snapshot(combined);
  assert.equal(restored.sections[0].deleted, false);
  assert.ok(schema.safeParse(restored).success);
  assert.equal(compact(merge(combined, remote)), compact(combined));
});

function library(size = 500, padding = 0) {
  const d = blank();
  for (let i = 0; i < 20; i++) {
    const g = makeGroup("Раздел " + i, i % 2, 1);
    const links = Array.from({ length: size / 20 }, (_, k) => {
      const l = makeLink(
        g.id,
        "Проект " + k,
        "https://example" +
          i +
          ".org/app/" +
          k +
          "?id=" +
          crypto.randomUUID() +
          "x".repeat(padding),
      );
      l.pin = k === 0 ? i : null;
      l.caption = k === 1;
      return l;
    });
    append(d, g, links);
  }
  return stamp(blank(), d, crypto.randomUUID());
}
test("500 bookmarks with random URL components roundtrip, including long UTF-8 titles and pins", async () => {
  const d = library();
  d.links[0].n = "🧰 Облако";
  d.prefs.small = true;
  const encoded = await pack(compact(d));
  console.log(
    "500 links, JSON bytes:",
    Buffer.byteLength(JSON.stringify(d)),
    "sync bytes:",
    bytes(encoded),
  );
  assert.ok(bytes(encoded) < LIMIT);
  assert.ok(Object.keys(encoded).length > 2);
  for (const [key, val] of Object.entries(encoded))
    assert.ok(bytes({ [key]: val }) < 8192);
  const result = await unpack(encoded);
  assert.equal(compact(result.library), compact(d));
  assert.deepEqual(plan(encoded, encoded).patch, {});
  const bad = { ...encoded };
  delete bad["links2:1"];
  await assert.rejects(unpack(bad));
  await assert.rejects(unpack({ ...encoded, "links2:0": "broken" }));
});
test("overquota keeps prior snapshot, counts other keys, exact limit accepted", async () => {
  const d = library(500);
  const original = await pack(compact(d));
  const filler = "x".repeat(LIMIT - bytes(original) - 3);
  assert.equal(plan({ x: filler }, original).overflow, false);
  assert.equal(plan({ x: filler + "x" }, original).overflow, true);
  const large = await pack(compact(library(2000)));
  assert.equal(plan(original, large).overflow, true);
  const small = await pack(compact(seed()));
  assert.ok(plan(original, small).remove.length);
});
test("merge after offline edits, deletion, undo and replay of stale data", async () => {
  const d = seed(),
    a = structuredClone(d),
    b = structuredClone(d);
  a.groups[0].name = "Новое";
  b.links[0].pin = 10;
  const merged = merge(stamp(d, a, "A"), stamp(d, b, "B"));
  assert.equal(merged.groups[0].name, "Новое");
  assert.equal(merged.links[0].pin, 10);
  const erased = structuredClone(merged);
  erased.links[0].deleted = true;
  const removed = stamp(merged, erased, "A");
  assert.ok(!compact(removed).includes("example.org"));
  const remote = (await unpack(await pack(compact(removed)))).library;
  assert.equal(visible(merge(d, remote).links).length, 0);
  const restored = stamp(removed, merged, "B");
  assert.equal(
    visible(merge(restored, remote).links)[0].u,
    "https://example.org/",
  );
});

test("Sync v3 preserves the order of device IDs, section references and deleted links", async () => {
  const sectionId = "db63f524-f3a6-4710-a230-000000000001";
  const raw = JSON.stringify([
    3,
    ["desktop", "laptop"],
    [1, 0, 0, 1, 1, 2, 1],
    [["group", 2, 1, 0, "Проекты", 1, sectionId, "#123456", "folder", 0, 1, 0]],
    [
      ["deleted", 4, 0],
      ["live", 3, 1, 0, 1, "Сайт", "https://example.org/", 0, 1, "github-icon"],
    ],
    [[sectionId, 2, 1, 0, "Рабочее", 0]],
  ]);
  const { library } = await unpack(await pack(raw));
  assert.equal(library.groups[0].space, sectionId);
  assert.equal(library.links[0].deleted, true);
  assert.equal(library.links[1].pin, 0);
  assert.equal(library.links[1].device, "laptop");
  assert.equal(compact(library), raw);
});
