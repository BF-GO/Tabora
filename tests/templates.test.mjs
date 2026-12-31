import test from "node:test";
import assert from "node:assert/strict";
import { brandFor } from "../lib/brands.ts";
import { setLanguage } from "../lib/i18n/index.ts";
import { blank, schema } from "../lib/model.ts";
import { template } from "../lib/templates.ts";
import { buildBoard } from "../entrypoints/newtab/layout.ts";
import { prepareEdit } from "../entrypoints/newtab/dialogs/edit.ts";

test("the starter file contains the same twelve public sites in each language", () => {
  const urls = template("starter").links.map((link) => link.u);
  assert.equal(new Set(urls).size, 12);
  for (const url of urls) {
    const site = new URL(url);
    assert.equal(site.protocol, "https:");
    assert.equal(site.search + site.hash + site.username + site.password, "");
    assert.ok(brandFor("", url), url);
  }

  try {
    for (const [language, firstGroup] of [
      ["ru", "Рабочий день"],
      ["en", "Workday"],
      ["fi", "Työpäivä"],
    ]) {
      setLanguage(language);
      const data = schema.parse(
        JSON.parse(JSON.stringify(template("starter"))),
      );
      assert.equal(data.groups.length, 4);
      assert.equal(data.groups[0].name, firstGroup);
      assert.deepEqual(
        data.links.map((link) => link.u),
        urls,
      );
      assert.deepEqual(
        data.links.filter((link) => link.pin !== null).map((link) => link.pin),
        [0, 1, 2, 3],
      );
      assert.equal(template("extended").links.length, 80);
    }
  } finally {
    setLanguage("ru");
  }
});

test("choosing starter groups keeps the current layout even in an empty library", () => {
  const target = blank();
  const data = template("starter");
  const edit = prepareEdit(
    { kind: "import", data, keepPreferences: true },
    new FormData(),
    buildBoard(target, 0, "", false),
    [data.groups[2].id],
  );
  target.prefs.columns = 3;
  target.prefs.light = true;
  const before = { ...target.prefs };
  edit.apply(target);
  assert.equal(edit.saveBackup, true);
  assert.deepEqual(target.prefs, before);
  assert.equal(target.groups.length, 1);
  assert.equal(target.groups[0].space, 2);
  assert.equal(target.links.length, 3);
  assert.ok(target.links.every((link) => link.group === target.groups[0].id));
  schema.parse(target);
});
