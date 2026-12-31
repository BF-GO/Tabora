import { t } from "../../lib/i18n/index.ts";
import {
  groupLinks,
  move,
  spaces,
  visible,
  type Group,
  type Library,
  type Link,
  type SpaceId,
} from "../../lib/model.ts";
import { pinnedView } from "../../lib/pins.ts";

type GroupRow = { group: Group; items: Link[] };
export type BoardView = ReturnType<typeof buildBoard>;

export function buildBoard(
  library: Library,
  selection: SpaceId | 0,
  search: string,
  editing: boolean,
) {
  const sections = spaces(library);
  const current = sections.find((section) => section.id === selection);
  // После синхронизации выбранный раздел мог исчезнуть.
  const space = current?.id ?? (0 as const);
  const query = search.trim().toLowerCase();
  const groups = visible(library.groups);
  const links = visible(library.links);
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const linksByGroup = groupLinks(links);

  const active = groups.filter((group) => !space || group.space === space);
  const scopedLinks = space
    ? links.filter((link) => groupById.get(link.group)?.space === space)
    : links;
  const { pins, available, quick } = pinnedView(active, scopedLinks);
  const defaultGroup = active.find((group) => !quick.has(group.id));
  // При поиске и правке старую группу «Быстрый доступ» показываем целиком.
  const showBar =
    library.prefs.show &&
    !query &&
    !(editing && quick.size > 0) &&
    scopedLinks.length > 0;
  const columns: GroupRow[][] = Array.from(
    { length: library.prefs.columns },
    () => [],
  );
  let groupCount = 0;
  let linkCount = 0;
  for (const group of active) {
    if (showBar && quick.has(group.id)) continue;
    const all = linksByGroup.get(group.id) ?? [];
    const label = group.name + (quick.has(group.id) ? " " + t.pinned : "");
    const items = query
      ? all.filter((link) =>
          [link.n, link.u, label].join(" ").toLowerCase().includes(query),
        )
      : all;
    if (query && !items.length) continue;
    const index =
      columns.length === 2 && !query ? group.side : groupCount % columns.length;
    columns[index]!.push({ group, items });
    groupCount++;
    linkCount += items.length;
  }
  return {
    sections,
    current,
    space,
    query,
    groups,
    groupById,
    linksByGroup,
    pins,
    available,
    quick,
    defaultGroup,
    showBar,
    columns,
    groupCount,
    linkCount,
  };
}

export function moveOnBoard(
  library: Library,
  id: string,
  destination: Group,
  before?: Link,
) {
  const group = library.groups.find(
    (item) => item.id === destination.id && !item.deleted,
  );
  if (!group) return;
  const link = library.links.find((item) => item.id === id && !item.deleted);
  if (link) {
    link.group = group.id;
    move(library.links, id, before?.id);
    group.fold = false;
    return;
  }
  const source = library.groups.find((item) => item.id === id && !item.deleted);
  if (source) {
    source.side = group.side;
    source.space = group.space;
    move(library.groups, id, group.id);
  }
}
