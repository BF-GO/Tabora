import { t } from "../../../lib/i18n/index.ts";
import {
  append,
  importCopy,
  makeGroup,
  makeLink,
  setSpaceName,
  uid,
  visible,
  type Group,
  type Library,
  type Link,
  type SpaceId,
} from "../../../lib/model.ts";
import { quickAccess, unpinDestination } from "../../../lib/pins.ts";
import type { BoardView } from "../layout.ts";

export type Dialog =
  | { kind: "group"; group?: Group }
  | { kind: "link"; group?: Group; link?: Link }
  | { kind: "space"; id?: SpaceId }
  | { kind: "import"; data: Library; keepPreferences?: boolean }
  | { kind: "sync" }
  | { kind: "prefs" }
  | { kind: "pin" };

type Edit = {
  apply: (library: Library) => void;
  select?: SpaceId | 0;
  saveBackup?: boolean;
};

function text(fields: FormData, name: string) {
  return String(fields.get(name) ?? "").trim();
}

function saveGroup(
  library: Library,
  fields: FormData,
  space: SpaceId,
  existing?: Group,
) {
  const name = text(fields, "name");
  const group = existing
    ? library.groups.find((item) => item.id === existing.id && !item.deleted)
    : makeGroup(name);
  if (!group) throw Error(t.missingGroup);
  Object.assign(group, {
    name,
    space,
    side: Number(text(fields, "side")),
    icon: text(fields, "icon"),
    color: text(fields, "color"),
    list: fields.has("list"),
  });
  if (!existing) append(library, group, []);
}

function saveLink(
  library: Library,
  fields: FormData,
  space: SpaceId | 0,
  existing?: Link,
) {
  const pinned = fields.has("pin");
  let group = fields.has("newGroup")
    ? makeGroup(text(fields, "newGroup"), 0, space || 1)
    : library.groups.find(
        (item) => item.id === text(fields, "group") && !item.deleted,
      );
  if (!group) throw Error(t.chooseGroup);
  if (fields.has("newGroup")) append(library, group, []);
  if (quickAccess(group) && !pinned) group = unpinDestination(library, group);
  const values = makeLink(group.id, text(fields, "name"), text(fields, "url"));
  const link = existing
    ? library.links.find((item) => item.id === existing.id && !item.deleted)
    : values;
  if (!link) throw Error(t.missingLink);
  const duplicate = library.links.some(
    (item) =>
      !item.deleted &&
      item.id !== link.id &&
      item.group === group.id &&
      item.u === values.u,
  );
  if (duplicate) throw Error(t.duplicateLink);
  if (!existing || link.group !== group.id) link.order = library.links.length;
  link.n = values.n;
  link.u = values.u;
  link.group = group.id;
  link.pin = pinned ? (link.pin ?? Date.now()) : null;
  link.caption = fields.has("caption");
  const brand = text(fields, "brand");
  if (brand) link.brand = brand;
  else delete link.brand;
  if (!existing) library.links.push(link);
  if (pinned && (!existing || !quickAccess(group))) library.prefs.show = true;
  group.fold = false;
}

function importGroups(
  library: Library,
  dialog: Extract<Dialog, { kind: "import" }>,
  chosen: string[],
) {
  const source = dialog.data;
  const groups = visible(source.groups);
  const selected = groups.filter((group) => chosen.includes(group.id));
  const wanted = new Set(selected.map((group) => group.space));
  const sections =
    selected.length === groups.length
      ? source.sections
      : source.sections?.filter((section) => wanted.has(section.id));
  importCopy(library, {
    ...source,
    sections,
    groups: selected,
    prefs: dialog.keepPreferences ? library.prefs : source.prefs,
  });
}

function settings(fields: FormData) {
  return {
    small: fields.has("small"),
    show: fields.has("show"),
    light: fields.has("light"),
    newTab: fields.has("newTab"),
    columns: Number(text(fields, "columns")),
  };
}

// Изменение языка или фона не должно обновлять общие настройки на других устройствах.
export function preferencesChanged(fields: FormData, prefs: Library["prefs"]) {
  const next = settings(fields);
  return (
    next.small !== prefs.small ||
    next.show !== prefs.show ||
    next.light !== prefs.light ||
    next.newTab !== !!prefs.newTab ||
    next.columns !== prefs.columns
  );
}

// При сохранении ищем запись по ID. В другой вкладке её уже могли изменить.
export function prepareEdit(
  dialog: Exclude<Dialog, { kind: "sync" }>,
  fields: FormData,
  board: BoardView,
  chosen: string[],
): Edit {
  switch (dialog.kind) {
    case "space": {
      const id = dialog.id ?? uid();
      return {
        select: id,
        apply: (library) => setSpaceName(library, id, text(fields, "name")),
      };
    }
    case "group": {
      const section = board.sections.find(
        (item) => String(item.id) === text(fields, "space"),
      );
      if (!section) throw Error(t.chooseSection);
      return {
        select: board.space ? section.id : 0,
        apply: (library) =>
          saveGroup(library, fields, section.id, dialog.group),
      };
    }
    case "link": {
      const target = board.groupById.get(text(fields, "group"));
      return {
        select:
          board.space && fields.has("group")
            ? (target?.space ?? 0)
            : board.space,
        apply: (library) => saveLink(library, fields, board.space, dialog.link),
      };
    }
    case "pin":
      return {
        apply(library) {
          const link = library.links.find(
            (item) => item.id === text(fields, "id") && !item.deleted,
          );
          if (!link) throw Error(t.missingLink);
          link.pin = Date.now();
          link.caption = fields.has("caption");
        },
      };
    case "prefs":
      return {
        apply(library) {
          Object.assign(library.prefs, settings(fields));
        },
      };
    case "import":
      return {
        select: 0,
        saveBackup: true,
        apply: (library) => importGroups(library, dialog, chosen),
      };
  }
}

export type Removal = ReturnType<typeof prepareRemoval>;

// Для отмены запоминаем только затронутые ссылки. Остальные изменения остаются в библиотеке.
export function prepareRemoval(board: BoardView, group: Group, link?: Link) {
  const affected = link ? [link] : (board.linksByGroup.get(group.id) ?? []);
  const ids = new Set(affected.map((item) => item.id));
  function mark(library: Library, deleted: boolean) {
    if (!link) {
      const target = library.groups.find((item) => item.id === group.id);
      if (!target) throw Error(t.missingGroup);
      target.deleted = deleted;
    }
    for (const item of library.links) {
      if (ids.has(item.id)) item.deleted = deleted;
    }
  }
  return {
    apply: (library: Library) => mark(library, true),
    restore: (library: Library) => mark(library, false),
  };
}
