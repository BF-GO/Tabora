import { t } from "../../../lib/i18n/index.ts";
import type { SpaceId } from "../../../lib/model";
import type { BoardView } from "../layout";

type Props = {
  sections: BoardView["sections"];
  id?: SpaceId;
  onRemove: (id: SpaceId, destination: SpaceId) => void;
};

export function SectionFields({ sections, id, onRemove }: Props) {
  const selectedSection = sections.find((section) => section.id === id);
  return (
    <>
      <label>
        {t.sectionName}
        <input
          autoFocus
          required
          maxLength={100}
          name="name"
          defaultValue={selectedSection?.name}
          placeholder={t.sectionExample}
        />
      </label>
      {selectedSection && typeof selectedSection.id === "string" && (
        <details>
          <summary>{t.deleteSection}</summary>
          <label>
            {t.moveTo}
            <select name="destination">
              {sections
                .filter((s) => s.id !== selectedSection.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            className="danger"
            onClick={(e) => {
              const destination = new FormData(e.currentTarget.form!).get(
                "destination",
              );
              const target = sections.find((s) => String(s.id) === destination);
              if (
                target &&
                confirm(t.confirmMove(target.name, selectedSection.name))
              ) {
                onRemove(selectedSection.id, target.id);
              }
            }}
          >
            {t.moveAndDelete}
          </button>
        </details>
      )}
    </>
  );
}
