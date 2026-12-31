// Обновление значков требует Node.js и tar. Расширение читает готовые SVG.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import sites from "../lib/sites.json" with { type: "json" };

async function archive(path, integrity) {
  const response = await fetch("https://registry.npmjs.org/" + path);
  if (!response.ok) throw Error(response.statusText);
  const input = Buffer.from(await response.arrayBuffer());
  if (createHash("sha512").update(input).digest("base64") !== integrity)
    throw Error("Unexpected archive content: " + path);
  // Читаем файлы из архива без установки и запуска пакета.
  return (...paths) =>
    execFileSync("tar", ["-xOzf", "-", ...paths.map((p) => "package/" + p)], {
      input,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    });
}

const logos = await archive(
  "@iconify-json/logos/-/logos-1.2.21.tgz",
  "iGTg0qaVfEvrmz7Cml9zDlv8S5wSOjn9Jg4MoTml9o/GKpMDbeF/tgtbPfR7/0UhzMnBfmmiKeyG6hlR3KpaaA==",
);
const simple = await archive(
  "simple-icons/-/simple-icons-16.41.0.tgz",
  "29nOUWjDlGmcPn2IOPbYRsvDDPnQgtI3WHv2Fm/BD4eVe8rtdf+h07v4rAEco0B/jx9H3vsFjPbKZzrbzs/xbQ==",
);

const keys = Object.keys(sites);
const set = JSON.parse(logos("icons.json"));
const icons = new Map();
for (const key of keys.filter((k) => k.startsWith("logo-"))) {
  const {
    width = set.width,
    height = set.height,
    body,
  } = set.icons[key.slice(5)];
  icons.set(key, svg(width, height, body));
}

const slugs = keys.filter((k) => k.startsWith("si-")).map((k) => k.slice(3));
const meta = JSON.parse(simple("data/simple-icons.json"));
const byTitle = new Map(meta.map((icon) => [icon.title, icon]));
const sources = simple(...slugs.map((slug) => "icons/" + slug + ".svg"));
for (const [, title, path] of sources.matchAll(
  /<title>([^<]+)<\/title><path d="([-0-9a-z. ,]+)"\/>/gi,
)) {
  const { slug, hex } = byTitle.get(title);
  icons.set(
    "si-" + slug,
    svg(24, 24, '<path fill="#' + hex + '" d="' + path + '"/>'),
  );
}

function svg(width, height, body) {
  if (
    /<(?:script|image|foreignObject|style)\b|\bon\w+\s*=|href="(?!#)|url\((?!#)/i.test(
      body,
    )
  )
    throw Error("Unexpected SVG content");
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    width +
    " " +
    height +
    '">' +
    body +
    "</svg>\n"
  );
}

const expected = keys.filter((key) => /^(logo|si)-/.test(key));
for (const key of expected) {
  if (!/^[a-z0-9-]+$/.test(key) || !icons.has(key))
    throw Error("Invalid or missing logo: " + key);
}
for (const key of expected)
  writeFileSync(
    new URL("../public/sites/" + key + ".svg", import.meta.url),
    icons.get(key),
  );
