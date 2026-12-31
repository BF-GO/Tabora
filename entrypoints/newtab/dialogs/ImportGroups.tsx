import { t } from "../../../lib/i18n/index.ts";
import { visible, type Library } from "../../../lib/model";
import { groupLabel } from "../../../lib/pins";
import { template } from "../../../lib/templates";
import type { Navigation } from "../useNavigation";
import { Star, LayoutGrid } from "lucide-react";

export function StarterGroups({ show }: { show: Navigation["show"] }) {
  function choose(set: "starter" | "extended") {
    show({ kind: "import", data: template(set), keepPreferences: true });
  }
  return (
    <div className="choices site-sets">
      <button
        type="button"
        className="normal"
        onClick={() => choose("starter")}
      >
        <Star /> {t.starterSet}
      </button>
      <button
        type="button"
        className="template"
        onClick={() => choose("extended")}
      >
        <LayoutGrid /> {t.browseGroups}
      </button>
    </div>
  );
}

type Props = {
  source: Library;
  chosen: string[];
  choose: (selection: string[]) => void;
};

export function ImportGroups({ source, chosen, choose }: Props) {
  const groups = visible(source.groups);
  const counts = new Map<string, number>();
  for (const link of source.links) {
    if (!link.deleted)
      counts.set(link.group, (counts.get(link.group) ?? 0) + 1);
  }
  return (
    <>
      <p>{t.importHint}</p>
      <button
        type="button"
        onClick={() =>
          choose(chosen.length ? [] : groups.map((group) => group.id))
        }
      >
        {chosen.length ? t.clearSelection : t.selectAll}
      </button>
      <div className="scroll">
        {groups.map((group) => (
          <label key={group.id} className="check">
            <input
              type="checkbox"
              checked={chosen.includes(group.id)}
              onChange={(e) =>
                choose(
                  e.target.checked
                    ? [...chosen, group.id]
                    : chosen.filter((id) => id !== group.id),
                )
              }
            />
            {groupLabel(group)} · {counts.get(group.id) ?? 0}
          </label>
        ))}
      </div>
    </>
  );
}
