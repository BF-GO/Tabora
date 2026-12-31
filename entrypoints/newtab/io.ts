import { t } from "../../lib/i18n/index.ts";
import { browser } from "wxt/browser";
import {
  blank,
  append,
  makeGroup,
  makeLink,
  schema,
  snapshot,
  type Library,
} from "../../lib/model";
export function download(library: Library) {
  const path = URL.createObjectURL(
    new Blob([JSON.stringify(snapshot(library), null, 2)], {
      type: "application/json",
    }),
  );
  const anchor = document.createElement("a");
  anchor.href = path;
  anchor.download = "tabora-" + new Date().toISOString().slice(0, 10) + ".json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(path), 5000);
}
export async function upload(file: File) {
  if (file.size > 15000000) throw Error(t.largeBackup);
  const contents = await file.text();
  let data: unknown;
  try {
    data = JSON.parse(contents);
  } catch {
    throw Error(t.invalidBackup);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw Error(t.invalidBackup);
  return parsed.data;
}
type BookmarkNode = { title: string; url?: string; children?: BookmarkNode[] };
export async function bookmarks() {
  if (!(await browser.permissions.request({ permissions: ["bookmarks"] })))
    throw Error(t.bookmarkDenied);
  const library = blank();
  function readFolder(folder: BookmarkNode) {
    const group = makeGroup(
      folder.title || t.bookmarks,
      library.groups.length % 2 ? 1 : 0,
    );
    const links = [];
    for (const item of folder.children || []) {
      if (item.children) readFolder(item);
      else if (item.url && /^https?:\/\//i.test(item.url)) {
        try {
          links.push(
            makeLink(
              group.id,
              (item.title || item.url).slice(0, 240),
              item.url,
            ),
          );
        } catch {
          // Неподдерживаемый адрес не должен прерывать импорт остальных закладок.
          continue;
        }
      }
    }
    if (links.length) append(library, group, links);
  }
  for (const root of await browser.bookmarks.getTree()) readFolder(root);
  if (!library.links.length) throw Error(t.noBookmarks);
  return library;
}
