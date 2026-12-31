import { t } from "./i18n/index.ts";
import { blank, schema, type Library } from "./model.ts";

export const LIMIT = 102400;
export const PREFIX = "links2:";
export const META = PREFIX + "meta";
const PART = 8000;
const MAX_RAW = 16 * 1024 * 1024;
const encoder = new TextEncoder();
export type StorageMap = Record<string, unknown>;
export function bytes(map: StorageMap) {
  return Object.entries(map).reduce(
    (sum, [key, val]) => sum + encoder.encode(key + JSON.stringify(val)).length,
    0,
  );
}

function byId(a: { id: string | number }, b: { id: string | number }) {
  return a.id === b.id ? 0 : String(a.id) < String(b.id) ? -1 : 1;
}

// В Sync вместо повторяющихся ID храним номера групп и устройств.
// Для удалённой ссылки достаточно ID, ревизии и устройства, чтобы при обмене она не появилась снова.
export function compact(library: Library) {
  const groups = [...library.groups].sort(byId);
  const groupIndices = new Map(groups.map((group, index) => [group.id, index]));
  const devices = new Map<string, number>();
  function deviceIndex(id: string) {
    if (!devices.has(id)) devices.set(id, devices.size);
    return devices.get(id)!;
  }
  const settings = library.prefs;
  const prefs = [
    settings.rev,
    deviceIndex(settings.device),
    +settings.small,
    +settings.show,
    +settings.light,
    settings.columns,
  ];
  if (settings.newTab) prefs.push(1);
  const groupRows = groups.map((group) => [
    group.id,
    group.rev,
    deviceIndex(group.device),
    group.order,
    group.name,
    group.side,
    group.space,
    group.color,
    group.icon,
    +group.fold,
    +group.list,
    +(group.deleted === true),
  ]);
  let needsVersion3 = !!settings.newTab || !!library.sections?.length;
  const links = [...library.links].sort(byId).map((link) => {
    const base = [link.id, link.rev, deviceIndex(link.device)];
    if (link.deleted) return base;
    const row = [
      ...base,
      groupIndices.get(link.group),
      link.order,
      link.n,
      link.u,
      link.pin,
      +link.caption,
    ];
    if (link.brand) {
      needsVersion3 = true;
      row.push(link.brand);
    }
    return row;
  });
  // Версия 2 остаётся побайтно совместимой со старыми профилями.
  // Версия 3 нужна, чтобы старый клиент не затёр неизвестные ему поля.
  if (!needsVersion3)
    return JSON.stringify([2, [...devices.keys()], prefs, groupRows, links]);
  const sections = [...(library.sections ?? [])]
    .sort(byId)
    .map((section) => [
      section.id,
      section.rev,
      deviceIndex(section.device),
      section.order,
      section.name,
      +(section.deleted === true),
    ]);
  return JSON.stringify([
    3,
    [...devices.keys()],
    prefs,
    groupRows,
    links,
    sections,
  ]);
}

