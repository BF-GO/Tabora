import { chromium } from "playwright-core";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const dir = resolve(".output/chrome-mv3");
const context = await chromium.launchPersistentContext("", {
  executablePath: process.env.CHROME_BIN || chromium.executablePath(),
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
context.setDefaultTimeout(8000);
try {
  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent("serviceworker"));
  const url = new URL("newtab.html", worker.url()).href;
  const page = await context.newPage();
  const other = await context.newPage();
  await page.addInitScript(() => {
    window.encodes = 0;
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.encodes++;
      return toBlob.apply(this, args);
    };
  });
  await page.goto(url);
  await other.goto(url);
  const open = async () => {
    await page.getByTitle("Настроить вид").click();
    await page.getByRole("button", { name: "Фон", exact: true }).click();
  };
  const save = async () => {
    await page.locator("dialog .main").click();
    await page.locator("dialog").waitFor({ state: "hidden" });
  };
  const read = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open("dashboard");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const get = (key) =>
        new Promise((resolve, reject) => {
          const req = db.transaction("library").objectStore("library").get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      const [library, wallpaper] = await Promise.all([
        get("data"),
        get("wallpaper"),
      ]);
      db.close();
      const photo = wallpaper?.photo;
      if (photo) {
        const image = await createImageBitmap(photo);
        wallpaper.photo = {
          width: image.width,
          height: image.height,
          size: photo.size,
          type: photo.type,
        };
        image.close();
      }
      return { library, wallpaper };
    });
  const css = (tab, name, expected) =>
    tab.waitForFunction(
      ([name, expected]) =>
        document.body.style.getPropertyValue(name) === expected,
      [name, expected],
    );
  await page.locator(".template").click();
  await save();
  await page.locator("#board section").first().waitFor();
  const before = await read();
  const preset = (id) => page.locator(`.presets [data-preset="${id}"]`);
  const randomPage = page.getByRole("button", {
    name: "Случайный цвет страницы",
  });
  const randomPanel = page.getByRole("button", {
    name: "Случайный цвет групп",
  });
  const backgroundImage = (tab) =>
    tab.evaluate(
      () => getComputedStyle(document.body, "::before").backgroundImage,
    );

  await open();
  const tiles = page.locator(".presets button");
  assert.equal(await tiles.count(), 7);
  const images = new Set();
  for (const tile of (await tiles.all()).slice(1)) {
    await tile.click();
    assert.equal(await tile.getAttribute("aria-pressed"), "true");
    const image = await backgroundImage(page);
    assert.match(image, /gradient/);
    assert.equal(
      image,
      await page
        .locator(".wallpaper-preview")
        .evaluate((el) => getComputedStyle(el).backgroundImage),
    );
    images.add(image);
  }
  assert.equal(images.size, 6);
  await save();
  await other.waitForFunction(
    () => document.body.dataset.preset === "graphite",
  );
  assert.equal((await read()).wallpaper.mode, "graphite");
  await page.reload();
  await page.waitForFunction(() => document.body.dataset.preset === "graphite");
  const dark = await backgroundImage(page);
  await open();
  await randomPanel.click();
  assert.equal(await backgroundImage(page), dark);
  await randomPage.click();
  const color = page.getByLabel("Цвет страницы HEX");
  const first = await color.inputValue();
  await randomPage.click();
  assert.notEqual(await color.inputValue(), first);
  assert.equal(await preset("solid").getAttribute("aria-pressed"), "true");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.body.dataset.preset === "graphite");
  await page.getByTitle("Настроить вид").click();
  await page.check("[name=light]");
  await save();
  await page.locator("body.day").waitFor();
  assert.notEqual(await backgroundImage(page), dark);
  await open();
  await randomPage.click();
  const hex = await color.inputValue();
  assert.ok(
    hex
      .slice(1)
      .match(/../g)
      .every((pair) => parseInt(pair, 16) >= 218),
  );
  await save();
  await css(other, "--wallpaper-color", hex.toLowerCase());
  await page.reload();
  await css(page, "--wallpaper-color", hex.toLowerCase());
  await page.getByTitle("Настроить вид").click();
  await page.uncheck("[name=light]");
  await save();
  await open();
  await page.getByText("Сбросить фон").click();
  await save();
  const restored = await read();
  assert.equal(restored.wallpaper, undefined);
  assert.deepEqual(restored.library.links, before.library.links);
  console.log(
    "PASS six gradients, both themes, random colours, persistence and cancel",
  );
  await open();
  await page.getByLabel("Цвет страницы HEX").fill("#142536");
  await page.getByLabel("Фон групп HEX").fill("254769");
  await page.getByRole("slider", { name: "Прозрачность групп" }).fill("42");
  await css(page, "--group-opacity", "58%");
  await css(page, "--wallpaper-color", "#142536");
  assert.match(
    await page
      .locator("#board section")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    /0\.58/,
  );
  await page.keyboard.press("Escape");
  await css(page, "--wallpaper-color", "");
  assert.deepEqual(await read(), restored);
  await open();
  await page.getByLabel("Цвет страницы HEX").fill("#243658");
  await save();
  await css(other, "--wallpaper-color", "#243658");
  await open();
  const file = page.locator(".wallpaper input[type=file]");
  await file.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("broken"),
  });
  await page.locator(".wallpaper [role=alert]").waitFor();

  // Генерируем большой тестовый снимок в памяти, без доступа к файлам пользователя.
  const sourceBytes = await file.evaluate(async (input) => {
    const canvas = document.createElement("canvas");
    canvas.width = 3840;
    canvas.height = 2160;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 3200, 2100);
    gradient.addColorStop(0, "#de985c");
    gradient.addColorStop(1, "#39175c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 3840, 2160);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    window.encodes = 0;
    const files = new DataTransfer();
    files.items.add(new File([blob], "test.png", { type: blob.type }));
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return blob.size;
  });
  await page.getByText("Убрать фото").waitFor();
  const photoUrl = () =>
    page.evaluate(() =>
      document.body.style.getPropertyValue("--wallpaper-photo"),
    );
  const initial = await photoUrl();
  assert.match(initial, /blob:/);
  const background = await page.evaluate(
    () => getComputedStyle(document.body, "::before").backgroundImage,
  );
  assert.match(background, /blob:/);
  await page.getByRole("slider", { name: "Затемнение" }).fill("40");
  await page.getByRole("slider", { name: "Прозрачность групп" }).fill("25");
  assert.equal(await photoUrl(), initial);
  await save();
  assert.equal(await page.evaluate(() => window.encodes), 1);
  await other.waitForFunction(() =>
    document.body.style.getPropertyValue("--wallpaper-photo").includes("blob:"),
  );
  const after = await read();
  assert.deepEqual(restored.library, after.library);
  const { photo } = after.wallpaper;
  console.log("PNG bytes", sourceBytes, "saved", photo);
  assert.equal(photo.width, 2560);
  assert.equal(photo.height, 1440);
  assert.equal(photo.type, "image/webp");
  assert.ok(photo.size < sourceBytes);
  await page.reload();
  await css(page, "--wallpaper-dim", "40%");
  await css(page, "--group-opacity", "75%");
  assert.match(await photoUrl(), /blob:/);
  assert.equal(await page.evaluate(() => window.encodes), 0);
  await open();
  await preset("aurora").click();
  await save();
  await css(other, "--wallpaper-photo", "");
  assert.deepEqual((await read()).wallpaper.photo, photo);
  await open();
  await page.getByText("Вернуть фото").click();
  await save();
  assert.match(await photoUrl(), /blob:/);
  assert.equal(await page.evaluate(() => window.encodes), 0);
  await open();
  await page.getByText("Убрать фото").click();
  await css(page, "--wallpaper-photo", "");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() =>
    document.body.style.getPropertyValue("--wallpaper-photo").includes("blob:"),
  );
  await open();
  await page.getByText("Сбросить фон").click();
  await save();
  await css(other, "--wallpaper-photo", "");
  assert.deepEqual(await read(), restored);
  console.log(
    "PASS preview, cancel, storage, compression, reload, second tab and reset",
  );
} finally {
  await context.close();
}
