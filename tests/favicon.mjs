import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, resolve } from "node:path";
import { chromium } from "playwright-core";

// Даже с разрешениями у временной копии обе настройки должны быть выключены.
const dir = mkdtempSync(resolve(tmpdir(), "tabora-icons-"));
let ctx;
try {
  cpSync(resolve(".output/chrome-mv3"), dir, { recursive: true });
  const file = resolve(dir, "manifest.json");
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(manifest.optional_permissions.includes("favicon"));
  assert.ok(!manifest.permissions.includes("favicon"));
  assert.deepEqual(manifest.optional_host_permissions, ["https://*/*"]);
  assert.ok(!manifest.host_permissions?.length);
  manifest.permissions.push("favicon");
  manifest.optional_permissions = manifest.optional_permissions.filter(
    (p) => p !== "favicon",
  );
  manifest.host_permissions = manifest.optional_host_permissions;
  delete manifest.optional_host_permissions;
  writeFileSync(file, JSON.stringify(manifest));

  ctx = await chromium.launchPersistentContext("", {
    headless: true,
    executablePath: process.env.CHROME_BIN || chromium.executablePath(),
    args: [
      "--disable-extensions-except=" + dir,
      "--load-extension=" + dir,
      "--host-resolver-rules=MAP * ~NOTFOUND",
    ],
  });
  const origin = "https://icon-smoke.example.org";
  const page = await ctx.newPage();
  // Проверяем реальный _favicon Chromium. Для HTTPS подменяем только ответ сайта.
  await page.addInitScript(() => {
    const internalFetch = window.fetch;
    window.fetch = (url, options) => {
      if (!url.startsWith("https:")) return internalFetch(url, options);
      const requests = JSON.parse(
        sessionStorage.getItem("mockRequests") || "[]",
      );
      requests.push([
        url,
        options.credentials,
        options.referrerPolicy,
        options.redirect,
      ]);
      sessionStorage.setItem("mockRequests", JSON.stringify(requests));
      return internalFetch("/icons/48.png");
    };
  });
  const requests = () =>
    page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("mockRequests") || "[]"),
    );
  page.setDefaultTimeout(5000);
  const sw =
    ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  await page.goto(new URL("/newtab.html", sw.url()).href);
  const save = () => page.locator("dialog .main").click();
  const link = page.locator("a.link");
  const pin = page.locator("a.pin");
  await page.getByText("Создать группу", { exact: true }).click();
  await page.fill("input[name=name]", "Тест");
  await save();
  await page.locator('section [title="Добавить ссылку"]').first().click();
  await page.fill("input[name=name]", "Q314159");
  await page.fill("input[name=url]", origin + "/secret?q=token#fragment");
  await page.check("input[name=pin]");
  await save();
  await link.locator(".letter").waitFor();
  await pin.locator(".letter").waitFor();
  await page.getByTitle("Настройки").click();
  await page.getByRole("button", { name: "Значки", exact: true }).click();
  const toggle = (label) =>
    page
      .locator(".visit-setting")
      .filter({ hasText: label })
      .getByRole("button", { name: "Включить" });
  const browser = toggle("Значки из браузера");
  const site = toggle("Значки с сайтов");
  assert.ok((await browser.isVisible()) && (await site.isVisible()));
  assert.deepEqual(await requests(), []);
  await browser.click();
  await browser.waitFor({ state: "detached" });
  assert.deepEqual(await requests(), []);
  await site.click();
  await site.waitFor({ state: "detached" });
  await page.keyboard.press("Escape");
  const image = link.locator("img");
  await image.waitFor();
  const online = await image.getAttribute("src");
  assert.match(online, /^data:image\/png/);
  await page.reload();
  await pin.locator("img").waitFor();
  assert.equal(await image.getAttribute("src"), online);
  assert.deepEqual(await requests(), [
    [origin + "/favicon.ico", "omit", "no-referrer", "error"],
  ]);

  await link.click({ button: "right" });
  const upload = page.locator(".icon-upload");
  await upload.locator("input").setInputFiles(resolve(dir, "icons/16.png"));
  const reset = upload.getByRole("button", { name: "Сбросить", exact: true });
  await reset.waitFor();
  const local = await image.getAttribute("src");
  assert.match(local, /^data:image\/png/);
  assert.notEqual(local, online);
  await page.reload();
  assert.equal(await pin.locator("img").getAttribute("src"), local);
  await link.click({ button: "right" });
  await reset.click();
  await page.keyboard.press("Escape");
  assert.equal(await image.getAttribute("src"), online);
  assert.equal((await requests()).length, 1);
  console.log(
    "PASS explicit consent, globe fallback, private URL, favicon cache, local upload and reset",
  );
} finally {
  await ctx?.close();
  assert.equal(dirname(resolve(dir)), resolve(tmpdir()));
  assert.match(basename(dir), /^tabora-icons-[\w-]+$/);
  rmSync(dir, { recursive: true, force: true });
}
