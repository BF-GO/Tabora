import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { cpSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import assert from "node:assert/strict";
// Даём разрешение только временной копии в тестовом профиле.
const dir = mkdtempSync(resolve(process.env.TEST_DIR || tmpdir(), "visits-"));
cpSync(resolve(".output/chrome-mv3"), dir, { recursive: true });
const manifest = JSON.parse(readFileSync(dir + "/manifest.json", "utf8"));
assert.ok(
  manifest.optional_permissions.includes("history") &&
    !manifest.permissions.includes("history"),
);
manifest.optional_permissions = manifest.optional_permissions.filter(
  (p) => p !== "history",
);
manifest.permissions.push("history");
writeFileSync(dir + "/manifest.json", JSON.stringify(manifest));
const ctx = await chromium.launchPersistentContext("", {
  headless: true,
  executablePath: process.env.CHROME_BIN || chromium.executablePath(),
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  viewport: { width: 1440, height: 800 },
});
try {
  const p = await ctx.newPage();
  const sw =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 6000 }));
  p.setDefaultTimeout(5000);
  await p.goto(new URL("/newtab.html", sw.url()).href);
  await p.evaluate(() => {
    const get = chrome.history.getVisits.bind(chrome.history);
    window.times = [];
    chrome.history.getVisits = async (arg) => {
      const t = performance.now();
      const list = await get(arg);
      window.times.push(performance.now() - t);
      return list;
    };
  });
  await p.locator(".template").click();
  // После закрытия диалога под кнопкой может оказаться ссылка.
  await p.mouse.move(1, 1);
  await p.locator("dialog .main").press("Enter");
  const pin = p.locator(".pin").first(),
    link = p.locator(".link").first();
  await pin.waitFor();
  const url = await pin.getAttribute("href");
  await p.evaluate((url) => chrome.history.addUrl({ url }), url);
  for (let i = 0; i < 8; i++) await p.locator(".link").nth(i).hover();
  await p.mouse.move(1, 1);
  await p.waitForTimeout(380);
  assert.equal(await p.evaluate(() => window.times.length), 0);
  await pin.hover();
  const tip = p.getByRole("tooltip");
  await tip.waitFor();
  assert.match(await tip.innerText(), /Сегодня в/);
  assert.equal(await p.evaluate(() => window.times.length), 1);
  if (process.env.VISIT_IMAGE)
    await p.screenshot({
      path: process.env.VISIT_IMAGE,
      clip: { x: 135, y: 53, width: 470, height: 204 },
    });
  await link.hover();
  await tip.waitFor();
  assert.match(await tip.innerText(), /В истории нет этой страницы/);
  await p.keyboard.press("Escape");
  await tip.waitFor({ state: "hidden" });
  for (let i = 0; i < 8; i++) {
    await p
      .locator(".link")
      .nth(i + 2)
      .hover();
    await tip.waitFor();
  }
  console.log("10 hover lookups in ms:", await p.evaluate(() => window.times));
} finally {
  await ctx.close();
}
