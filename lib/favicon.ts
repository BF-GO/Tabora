import { t } from "./i18n/index.ts";
import { openDB } from "idb";

// На сайт отправляем запрос к /favicon.ico без пути и параметров закладки.
export function faviconUrl(url: string) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    u.port ||
    u.username ||
    u.password ||
    !/^(?:[a-z\d-]+\.)+[a-z][a-z\d-]+$/i.test(u.hostname) ||
    /\.(localhost|local|lan|home|internal|intranet|corp|private|localdomain|test|invalid|example|arpa|onion)$/i.test(
      u.hostname,
    )
  )
    return;
  return u.origin + "/favicon.ico";
}

export async function readIcon(response: Response) {
  const maxBytes = 256 * 1024;
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get("content-length")) > maxBytes
  ) {
    await response.body?.cancel();
    throw Error(t.noIcon);
  }
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw Error(t.largeIcon);
    }
    chunks.push(value);
  }
  return new Blob(chunks);
}

// Проверяем содержимое даже при верном MIME-типе. В кэш попадает только уменьшенный PNG.
export async function thumbnail(blob: Blob, upload = false) {
  if (blob.size > 2 * 1024 * 1024) throw Error(t.largeFile);
  const head = String.fromCharCode(
    ...new Uint8Array(await blob.slice(0, 12).arrayBuffer()),
  );
  const raster =
    head.startsWith("\x89PNG\r\n\x1a\n") ||
    head.startsWith("\xff\xd8\xff") ||
    (head.startsWith("RIFF") && head.endsWith("WEBP"));
  const ico = !upload && head.startsWith("\x00\x00\x01\x00");
  if (!raster && !ico) throw Error(t.wrongType);
  const src = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((ready, reject) => {
      image.onload = () => ready();
      image.onerror = () => reject(Error(t.unreadable));
      image.src = src;
    });
    const size = Math.max(image.naturalWidth, image.naturalHeight);
    if (!size || size > 4096) throw Error(t.largeImage);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(64, size);
    const scale = canvas.width / size;
    const w = image.naturalWidth * scale,
      h = image.naturalHeight * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    return canvas.toDataURL();
  } finally {
    URL.revokeObjectURL(src);
  }
}

function openCache() {
  return openDB("tabora-site-icons", 1, {
    upgrade(db) {
      db.createObjectStore("icons").createIndex("time", "time");
    },
  });
}
let cache: ReturnType<typeof openCache> | undefined;

async function download(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
  });
  return thumbnail(await readIcon(response));
}

async function siteIcon(url: string, signal: AbortSignal) {
  const db = await (cache ??= openCache());
  const hit = await db.get("icons", url);
  if (hit && Date.now() - hit.time < (hit.src ? 7 * 86400000 : 4 * 3600000))
    return hit.src;
  if (!navigator.onLine || signal.aborted) return hit?.src;
  const src = await download(url, signal).catch(() => hit?.src);
  if (signal.aborted) return;
  const tx = db.transaction("icons", "readwrite");
  await tx.store.put({ src, time: Date.now() }, url);
  if ((await tx.store.count()) > 256) {
    const [oldest] = await tx.store.index("time").getAllKeys(null, 1);
    if (oldest !== undefined) await tx.store.delete(oldest);
  }
  await tx.done;
  return src;
}

let globe: Promise<string | undefined> | undefined;
async function browserIcon(pageUrl: string, signal: AbortSignal) {
  const url = new URL("/_favicon/", location.href);
  url.searchParams.set("pageUrl", pageUrl);
  url.searchParams.set("size", "32");
  return download(url.href, signal).catch(() => undefined);
}

export type IconSources = {
  browser: boolean;
  site: boolean;
  signal: AbortSignal;
};
const pending = new Map<string, Promise<string | undefined>>();
const waiting: (() => void)[] = [];
let active = 0;

async function resolve(
  url: string,
  sources: IconSources,
): Promise<string | undefined> {
  if (active >= 4) await new Promise<void>((ready) => waiting.push(ready));
  active++;
  try {
    const { signal } = sources;
    if (signal.aborted) return;
    if (sources.browser) {
      // Для неизвестной страницы Chromium возвращает стандартный глобус.
      globe ??= browserIcon("https://tabora.invalid/", signal);
      const local = await browserIcon(url, signal);
      if (local && local !== (await globe)) return local;
    }
    const address = sources.site && faviconUrl(url);
    if (address && !signal.aborted)
      return await shared("site:" + address, () => siteIcon(address, signal));
  } finally {
    active--;
    waiting.shift()?.();
  }
}

function shared(key: string, start: () => Promise<string | undefined>) {
  const request = pending.get(key);
  if (request) return request;
  const task = start().finally(() => {
    if (pending.get(key) === task) pending.delete(key);
  });
  pending.set(key, task);
  return task;
}
export function lookupIcon(url: string, sources: IconSources) {
  const key = sources.browser ? url : new URL(url).origin;
  return shared(key, () => resolve(url, sources));
}
export function resetLookups() {
  pending.clear();
  globe = undefined;
}
