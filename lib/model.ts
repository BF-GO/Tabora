import { t } from "./i18n/index.ts";
import { z } from "zod";
const text = z.string().trim().min(1).max(240);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const fields = {
  id,
  order: z.number().finite(),
  rev: z.number().int().nonnegative(),
  device: id,
  deleted: z.boolean().optional(),
};
export function url(raw: string) {
  const s = raw.trim();
  const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
  if (
    !s ||
    (/^[a-z][a-z0-9+.-]*:(?![0-9]+(?:[/?#]|$))/i.test(s) &&
      !/^https?:\/\//i.test(s)) ||
    !["https:", "http:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    s.length > 8192
  )
    throw Error(t.invalidAddress);
  return u.href;
}
// У встроенных разделов числовые ID. Для новых нужен уникальный ID даже без сети.
const spaceId = z.union([
  z.literal(1),
  z.literal(2),
  z.string().regex(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i),
]);
export type SpaceId = z.infer<typeof spaceId>;
const section = z.object({
  ...fields,
  id: spaceId,
  name: z.string().trim().min(1).max(100),
});
const group = z.object({
  ...fields,
  name: text,
  space: spaceId,
  side: z.union([z.literal(0), z.literal(1)]),
  icon: text,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  list: z.boolean(),
  fold: z.boolean(),
});
// Поля n (название) и u (адрес) входят в сохранённый формат JSON и Sync.
const link = z.object({
  ...fields,
  n: text,
  u: z
    .string()
    .max(8192)
    .refine((v) => {
      try {
        return /^https?:\/\//i.test(v) && !!url(v);
      } catch {
        return false;
      }
    }),
  group: id,
  brand: id.optional(),
  pin: z.number().nullable(),
  caption: z.boolean(),
});
export const schema = z
  .object({
    version: z.literal(1),
    sections: z.array(section).max(3000).optional(),
    groups: z.array(group).max(3000),
    links: z.array(link).max(50000),
    prefs: z.object({
      ...fields,
      small: z.boolean(),
      show: z.boolean(),
      light: z.boolean(),
      newTab: z.boolean().optional(),
      columns: z.number().int().min(1).max(4),
    }),
  })
  .refine((library) => {
    const activeGroups = new Set(
      library.groups.filter((group) => !group.deleted).map((group) => group.id),
    );
    const sections = library.sections ?? [];
    const sectionIds = new Set(sections.map((section) => section.id));
    const items = [
      library.prefs,
      ...sections,
      ...library.groups,
      ...library.links,
    ];
    return (
      new Set(items.map((item) => item.id)).size === items.length &&
      sections.every(
        (section) => !section.deleted || typeof section.id === "string",
      ) &&
      library.groups.every(
        (group) =>
          typeof group.space === "number" || sectionIds.has(group.space),
      ) &&
      library.links.every(
        (item) => item.deleted || activeGroups.has(item.group),
      )
    );
  });
export type Library = z.infer<typeof schema>;
export type Group = z.infer<typeof group>;
export type Link = z.infer<typeof link>;
export const uid = () => crypto.randomUUID();
export const base = (order = 0) => ({
  id: uid(),
  order,
  rev: 0,
  device: "local",
});
export const makeGroup = (
  name: string,
  side: 0 | 1 = 0,
  space: SpaceId = 1,
): Group => ({
  ...base(),
  name,
  space,
  side,
  color: "#73b7ff",
  icon: "folder",
  list: false,
  fold: false,
});
export const makeLink = (
  group: string,
  name: string,
  address: string,
): Link => ({
  ...base(),
  group,
  n: name,
  u: url(address),
  pin: null,
  caption: false,
});
export const blank = (): Library => ({
  version: 1,
  groups: [],
  links: [],
  prefs: {
    ...base(),
    id: "prefs",
    small: false,
    show: true,
    light: false,
    columns: 2,
  },
});
// При одновременных правках в удалённом разделе может появиться группа.
// Оставляем пометку для Sync, а раздел показываем, пока в нём есть группы.
function activeSections(library: Library) {
  if (!library.sections?.length) return [];
  const usedSections = new Set(
    library.groups
      .filter((group) => !group.deleted)
      .map((group) => group.space),
  );
  return library.sections.filter(
    (section) => !section.deleted || usedSections.has(section.id),
  );
}
export function spaces(library: Library) {
  const names = new Map<SpaceId, string>([
    [1, t.work],
    [2, t.personal],
  ]);
  for (const section of activeSections(library).sort(
    (a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id)),
  ))
    names.set(section.id, section.name);
  return Array.from(names, ([id, name]) => ({ id, name }));
}
export function setSpaceName(library: Library, id: SpaceId, value: string) {
  const name = value.trim();
  if (!name || name.length > 100) throw Error(t.invalidName);
  if (!spaceId.safeParse(id).success) throw Error(t.invalidSection);
  const key = name.toLowerCase();
  if (
    key === t.allSites.toLowerCase() ||
    key === t.all.toLowerCase() ||
    spaces(library).some(
      (section) => section.id !== id && section.name.toLowerCase() === key,
    )
  )
    throw Error(t.duplicateSection);
  const sections = (library.sections ??= []);
  const current = sections.find((section) => section.id === id);
  if (current) {
    current.name = name;
    delete current.deleted;
  } else sections.push({ ...base(sections.length), id, name });
}
export function removeSpace(library: Library, id: SpaceId, moveTo: SpaceId) {
  const current = library.sections?.find((section) => section.id === id);
  if (typeof id !== "string" || !current) throw Error(t.cannotDelete);
  if (
    id === moveTo ||
    !spaces(library).some((section) => section.id === moveTo)
  )
    throw Error(t.otherSection);
  for (const group of library.groups)
    if (!group.deleted && group.space === id) group.space = moveTo;
  current.deleted = true;
}
export function visible<T extends Group | Link>(items: T[]) {
  return items
    .filter((item) => !item.deleted)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function groupLinks(links: Link[]) {
  const byGroup = new Map<string, Link[]>();
  for (const link of links) {
    const row = byGroup.get(link.group) ?? [];
    row.push(link);
    byGroup.set(link.group, row);
  }
  return byGroup;
}

export function move<T extends Link | Group>(
  items: T[],
  id: string,
  before?: string,
) {
  const ordered = visible(items);
  const from = ordered.findIndex((item) => item.id === id);
  if (from === -1 || before === id) return;
  const [moving] = ordered.splice(from, 1);
  const to = ordered.findIndex((item) => item.id === before);
  ordered.splice(to < 0 ? ordered.length : to, 0, moving!);
  ordered.forEach((item, index) => {
    item.order = index;
  });
}

export function append(library: Library, group: Group, links: Link[]) {
  group.order = library.groups.length;
  library.groups.push(group);
  for (const link of links) {
    link.group = group.id;
    link.order = library.links.length;
    library.links.push(link);
  }
}

type Item = Group | Link | Library["prefs"] | z.infer<typeof section>;
function records(library: Library): Item[] {
  return [
    library.prefs,
    ...(library.sections ?? []),
    ...library.groups,
    ...library.links,
  ];
}

export function stamp(old: Library, next: Library, device: string) {
  const original = records(old);
  const previous = new Map(original.map((item) => [item.id, item]));
  const revision =
    original.reduce((max, item) => Math.max(item.rev, max), 0) + 1;
  for (const item of records(next)) {
    if (JSON.stringify(previous.get(item.id)) === JSON.stringify(item))
      continue;
    item.rev = revision;
    item.device = device;
  }
  return schema.parse(next);
}

// При равных ревизиях оба устройства должны выбрать одну и ту же запись.
function newest<T extends Item>(local: T, remote: T) {
  if (local.rev !== remote.rev) return local.rev > remote.rev ? local : remote;
  return local.device >= remote.device ? local : remote;
}

function mergeById<T extends Item>(local: T[], remote: T[]) {
  const result = new Map(local.map((item) => [item.id, item]));
  for (const item of remote) {
    const existing = result.get(item.id);
    result.set(item.id, existing ? newest(existing, item) : item);
  }
  return [...result.values()].sort((a, b) =>
    String(a.id).localeCompare(String(b.id)),
  );
}

export function merge(local: Library, remote: Library): Library {
  const groups = mergeById(local.groups, remote.groups);
  const links = mergeById(local.links, remote.links);
  // Одно устройство могло добавить ссылку, пока другое удаляло её группу.
  const usedGroups = new Set(
    links.filter((link) => !link.deleted).map((link) => link.group),
  );
  return schema.parse({
    version: 1,
    ...(local.sections || remote.sections
      ? { sections: mergeById(local.sections ?? [], remote.sections ?? []) }
      : {}),
    groups: groups.map((group) =>
      group.deleted && usedGroups.has(group.id)
        ? { ...group, deleted: false }
        : group,
    ),
    links,
    prefs: newest(local.prefs, remote.prefs),
  });
}

export function importCopy(target: Library, source: Library) {
  const isEmpty =
    !visible(target.groups).length && !activeSections(target).length;
  const linksByGroup = groupLinks(visible(source.links));
  const groups = visible(source.groups);
  const sectionIds = new Map<SpaceId, SpaceId>();
  const usedSections = new Set(groups.map((group) => group.space));
  const sectionByName = new Map(
    spaces(target).map((section) => [section.name.toLowerCase(), section.id]),
  );
  if (isEmpty) target.prefs = { ...source.prefs };
  // В непустой библиотеке сопоставляем разделы по названию, чтобы сохранить местные названия.
  for (const section of activeSections(source)) {
    if (!isEmpty && !usedSections.has(section.id)) continue;
    const key = section.name.toLowerCase();
    const match = isEmpty ? undefined : sectionByName.get(key);
    const id =
      match ?? (isEmpty && typeof section.id === "number" ? section.id : uid());
    if (!match) {
      const sections = (target.sections ??= []);
      sections.push({
        ...base(isEmpty ? section.order : sections.length),
        id,
        name: section.name,
      });
      sectionByName.set(key, id);
    }
    sectionIds.set(section.id, id);
  }
  for (const group of groups) {
    const copy = {
      ...group,
      id: uid(),
      space: sectionIds.get(group.space) ?? group.space,
    };
    append(
      target,
      copy,
      (linksByGroup.get(group.id) ?? []).map((link) => ({
        ...link,
        id: uid(),
      })),
    );
  }
}
export function snapshot(library: Library) {
  return {
    ...library,
    ...(library.sections
      ? {
          sections: activeSections(library).map((section) => ({
            ...section,
            deleted: false,
          })),
        }
      : {}),
    groups: visible(library.groups),
    links: visible(library.links),
  };
}
