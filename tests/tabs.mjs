import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
const dir = mkdtempSync(resolve(process.env.TEST_DIR || tmpdir(), "tabs-"));
cpSync(resolve(".output/chrome-mv3"), dir, { recursive: true });
const manifest = JSON.parse(readFileSync(dir + "/manifest.json", "utf8"));
assert.ok(
  manifest.optional_permissions.includes("tabs") &&
    !manifest.permissions.includes("tabs"),
);
manifest.optional_permissions = manifest.optional_permissions.filter(
  (p) => p !== "tabs",
);
manifest.permissions.push("tabs");
writeFileSync(dir + "/manifest.json", JSON.stringify(manifest));
const server = createServer((req, res) => res.end("test"));
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + server.address().port + "/project?id=1#box";
const ctx = await chromium.launchPersistentContext("", {
  headless: true,
  executablePath: process.env.CHROME_BIN || chromium.executablePath(),
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
try {
  const p = await ctx.newPage();
  const sw =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 6000 }));
  p.setDefaultTimeout(5000);
  await p.goto(new URL("/newtab.html", sw.url()).href);
  await p.getByText("Создать группу", { exact: true }).click();
  await p.fill("input[name=name]", "Тест");
  await p.click("dialog .main");
  await p.locator('section [title="Добавить ссылку"]').first().click();
  await p.fill("input[name=name]", "Test");
  await p.fill("input[name=url]", url);
  await p.check("input[name=pin]");
  await p.click("dialog .main");
  const a = p.locator(".link");
  await a.waitFor();
  const other = await p.evaluate(
    async (url) => (await chrome.windows.create({ url, focused: false })).id,
    url,
  );
  await p.bringToFront();
  await p.locator(".link[data-open]").waitFor();
  await p.locator(".pin[data-open]").hover();
  await p.getByText("● Уже открыто").waitFor();
  const count = () =>
    p.evaluate(
      async (url) =>
        (await chrome.tabs.query({})).filter((t) => t.url === url).length,
      url,
    );
  await a.click();
  await p.waitForFunction(
    async (id) => (await chrome.windows.getLastFocused()).id === id,
    other,
    { timeout: 3000 },
  );
  assert.equal(await count(), 1);
  await p.bringToFront();
  await p.evaluate((id) => chrome.windows.remove(id), other);
  await p.locator(".link[data-open]").waitFor({ state: "detached" });
  await p.evaluate(
    (url) => chrome.tabs.create({ url: url + "2", active: false }),
    url,
  );
  const dashboard = p.url();
  const ids = () =>
    sw.evaluate(async () =>
      (await chrome.tabs.query({})).map((t) => t.id).sort(),
    );
  const before = await ids();
  await a.click();
  await p.waitForURL(url);
  assert.deepEqual(await ids(), before);
  const target = await ctx.newPage();
  await target.goto(url);
  await p.goto(dashboard);
  await p.bringToFront();
  await p.locator(".pin[data-open]").waitFor();
  await p.locator(".pin").click();
  await p.waitForFunction(
    async (url) =>
      (await chrome.tabs.query({ active: true })).some((t) => t.url === url),
    url,
  );
  assert.equal(await count(), 1);
  await p.bringToFront();
  await a.click({ modifiers: ["Control"] });
  await p.waitForFunction(
    async (url) =>
      (await chrome.tabs.query({})).filter((t) => t.url === url).length === 2,
    url,
  );
  await a.click({ button: "middle" });
  await p.waitForFunction(
    async (url) =>
      (await chrome.tabs.query({})).filter((t) => t.url === url).length === 3,
    url,
  );
  console.log(
    "PASS exact URL, other window, pins, indicators, Ctrl and middle click",
  );
} finally {
  await ctx.close();
  server.close();
}
