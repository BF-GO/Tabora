import { t } from "../../lib/i18n/index.ts";
import { watchLanguage } from "../../lib/i18n/browser";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { quickAccess } from "../../lib/pins";
import { read, update } from "../../lib/store";
import {
  visible,
  spaces,
  type SpaceId,
  makeLink,
  makeGroup,
  append,
  type Group,
  type Library,
} from "../../lib/model";
import "../newtab/style.css";
function Popup() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [library, setLibrary] = useState<Library>();
  const sections = library ? spaces(library) : [];
  const [section, selectSection] = useState<SpaceId>(1);
  const [groupId, setGroupId] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      const library = await read();
      const availableGroups = visible(library.groups).filter(
        (item) => !quickAccess(item),
      );
      document.body.classList.toggle("day", library.prefs.light);
      setLibrary(library);
      setGroups(availableGroups);
      setGroupId(availableGroups[0]?.id || "");
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (tab?.url && /^https?:/.test(tab.url)) {
        setAddress(tab.url);
        setName((tab.title || new URL(tab.url).hostname).slice(0, 240));
      }
      setReady(true);
    })().catch((e) => setError(String(e)));
  }, []);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    try {
      await update((library) => {
        const destination = groupId
          ? library.groups.find((item) => item.id === groupId && !item.deleted)
          : makeGroup(String(fields.get("newName")), 0, section);
        if (!destination) throw Error(t.missingGroup);
        const link = makeLink(destination.id, name, address);
        if (
          library.links.some(
            (item) =>
              item.group === destination.id &&
              !item.deleted &&
              item.u === link.u,
          )
        )
          throw Error(t.duplicateLink);
        if (fields.has("pin")) {
          link.pin = Date.now();
          library.prefs.show = true;
        }
        if (!groupId) append(library, destination, [link]);
        else {
          link.order = library.links.length;
          library.links.push(link);
          destination.fold = false;
        }
      });
      window.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }
  return (
    <div className="popup">
      <form onSubmit={save}>
        <h2 className="mark">
          <img src="/icons/48.png" alt="" />
          Tabora
        </h2>
        <label>
          {t.name}
          <input
            autoFocus
            required
            maxLength={240}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          {t.address}
          <input
            required
            placeholder="https://"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <label>
          {t.group}
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {groups.map((item) => (
              <option key={item.id} value={item.id}>
                {sections.find((space) => space.id === item.space)?.name} ·{" "}
                {item.name}
              </option>
            ))}
            <option value="">＋ {t.newGroup}</option>
          </select>
        </label>
        {!groupId && (
          <>
            <label>
              {t.section}
              <select
                value={section}
                onChange={(e) =>
                  selectSection(
                    sections.find(
                      (space) => String(space.id) === e.target.value,
                    )?.id ?? 1,
                  )
                }
              >
                {sections.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t.groupName}
              <input
                required
                name="newName"
                maxLength={100}
                defaultValue={t.mySites}
              />
            </label>
          </>
        )}
        <label className="check">
          <input name="pin" type="checkbox" />
          {t.pinToTop}
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={!ready} className="main">
          {t.saveLink}
        </button>
      </form>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
void watchLanguage(() => {
  document.title = t.saveTab;
  root.render(<Popup />);
});