function expand(raw: string) {
  const [format, devices, preferences, groupRows, links, sections] =
    JSON.parse(raw);
  if (
    (format !== 2 && format !== 3) ||
    (format === 3 && !Array.isArray(sections)) ||
    !Array.isArray(devices) ||
    !Array.isArray(groupRows) ||
    !Array.isArray(links) ||
    !Array.isArray(preferences)
  )
    throw Error(t.invalidVersion);
  const flag = (value: unknown) => {
    if (value !== 1 && value !== 0) throw Error(t.invalidSettings);
    return value === 1;
  };
  const library = blank();
  const [revision, deviceIndex, small, show, light, columns, newTab] =
    preferences;
  library.prefs = {
    ...library.prefs,
    rev: revision,
    device: devices[deviceIndex],
    small: flag(small),
    show: flag(show),
    light: flag(light),
    columns,
    ...(preferences.length > 6 ? { newTab: flag(newTab) } : {}),
  };
  if (Array.isArray(sections) && sections.length)
    library.sections = sections.map(
      ([id, rev, deviceIndex, order, name, deleted]) => ({
        id,
        rev,
        device: devices[deviceIndex],
        order,
        name,
        ...(flag(deleted) ? { deleted: true } : {}),
      }),
    );
  library.groups = groupRows.map(
    ([
      id,
      rev,
      deviceIndex,
      order,
      name,
      side,
      space,
      color,
      icon,
      fold,
      list,
      deleted,
    ]) => ({
      id,
      rev,
      device: devices[deviceIndex],
      order,
      name,
      side,
      space,
      color,
      icon,
      fold: flag(fold),
      list: flag(list),
      ...(flag(deleted) ? { deleted: true } : {}),
    }),
  );
  library.links = links.map((row) => {
    const [
      id,
      rev,
      deviceIndex,
      groupIndex,
      order,
      name,
      url,
      pin,
      caption,
      brand,
    ] = row;
    const base = { id, rev, device: devices[deviceIndex] };
    if (row.length === 3)
      return {
        ...base,
        deleted: true,
        group: "removed",
        order: 0,
        n: "Удалено",
        u: "https://deleted.invalid/",
        pin: null,
        caption: false,
      };
    return {
      ...base,
      group: library.groups[groupIndex]?.id ?? "",
      order,
      n: name,
      u: url,
      pin,
      caption: flag(caption),
      ...(brand === undefined ? {} : { brand }),
    };
  });
  return schema.parse(library);
}

function base64(data: Uint8Array) {
  let text = "";
  for (let i = 0; i < data.length; i += 16384)
    text += String.fromCharCode(...data.subarray(i, i + 16384));
  return btoa(text);
}
async function digest(text: string) {
  return base64(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))),
  );
}
export async function pack(raw: string) {
  const source = encoder.encode(raw);
  if (source.length > MAX_RAW) throw Error(t.largeLibrary);
  const stream = new Blob([source])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const packed = base64(
    new Uint8Array(await new Response(stream).arrayBuffer()),
  );
  const count = Math.ceil(packed.length / PART);
  const items: StorageMap = { [META]: [count, await digest(packed)] };
  for (let i = 0; i < count; i++)
    items[PREFIX + i] = packed.slice(i * PART, (i + 1) * PART);
  return items;
}
export async function unpack(items: StorageMap) {
  const info = items[META];
  if (
    info === undefined &&
    !Object.keys(items).some((k) => k.startsWith(PREFIX))
  )
    return;
  const incomplete = t.incomplete;
  if (
    !Array.isArray(info) ||
    !Number.isInteger(info[0]) ||
    info[0] < 1 ||
    info[0] > Math.ceil(LIMIT / PART)
  )
    throw Error(incomplete);
  const [partCount, expectedDigest] = info;
  let packed = "";
  for (let index = 0; index < partCount; index++) {
    const part = items[PREFIX + index];
    if (typeof part !== "string" || part.length > PART) throw Error(incomplete);
    packed += part;
  }
  if ((await digest(packed)) !== expectedDigest) throw Error(incomplete);
  const raw = await decompress(packed);
  return { raw, library: expand(raw) };
}

async function decompress(packed: string) {
  const data = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
  const reader = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    raw = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_RAW) {
      await reader.cancel();
      throw Error(t.largeSync);
    }
    raw += decoder.decode(value, { stream: true });
  }
  return raw + decoder.decode();
}
export function plan(previous: StorageMap, target: StorageMap) {
  const remove = Object.keys(previous).filter(
    (k) => k.startsWith(PREFIX) && !(k in target),
  );
  const patch = Object.fromEntries(
    Object.entries(target).filter(
      ([k, v]) => JSON.stringify(previous[k]) !== JSON.stringify(v),
    ),
  );
  // Новые части записываются до удаления старых. Оба состояния должны помещаться в Sync.
  const merged = { ...previous, ...target };
  const needed =
    bytes(merged) -
    bytes(Object.fromEntries(remove.map((k) => [k, previous[k]])));
  return {
    patch,
    remove,
    needed,
    overflow:
      needed > LIMIT ||
      bytes(merged) > LIMIT ||
      Object.keys(merged).length > 512,
  };
}
