import type { Wallpaper } from "./wallpaper.ts";
import { compact } from "./codec";
import { openDB } from "idb";
import { browser } from "wxt/browser";
import { blank, stamp, uid, merge, type Library } from "./model.ts";
const db = openDB("dashboard", 1, {
  upgrade(db) {
    db.createObjectStore("library");
  },
});
export async function read(): Promise<Library> {
  const data = await (await db).get("library", "data");
  return data ?? blank();
}

// Фон и фото остаются в профиле. В синхронизацию и JSON попадает только библиотека.
export async function readWallpaper(): Promise<Wallpaper | undefined> {
  return (await db).get("library", "wallpaper");
}
export async function writeWallpaper(value: Wallpaper) {
  const database = await db;
  if (
    (!value.mode || value.mode === "solid") &&
    !value.color &&
    !value.panel &&
    !value.photo &&
    !value.dim &&
    !value.transparency
  ) {
    await database.delete("library", "wallpaper");
  } else {
    await database.put("library", value, "wallpaper");
  }
}

export async function backup(): Promise<Library | undefined> {
  return (await db).get("library", "backup");
}
export async function device(): Promise<string> {
  const transaction = (await db).transaction("library", "readwrite");
  let id = await transaction.store.get("device");
  if (!id) {
    id = uid();
    await transaction.store.put(id, "device");
  }
  await transaction.done;
  return id;
}
export async function update(
  change: (draft: Library) => void,
  saveBackup = false,
) {
  const id = await device();
  const transaction = (await db).transaction("library", "readwrite");
  const previous: Library = (await transaction.store.get("data")) ?? blank();
  const draft = structuredClone(previous);
  change(draft);
  const result = stamp(previous, draft, id);
  if (saveBackup) await transaction.store.put(previous, "backup");
  await transaction.store.put(result, "data");
  await transaction.done;
  await browser.storage.local.set({ change: uid(), edit: uid(), dirty: true });
  return result;
}
export async function receive(remote: Library) {
  const transaction = (await db).transaction("library", "readwrite");
  const current: Library = (await transaction.store.get("data")) ?? blank();
  const merged = merge(current, remote);
  if (compact(merged) !== compact(current)) {
    if (current.groups.length || current.sections?.length)
      await transaction.store.put(current, "backup");
    await transaction.store.put(merged, "data");
    await transaction.done;
    await browser.storage.local.set({ change: uid() });
  } else await transaction.done;
  return merged;
}
