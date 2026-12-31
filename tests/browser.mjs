import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import fs from "node:fs";
import { createHash } from "node:crypto";
const dir = resolve(".output/chrome-mv3");
const id = createHash("sha256")
  .update(
    Buffer.from(
      JSON.parse(fs.readFileSync(dir + "/manifest.json")).key,
      "base64",
    ),
  )
  .digest("hex")
  .slice(0, 32)
  .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
const root = "chrome-extension://" + id + "/";
const profile = process.env.TEST_PROFILE || "";
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROME_BIN || chromium.executablePath(),
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
  viewport: { width: 1440, height: 800 },
});
try {
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  p.setDefaultTimeout(4000);
  await p.goto("chrome://newtab/");
  if (!(await p.locator(".welcome").count())) await p.waitForTimeout(500);
  console.log(
    "newtab",
    await p.title(),
    await p.locator(".welcome").count(),
    id,
  );
  if (!(await p.locator(".welcome").count()))
    await p.goto(root + "newtab.html");
  const click = (label) =>
    p.getByRole("button", { name: label, exact: true }).first().click();
  const save = () => p.locator("dialog .main").click();
  await p.locator(".welcome").waitFor();
  await click("Стартовый набор · 12 сайтов");
  assert.equal(await p.locator("dialog .scroll input:checked").count(), 4);
  await p.keyboard.press("Escape");
  await p.locator(".welcome").waitFor();
  await p.locator(".template").click();
  await save();
  await p.locator(".link").first().waitFor();
  assert.equal(await p.locator(".link").count(), 80);
  await p.evaluate(() =>
    Promise.all(Array.from(document.images, (i) => i.decode())),
  );
  await p.waitForFunction(
    () =>
      document.querySelector(".local")?.title.includes("100 КБ") &&
      !document.querySelector(".local")?.title.includes("· 0 КБ"),
  );
  assert.equal(await p.title(), "Tabora");
  assert.equal(await p.locator(".link img").count(), 80);
  const chat = '.link[href="https://chatgpt.com/"]';
  const chatPin = '.pin[href="https://chatgpt.com/"]';
  for (const item of [chat, chatPin])
    assert.equal(
      await p.locator(item + " img").getAttribute("src"),
      "/sites/openai-icon.svg",
    );
  if (process.env.PREVIEW) await p.screenshot({ path: process.env.PREVIEW });
  console.log(
    "visible",
    await p.evaluate(
      () =>
        [...document.querySelectorAll(".link")].filter(
          (e) => e.getBoundingClientRect().bottom <= innerHeight,
        ).length,
    ),
  );
  await p.locator(".title").first().click();
  await p.waitForSelector(".fold");
  await p.keyboard.press("/");
  await p.keyboard.type("gitlab.com");
  assert.equal(await p.locator(".link").count(), 2);
  await p.keyboard.press("Escape");
  await p.locator(".title").first().click();
  await click("Добавить");
  await click("Группа");
  await p.fill("input[name=name]", "Тест");
  await save();
  await p
    .locator("section")
    .filter({ hasText: "Тест" })
    .getByTitle("Добавить ссылку")
    .click();
  await p.fill("input[name=name]", "Тестовая ссылка");
  await p.fill("input[name=url]", "example.com");
  await p.check("input[name=pin]");
  await save();
  await p.waitForSelector('.links [href="https://example.com/"]');
  const second = await context.newPage();
  await second.goto(root + "popup.html");
  await second.fill('input[placeholder="https://"]', "https://example.org");
  await second.fill('input[maxlength="240"]', "Из окна");
  await second.click("button.main");
  await p.waitForSelector('.links [href="https://example.org/"]');
  await p.reload();
  await p.waitForSelector('.links [href="https://example.org/"]');
  assert.equal(await p.locator(".link").count(), 82);
  await p
    .locator('.link[href="https://example.org/"]')
    .click({ button: "right" });
  await click("Удалить");
  await click("Отменить");
  await p.waitForSelector('.link[href="https://example.org/"]');
  await p.locator('[title="Настройки"]').click();
  await p.check("[name=small]");
  await save();
  await p.waitForSelector("body.small");
  await p.locator(".local").click();
  await p.locator("dialog progress").waitFor();
  await click("Проверить синхронизацию");
  await p.waitForFunction(() => document.querySelector("progress")?.value > 0);
  await p.keyboard.press("Escape");
  await p
    .locator('.link[href="https://example.com/"]')
    .dragTo(p.locator("section").nth(1));
  await p
    .locator("section")
    .nth(1)
    .locator('.link[href="https://example.com/"]')
    .waitFor();
  await p.setViewportSize({ width: 390, height: 700 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await p.setViewportSize({ width: 1440, height: 800 });
  await p.locator('[title="Настройки"]').click();
  await click("Данные");
  const event = p.waitForEvent("download");
  await click("Скачать JSON");
  const exported = JSON.parse(
    fs.readFileSync(await (await event).path(), "utf8"),
  );
  assert.equal(exported.links.length, 82);
  const sample = exported.links[0];
  exported.links = Array.from({ length: 1000 }, (_, i) => ({
    ...sample,
    id: "test-" + i,
    n: "Stress-" + i,
    u: "https://example.test/stress/" + i,
    order: i,
    group: exported.groups[i % 8].id,
    pin: null,
  }));
  await p.locator('input[type=file][accept*=".json"]').setInputFiles({
    name: "stress.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await p.getByText("Выбери группы").waitFor();
  await save();
  await p.getByText("Stress-999", { exact: true }).waitFor();
  assert.equal(await p.locator(".link").count(), 1082);
  await p.fill(".find input", "stress-999");
  assert.equal(await p.locator(".link").count(), 1);
  await p.keyboard.press("Escape");
  await click("Личное");
  await p.fill(".find input", "gitlab.com");
  assert.equal(await p.locator(".link").count(), 0);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(chatPin).count(), 0);
  await click("Создать раздел");
  await p.fill("input[name=name]", "Творчество");
  await save();
  await p.locator(".space.selected").getByText("Творчество").waitFor();
  await click("Создать группу");
  await p.fill("input[name=name]", "Студия");
  await save();
  await p.locator('section [title="Добавить ссылку"]').first().click();
  await p.fill("input[name=name]", "Чат ГПТ");
  await p.fill("input[name=url]", "dashboard.example.org");
  await p.locator(".brand-picker img[src='/sites/openai-icon.svg']").waitFor();
  await p.locator(".brand-picker>.normal").click();
  await p.getByLabel("Поиск значка").fill("github");
  await p.locator('.brand-list button[title="GitHub"]').click();
  await save();
  await p.locator(".link img[src='/sites/github-icon.svg']").waitFor();
  await p.reload();
  await click("Творчество");
  assert.equal(await p.locator(".link").count(), 1);
  assert.equal(
    await p.locator(".link img").getAttribute("src"),
    "/sites/github-icon.svg",
  );
  await p.locator(".selected .icon").click();
  await p.fill("input[name=name]", "Студии");
  await save();
  await p.getByText("Студии", { exact: true }).waitFor();
  await p.locator(".selected .icon").click();
  await p.locator("summary").click();
  p.once("dialog", (d) => d.accept());
  await click("Перенести группы и удалить раздел");
  await p.locator(".space.selected").getByText("Работа").waitFor();
  await p.getByText("Студия", { exact: true }).waitFor();
  await click("Все сайты");
  await click("Настройки");
  await p.check("input[name=light]");
  await save();
  await p.waitForSelector("body.day");
  assert.equal(
    await p.evaluate(() => getComputedStyle(document.body).backgroundColor),
    "rgb(244, 245, 250)",
  );
  await p.setViewportSize({ width: 390, height: 700 });
  assert.ok(
    await p
      .locator(".pin.label")
      .evaluateAll(
        (els) =>
          els.length > 0 && els.every((el) => el.offsetWidth >= el.scrollWidth),
      ),
  );
  await p.setViewportSize({ width: 1440, height: 800 });
  const board = p.url(),
    pages = context.pages().length;
  await context.route("https://chatgpt.com/**", (route) =>
    route.fulfill({ body: "mock" }),
  );
  for (const selector of [chat, chatPin, "search"]) {
    if (selector === "search") {
      await p.fill(".find input", "chatgpt.com");
      await p.keyboard.press("Enter");
    } else await p.locator(selector).click();
    await p.waitForURL("https://chatgpt.com/");
    assert.equal(context.pages().length, pages);
    await p.goto(board);
    await p.locator(chat).waitFor();
  }
  await click("Настройки");
  await click("Ссылки");
  await p.check("[name=newTab]");
  await save();
  await p.locator(chat + "[target=_blank]").waitFor();
  const next = context.waitForEvent("page");
  await p.locator(chat).click();
  const opened = await next;
  await opened.waitForURL("https://chatgpt.com/");
  assert.equal(p.url(), board);
  await opened.close();
  // Старая группа видна один раз, исходные записи остаются в библиотеке.
  const legacy = {
    ...exported,
    groups: [{ ...exported.groups[0], name: "Быстрый доступ", space: 1 }],
    links: [],
  };
  legacy.links = ["https://chatgpt.com/", "https://quick.invalid/"].map(
    (u, i) => ({
      ...sample,
      id: "quick-" + i,
      n: "Quick " + i,
      u,
      group: legacy.groups[0].id,
      pin: null,
      caption: false,
    }),
  );
  await p.locator('input[accept*="json"]').setInputFiles({
    name: "quick.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(legacy)),
  });
  await p.getByText("Выбери группы").waitFor();
  await save();
  const quickPin = p.locator('.pin[href="https://quick.invalid/"]');
  await quickPin.waitFor();
  assert.equal(await p.locator(chatPin).count(), 1);
  assert.equal(
    await p.locator(".title").filter({ hasText: "Быстрый доступ" }).count(),
    0,
  );
  assert.equal(
    await p.locator('.link[href="https://quick.invalid/"]').count(),
    0,
  );
  await p.fill(".find input", "Быстрый доступ");
  assert.equal(await p.locator(".link").count(), 2);
  await p.keyboard.press("Escape");
  await quickPin.click({ button: "right" });
  assert.equal(await p.isChecked("input[name=pin]"), true);
  await p.uncheck("input[name=pin]");
  await save();
  await p
    .locator("section")
    .filter({ hasText: "Мои сайты" })
    .getByText("Quick 1")
    .waitFor();
  assert.equal(await quickPin.count(), 0);
  await p.reload();
  await p.locator(chatPin).waitFor();
  assert.equal(await p.locator(chatPin).count(), 1);
  await click("Настройки");
  await click("Данные");
  await click("Стартовый набор · 12 сайтов");
  await click("Снять выделение");
  await p.getByLabel("Общение · 3").check();
  await save();
  await p.locator('.link[href="https://web.whatsapp.com/"]').waitFor();
  await p.locator('.link[href="https://example.org/"]').waitFor();
  assert.deepEqual(errors, []);
  console.log("Browser smoke tests passed");
} finally {
  await context.close();
}
