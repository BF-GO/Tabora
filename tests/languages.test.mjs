import test from "node:test";
import assert from "node:assert/strict";
import { language, setLanguage, t, syncErrorText } from "../lib/i18n/index.ts";
import { blank, setSpaceName, spaces, uid } from "../lib/model.ts";
import { preferencesChanged } from "../entrypoints/newtab/dialogs/edit.ts";

test("Russian footer counts use the correct noun forms", () => {
  assert.equal(t.counts(1, 2), "1 группа · 2 ссылки");
  assert.equal(t.counts(3, 11), "3 группы · 11 ссылок");
  assert.equal(t.counts(12, 21), "12 групп · 21 ссылка");
});

test("default section names follow the language, custom names do not", () => {
  const library = blank();
  setSpaceName(library, 1, "Мои проекты");
  setSpaceName(library, uid(), "Lomat");
  const error = t.incomplete;
  try {
    setLanguage("fi");
    assert.deepEqual(
      spaces(library).map((s) => s.name),
      ["Мои проекты", "Omat", "Lomat"],
    );
    assert.equal(syncErrorText(error), t.incomplete);
    assert.equal(t.counts(1, 2), "1 ryhmä · 2 linkkiä");
    assert.throws(
      () => setSpaceName(library, uid(), "Kaikki sivustot"),
      /Samanniminen/,
    );
    setLanguage("en");
    assert.equal(t.counts(2, 1), "2 groups · 1 link");
    assert.equal(spaces(library)[1].name, "Personal");
    setLanguage("unknown");
    assert.equal(language, "ru");
  } finally {
    setLanguage("ru");
  }
});

test("changing only the local language leaves synced preferences untouched", () => {
  const fields = new FormData();
  fields.set("columns", "2");
  fields.set("show", "on");
  fields.set("language", "fi");
  assert.equal(preferencesChanged(fields, blank().prefs), false);
  fields.set("newTab", "on");
  assert.equal(preferencesChanged(fields, blank().prefs), true);
});
