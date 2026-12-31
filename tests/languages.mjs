import { chromium } from "playwright-core";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const dir = resolve(".output/chrome-mv3");
const context = await chromium.launchPersistentContext("", {
  executablePath: process.env.CHROME_BIN || chromium.executablePath(),
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
context.setDefaultTimeout(6000);
try {
  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent("serviceworker"));
  const open = async (file) => {
    const page = await context.newPage();
    await page.goto(new URL(file, worker.url()).href);
    return page;
  };
  const page = await open("newtab.html");
  const second = await open("newtab.html");
  const popup = await open("popup.html");
  const save = () => page.locator("dialog .main").click();
  const settings = () => page.locator(".tools > button.icon").last().click();
  const waitForLanguage = (tab, code) =>
    tab.waitForFunction((code) => document.documentElement.lang === code, code);
  const switchTo = async (code) => {
    await settings();
    await page.selectOption("select[name=language]", code);
    await save();
    await page.locator("dialog").waitFor({ state: "hidden" });
    await Promise.all(
      [page, second, popup].map((tab) => waitForLanguage(tab, code)),
    );
  };
  const checkWidth = async () => {
    const overflow = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "dialog, .categories, .site-sets button, dialog button, .flyout button",
        ),
      ]
        .filter(
          (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1,
        )
        .map((el) => el.innerText.slice(0, 55)),
    );
    assert.deepEqual(overflow, []);
  };
  await page.getByText("Все сайты", { exact: true }).waitFor();
  await settings();
  await page.selectOption("select[name=language]", "fi");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("html").getAttribute("lang"), "ru");

  for (const [code, all, work, saveLink, title, projects] of [
    ["en", "All sites", "Work", "Save link", "Save to Tabora", "Projects"],
    [
      "fi",
      "Kaikki sivustot",
      "Työ",
      "Tallenna linkki",
      "Tallenna Taboraan",
      "Projektit",
    ],
  ]) {
    await switchTo(code);
    await second.getByText(all, { exact: true }).waitFor();
    await page.getByText(work, { exact: true }).waitFor();
    await popup.getByRole("button", { name: saveLink }).waitFor();
    assert.equal(await popup.title(), title);
    await page.reload();
    await page.getByText(all, { exact: true }).waitFor();
    await page.setViewportSize({ width: 360, height: 720 });
    await checkWidth();
    await settings();
    assert.equal(await page.inputValue("[name=language]"), code);
    for (const tab of await page.locator(".categories button").all()) {
      await tab.click();
      await checkWidth();
      const text = await page.locator("dialog").innerText();
      assert.doesNotMatch(text.replace("Русский", ""), /[а-яё]/iu);
    }
    await page.keyboard.press("Escape");
    await page.click("#add");
    await checkWidth();
    await page.locator(".flyout button").first().click();
    await page.fill("[name=name]", "Test");
    await page.fill("[name=url]", "ftp://example.com");
    await save();
    assert.match(await page.getByRole("alert").innerText(), /HTTPS/);
    assert.doesNotMatch(await page.locator("dialog").innerText(), /[а-яё]/iu);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /12 (sites|sivustoa)/ }).click();
    await page
      .getByText(code === "en" ? "Workday" : "Työpäivä", { exact: false })
      .waitFor();
    assert.equal(await page.locator("dialog .scroll label").count(), 4);
    assert.doesNotMatch(await page.locator("dialog").innerText(), /[а-яё]/iu);
    await page.keyboard.press("Escape");
    await page.locator(".template").click();
    await page.getByText(projects, { exact: false }).first().waitFor();
    assert.doesNotMatch(await page.locator("dialog").innerText(), /[а-яё]/iu);
    if (code === "en") await page.keyboard.press("Escape");
    else await save();
  }
  await page.locator(".link").first().waitFor();
  const library = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open("dashboard");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const request = db
        .transaction("library")
        .objectStore("library")
        .get("data");
      db.close();
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  const before = await library();
  await page.setViewportSize({ width: 1100, height: 720 });
  for (const [code, edit] of [
    ["fi", "Muokkaa linkkejä"],
    ["en", "Edit links"],
    ["ru", "Редактировать ссылки"],
  ]) {
    if (code !== "fi") await switchTo(code);
    const footer = page.locator("footer");
    assert.deepEqual(await footer.locator("kbd").allTextContents(), [
      "/",
      "Alt",
    ]);
    await page.getByRole("button", { name: edit, exact: true }).click();
    assert.equal(await footer.locator("kbd").innerText(), "Esc");
    await page.keyboard.press("Escape");
  }
  assert.equal(before.links.length, 80);
  assert.deepEqual(await library(), before);
  await page.getByText("Работа", { exact: true }).waitFor();
  await page.getByText("Projektit", { exact: true }).waitFor();
  console.log(
    "PASS languages, settings, popup, narrow layout, unchanged library",
  );
} finally {
  await context.close();
}
