import test from "node:test";
import assert from "node:assert/strict";
import { append, blank, makeGroup, makeLink, schema } from "../lib/model.ts";
import { buildBoard } from "../entrypoints/newtab/layout.ts";
import {
  prepareEdit,
  prepareRemoval,
} from "../entrypoints/newtab/dialogs/edit.ts";

function form(values) {
  const fields = new FormData();
  for (const [name, value] of Object.entries(values)) fields.set(name, value);
  return fields;
}

test("editing a link preserves its ID, pin order and unrelated changes", () => {
  const library = blank();
  const group = makeGroup("Группа");
  const link = makeLink(group.id, "Сайт", "site.example");
  link.pin = 0;
  append(library, group, [link]);
  const edit = prepareEdit(
    { kind: "link", group, link },
    form({ name: " Сайт 2 ", url: "new.example", group: group.id, pin: "on" }),
    buildBoard(library, 1, "", false),
    [],
  );
  const fresh = structuredClone(library);
  fresh.prefs.light = true;
  edit.apply(fresh);
  assert.equal(fresh.links.length, 1);
  assert.equal(fresh.links[0].id, link.id);
  assert.equal(fresh.links[0].n, "Сайт 2");
  assert.equal(fresh.links[0].u, "https://new.example/");
  assert.equal(fresh.links[0].pin, 0);
  assert.equal(fresh.prefs.light, true);
  schema.parse(fresh);
});

test("a stale editor cannot recreate a deleted link", () => {
  const library = blank();
  const group = makeGroup("Группа");
  const link = makeLink(group.id, "Сайт", "site.example");
  append(library, group, [link]);
  const edit = prepareEdit(
    { kind: "link", group, link },
    form({ name: "Сайт", url: link.u, group: group.id }),
    buildBoard(library, 0, "", false),
    [],
  );
  const fresh = structuredClone(library);
  fresh.links[0].deleted = true;
  assert.throws(() => edit.apply(fresh), /Ссылка больше недоступна/);
  assert.equal(fresh.links[0].deleted, true);
});

test("the first link in a new section creates a group there and opens the pin bar", () => {
  const library = blank();
  library.prefs.show = false;
  const edit = prepareEdit(
    { kind: "link" },
    form({ name: "Почта", url: "mail.example", newGroup: "Дом", pin: "on" }),
    buildBoard(library, 2, "", false),
    [],
  );
  edit.apply(library);
  assert.equal(library.groups[0].space, 2);
  assert.equal(library.links[0].group, library.groups[0].id);
  assert.equal(library.prefs.show, true);
  assert.equal(edit.select, 2);
  schema.parse(library);
});

test("partial import copies only chosen groups and requests a backup", () => {
  const source = blank();
  for (const name of ["one", "two"]) {
    const group = makeGroup(name);
    append(source, group, [makeLink(group.id, name, name + ".example")]);
  }
  const target = blank();
  const selected = source.groups[1];
  const edit = prepareEdit(
    { kind: "import", data: source },
    new FormData(),
    buildBoard(target, 0, "", false),
    [selected.id],
  );
  assert.equal(edit.saveBackup, true);
  edit.apply(target);
  assert.deepEqual(
    target.links.map((link) => link.n),
    ["two"],
  );
  assert.notEqual(target.groups[0].id, selected.id);
  assert.equal(target.links[0].group, target.groups[0].id);
  assert.equal(source.groups.length, 2);
  schema.parse(target);
});

test("undo restores the removed group without overwriting later edits", () => {
  const library = blank();
  const work = makeGroup("Проекты");
  const site = makeLink(work.id, "Сайт", "work.example");
  const alreadyRemoved = makeLink(work.id, "Старая ссылка", "old.example");
  alreadyRemoved.deleted = true;
  append(library, work, [site, alreadyRemoved]);
  const removal = prepareRemoval(buildBoard(library, 0, "", false), work);
  removal.apply(library);
  assert.equal(work.deleted, true);
  assert.equal(site.deleted, true);
  schema.parse(library);

  const other = makeGroup("Дом");
  const addedLater = makeLink(other.id, "Почта", "mail.example");
  append(library, other, [addedLater]);
  library.prefs.light = true;
  removal.restore(library);
  schema.parse(library);
  assert.equal(work.deleted, false);
  assert.equal(site.deleted, false);
  assert.equal(alreadyRemoved.deleted, true);
  assert.equal(library.prefs.light, true);
  assert.deepEqual(
    library.links.filter((link) => !link.deleted),
    [site, addedLater],
  );
});

test("removing one link keeps its group and its neighbors", () => {
  const library = blank();
  const group = makeGroup("Проекты");
  const first = makeLink(group.id, "Один", "one.example");
  const second = makeLink(group.id, "Два", "two.example");
  append(library, group, [first, second]);
  const removal = prepareRemoval(
    buildBoard(library, 0, "", false),
    group,
    first,
  );
  removal.apply(library);
  assert.equal(first.deleted, true);
  assert.ok(!second.deleted && !group.deleted);
  second.n = "Обновлено в соседней вкладке";
  removal.restore(library);
  assert.equal(first.deleted, false);
  assert.equal(second.n, "Обновлено в соседней вкладке");
});
