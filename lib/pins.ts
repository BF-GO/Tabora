import { t } from "./i18n/index.ts";
import {
  append,
  makeGroup,
  type Group,
  type Library,
  type Link,
} from "./model.ts";

// В старых версиях группу для закреплений можно распознать только по названию.
export function quickAccess(group: Group) {
  return /^быстрый\s+доступ$/iu.test(group.name.trim());
}

export function groupLabel(group: Group) {
  return quickAccess(group) ? t.pinned : group.name;
}

export function pinnedView(groups: Group[], links: Link[]) {
  const quick = new Set(groups.filter(quickAccess).map((group) => group.id));
  const explicit = links
    .filter((link) => link.pin !== null)
    .sort((a, b) => a.pin! - b.pin!);
  if (!quick.size)
    return {
      pins: explicit,
      available: links.filter((link) => link.pin === null),
      quick,
    };
  const legacy = links.filter(
    (link) => link.pin === null && quick.has(link.group),
  );
  const urls = new Set<string>();
  const pins: Link[] = [];
  // Убираем дубликаты только на панели. Поиск по-прежнему видит все ссылки.
  for (const link of [...explicit, ...legacy]) {
    const url = new URL(link.u).href;
    if (urls.has(url)) continue;
    urls.add(url);
    pins.push(link);
  }
  const available = links.filter(
    (link) =>
      link.pin === null &&
      !quick.has(link.group) &&
      !urls.has(new URL(link.u).href),
  );
  return { pins, available, quick };
}

// При откреплении из «Быстрого доступа» переносим ссылку в обычную группу.
export function unpinDestination(library: Library, source: Group) {
  const existing = library.groups.find(
    (group) =>
      !group.deleted &&
      group.space === source.space &&
      group.name === t.mySites,
  );
  if (existing) return existing;
  const group = makeGroup(t.mySites, source.side, source.space);
  append(library, group, []);
  return group;
}
