import { language, type Language } from "./i18n/index.ts";
import sample from "./sample.json" with { type: "json" };
import starter from "./starter.json" with { type: "json" };
import { append, blank, makeGroup, makeLink } from "./model.ts";

function label(name: string | Record<Language, string>) {
  return typeof name === "string" ? name : name[language];
}

export function template(set: "starter" | "extended") {
  const library = blank();
  const groups = set === "starter" ? starter : sample;
  for (const source of groups) {
    const group = makeGroup(
      label(source.name),
      source.side === 1 ? 1 : 0,
      source.space === 2 ? 2 : 1,
    );
    group.color = source.color;
    group.icon = source.icon;
    const links = source.links.map((item) => {
      const link = makeLink(group.id, label(item.n), item.u);
      link.pin = item.pin ?? null;
      link.caption = "caption" in item && item.caption === true;
      return link;
    });
    append(library, group, links);
  }
  return library;
}
