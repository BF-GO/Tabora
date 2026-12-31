import { t } from "../../../lib/i18n/index.ts";
import type { Group } from "../../../lib/model";
import { icons } from "../controls";
import { openGroup } from "../OpenTabs";
import type { BoardView } from "../layout";

type Props = {
  board: BoardView;
  group?: Group;
  columns: number;
  tabsEnabled: boolean;
  close: () => void;
  reportError: (reason: unknown) => void;
};

export function GroupFields({
  board,
  group,
  columns,
  tabsEnabled,
  close,
  reportError,
}: Props) {
  const { space, sections, groups, linksByGroup } = board;
  return (
    <>
      <label>
        {t.name}
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={group?.name}
          autoFocus
        />
      </label>
      <div className="choices">
        <label>
          {t.section}
          <select name="space" defaultValue={group?.space || space || 1}>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        {columns === 2 && (
          <label>
            {t.column}
            <select name="side" defaultValue={group?.side ?? groups.length % 2}>
              <option value="0">{t.left}</option>
              <option value="1">{t.right}</option>
            </select>
          </label>
        )}
      </div>
      {columns !== 2 && (
        <input
          type="hidden"
          name="side"
          value={group?.side ?? groups.length % 2}
        />
      )}
      <div className="symbols">
        {Object.entries(icons).map(([id, Icon]) => (
          <label key={id}>
            <input
              type="radio"
              name="icon"
              value={id}
              defaultChecked={id === (group?.icon || "folder")}
            />
            <Icon />
          </label>
        ))}
      </div>
      <label className="check">
        <input
          type="color"
          name="color"
          defaultValue={group?.color || "#69aaff"}
        />
        {t.color}
      </label>
      <label className="check">
        <input name="list" type="checkbox" defaultChecked={group?.list} />
        {t.listView}
      </label>
      {group && (
        <button
          type="button"
          className="normal"
          onClick={() => {
            const links = linksByGroup.get(group.id) || [];
            if (
              links.length < 10 ||
              confirm(t.confirmOpenLinks(links.length))
            ) {
              void openGroup(
                links.map((link) => link.u),
                tabsEnabled,
              ).catch(reportError);
              close();
            }
          }}
        >
          {t.openAll}
        </button>
      )}
    </>
  );
}
