import { t } from "../../../lib/i18n/index.ts";
import type { Link, Group } from "../../../lib/model";
import { groupLabel, quickAccess } from "../../../lib/pins";
import { IconUpload } from "../Favicon";
import BrandPicker from "../BrandPicker";
import type { BoardView } from "../layout";

export function LinkFields({
  board,
  group,
  link,
}: {
  board: BoardView;
  group?: Group;
  link?: Link;
}) {
  const { groups, sections, defaultGroup } = board;
  const legacyLink = !!group && quickAccess(group);
  return (
    <>
      <BrandPicker link={link} />
      {link && <IconUpload id={link.id} />}
      {defaultGroup || group ? (
        <label>
          {t.group}
          <select name="group" defaultValue={group?.id}>
            {groups
              .filter((item) => !quickAccess(item) || item.id === group?.id)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {sections.find((s) => s.id === item.space)?.name} ·{" "}
                  {groupLabel(item)}
                </option>
              ))}
          </select>
        </label>
      ) : (
        <label>
          {t.newGroup}
          <input
            required
            name="newGroup"
            maxLength={100}
            defaultValue={t.mySites}
          />
        </label>
      )}
      <label className="check">
        <input
          name="pin"
          type="checkbox"
          defaultChecked={legacyLink || (!!link && link.pin !== null)}
        />
        {t.pinToTop}
      </label>
      {legacyLink && <p>{t.unpinHint}</p>}

      <Caption
        checked={
          !!link?.caption || (legacyLink && (!link || link.pin === null))
        }
      />
    </>
  );
}

export function PinFields({ board }: { board: BoardView }) {
  const { available, groupById } = board;
  return (
    <>
      {" "}
      <label>
        {t.link}
        <select name="id">
          {available.map((link) => (
            <option value={link.id} key={link.id}>
              {groupById.get(link.group)?.name} · {link.n}
            </option>
          ))}
        </select>
      </label>
      <Caption checked={false} />
    </>
  );
}

function Caption({ checked }: { checked: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" name="caption" defaultChecked={checked} />
      {t.pinCaption}
    </label>
  );
}
