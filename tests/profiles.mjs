// Переносим данные storage.sync между временными профилями без входа в аккаунт.
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import assert from "node:assert/strict";
import { unpack, bytes } from "../lib/codec.ts";
import { blank, append, makeGroup, makeLink } from "../lib/model.ts";
const base = mkdtempSync(
  resolve(process.env.TEST_DIR || tmpdir(), "links-02-"),
);
const dir = resolve(".output/chrome-mv3");
const manifest = JSON.parse(readFileSync(dir + "/manifest.json", "utf8"));
assert.deepEqual(manifest.permissions, ["storage", "activeTab"]);
assert.ok(!manifest.host_permissions);
const id = createHash("sha256")
  .update(Buffer.from(manifest.key, "base64"))
  .digest("hex")
  .slice(0, 32)
  .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
const contexts = [];
async function launch(name, source = dir) {
  const c = await chromium.launchPersistentContext(resolve(base, name), {
    headless: true,
    executablePath: process.env.CHROME_BIN || chromium.executablePath(),
    args: [
      "--disable-extensions-except=" + source,
      "--load-extension=" + source,
    ],
  });
  contexts.push(c);
  const p = await c.newPage();
  p.setDefaultTimeout(10000);
  p.on("pageerror", (err) => console.error(err));
  await p.goto("chrome-extension://" + id + "/newtab.html");
  await p.locator("header").waitFor();
  return p;
}
async function raw(p) {
  return p.evaluate(() => chrome.storage.sync.get(null));
}
async function check(p) {
  await p.evaluate(() => chrome.runtime.sendMessage({ type: "sync" }));
  const status = await p.evaluate(
    async () => await chrome.storage.local.get(["syncInfo", "dirty"]),
  );
  assert.ok(!status.syncInfo?.error, status.syncInfo?.error);
  return status;
}
async function relay(from, to) {
  const copy = await raw(from);
  await to.evaluate((data) => chrome.storage.sync.set(data), copy);
}
async function importData(p, data) {
  await p.locator('[title="Настроить вид"]').click();
  await p.locator('input[type=file][accept*=".json"]').setInputFiles({
    name: "links.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await p.getByText("Выбери группы").waitFor();
  await p.click("dialog .main");
  await p.locator("dialog").waitFor({ state: "hidden" });
}
try {
  if (process.env.OLD_BUILD) {
    const path = resolve(base, "installed");
    cpSync(resolve(process.env.OLD_BUILD), path, { recursive: true });
    const old = await launch("migration", path);
    await old.locator(".template").click();
    await old.click("dialog .main");
    await old.locator(".link").first().waitFor();
    const settings = await old.context().newPage();
    await settings.goto("chrome://extensions/");
    const toggle = settings.locator("#devMode");
    if (
      (await toggle.getAttribute("aria-pressed")) !== "true" &&
      (await toggle.getAttribute("aria-checked")) !== "true"
    )
      await toggle.click();
    cpSync(dir, path, { recursive: true });
    const item = settings.locator("extensions-item#" + id);

    await item.locator("#dev-reload-button").click({ timeout: 4000 });
    await item
      .getByText(manifest.version, { exact: false })
      .first()
      .waitFor({ timeout: 4000 });
    const migrated = await old.context().newPage();
    migrated.setDefaultTimeout(5000);
    await migrated.goto("chrome-extension://" + id + "/newtab.html");
    await migrated.locator(".link").first().waitFor();
    assert.equal(await migrated.locator(".link").count(), 80);
    console.log(
      "Version",
      await migrated.evaluate(() => chrome.runtime.getManifest().version),
      await check(migrated),
    );
    await migrated.waitForFunction(() =>
      document.querySelector(".local")?.title.includes("100 КБ"),
    );
    await check(migrated);
    assert.equal((await unpack(await raw(migrated))).library.links.length, 80);
    await migrated.context().close();
    console.log("PASS upgrade keeps library and ID");
  }
  const a = await launch("a"),
    b = await launch("b");
  const d = blank();
  for (let n = 0; n < 20; n++) {
    const g = makeGroup("Проект " + n);
    append(
      d,
      g,
      Array.from({ length: 25 }, (_, i) =>
        makeLink(
          g.id,
          "Сервис " + i,
          "https://example.org/" + n + "/" + i + "?id=" + crypto.randomUUID(),
        ),
      ),
    );
  }
  await importData(a, d);
  await a.waitForFunction(
    async () => !!(await chrome.storage.sync.get("links2:meta"))["links2:meta"],
  );
  const state = await check(a);
  assert.equal(state.syncInfo.used, bytes(await raw(a)));
  console.log("500 links, reported by browser", state.syncInfo.used);
  await relay(a, b);
  await b.waitForFunction(
    () => document.querySelectorAll(".link").length === 500,
  );
  await a.locator(".title").first().click();
  await a.waitForSelector(".fold");
  await b.locator(".title").nth(1).click();
  await b.waitForSelector(".fold");
  await check(a);
  await check(b);
  await relay(b, a);
  await a.waitForFunction(
    () => document.querySelectorAll(".fold").length === 2,
  );
  await check(a);
  await relay(a, b);
  await b.waitForFunction(
    () => document.querySelectorAll(".fold").length === 2,
  );
  await b.context().close();
  const restarted = await launch("b");
  assert.equal(await restarted.locator(".fold").count(), 2);
  console.log("PASS two profiles, independent edits, restart");
  const saved = await raw(a);
  const extra = blank(),
    g = makeGroup("Переполнение");
  append(
    extra,
    g,
    Array.from({ length: 60 }, (_, i) =>
      makeLink(
        g.id,
        "Длинная " + i,
        "https://example.net/" + randomBytes(1800).toString("hex"),
      ),
    ),
  );
  await importData(a, extra);
  await a.locator(".sync-warning").waitFor();
  assert.equal((await check(a)).syncInfo.overflow, true);
  assert.deepEqual(await raw(a), saved);
  await a.reload();
  await a.getByText("Длинная 59", { exact: true }).waitFor();
  await a
    .locator("section")
    .filter({ hasText: "Переполнение" })
    .getByTitle("Настроить группу")
    .click();
  a.once("dialog", (dlg) => dlg.accept());
  await a.getByText("Удалить", { exact: true }).click();
  await a.locator(".sync-warning").waitFor({ state: "hidden" });
  const result = await check(a);
  assert.equal(result.dirty, false);
  const restored = (await unpack(await raw(a))).library;
  assert.equal(restored.links.filter((l) => !l.deleted).length, 500);
  console.log(
    "PASS oversized update stays local, survives reload and resumes after shrinking",
  );
} finally {
  await Promise.all(contexts.map((c) => c.close()));
}
