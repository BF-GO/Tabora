import test from "node:test";
import assert from "node:assert/strict";
import { append, blank, makeGroup, makeLink } from "../lib/model.ts";
import { buildBoard, moveOnBoard } from "../entrypoints/newtab/layout.ts";

function fixture() {
  const library = blank();
  const work = makeGroup("Проекты", 1, 1);
  const home = makeGroup("Личное", 0, 2);
  const site = makeLink(work.id, "Почта", "mail.example");
  const other = makeLink(home.id, "Почта", "home.example");
  site.pin = 0;
  other.pin = 1;
  append(library, work, [site]);
  append(library, home, [other]);
  return { library, work, home, site, other };
}

test("search and pins stay in the selected section", () => {
  const { library, work, site } = fixture();
  const view = buildBoard(library, 1, "", false);
  assert.deepEqual(view.pins, [site]);
  assert.equal(view.columns[1][0].group.id, work.id);
  for (const query of [" ПоЧта ", "mail.example", "проекты"]) {
    const results = buildBoard(library, 1, query, false);
    assert.equal(results.showBar, false);
    assert.equal(results.linkCount, 1);
    assert.deepEqual(results.columns[0][0].items, [site]);
  }
  assert.equal(buildBoard(library, 1, "home.example", false).groupCount, 0);
});

test("missing selection falls back to all sites and excludes deleted links", () => {
  const { library, site, other } = fixture();
  site.deleted = true;
  const view = buildBoard(library, "missing", "", false);
  assert.equal(view.space, 0);
  assert.equal(view.linkCount, 1);
  assert.deepEqual(view.pins, [other]);
});

test("legacy quick access is searchable and editable even when merged into pins", () => {
  const { library, work, site } = fixture();
  work.name = "Быстрый доступ";
  site.pin = null;
  const view = buildBoard(library, 1, "", false);
  assert.equal(view.groupCount, 0);
  assert.deepEqual(view.pins, [site]);
  assert.equal(buildBoard(library, 1, "закреплено", false).linkCount, 1);
  const editing = buildBoard(library, 1, "", true);
  assert.equal(editing.showBar, false);
  assert.equal(editing.groupCount, 1);
});

test("moving a link expands the destination and retains its pin and identity", () => {
  const { library, home, site, other } = fixture();
  home.fold = true;
  moveOnBoard(library, site.id, home, other);
  const view = buildBoard(library, 2, "", false);
  assert.equal(home.fold, false);
  assert.deepEqual(view.linksByGroup.get(home.id), [site, other]);
  assert.deepEqual(view.pins, [site, other]);
  assert.equal(site.group, home.id);
});

test("moving a group changes its section and column without rewriting links", () => {
  const { library, home, work, site } = fixture();
  moveOnBoard(library, work.id, home);
  assert.equal(work.space, home.space);
  assert.equal(work.side, home.side);
  assert.equal(site.group, work.id);
  assert.deepEqual(
    buildBoard(library, 2, "", false).columns[0].map((row) => row.group),
    [work, home],
  );
});
