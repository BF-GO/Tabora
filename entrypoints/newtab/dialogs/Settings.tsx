import { t, language, languages } from "../../../lib/i18n/index.ts";
import { useState, type ReactNode } from "react";
import type { Library } from "../../../lib/model";
import { backup } from "../../../lib/store";
import { template } from "../../../lib/templates";
import { Quota } from "../Sync";
import type { SyncStatus } from "../useLibrary";
import { download } from "../io";
import { FaviconSetting } from "../Favicon";
import { PermissionSettings, type Permissions } from "../Permissions";

const categories = [
  "appearance",
  "background",
  "links",
  "icons",
  "data",
] as const;

type Props = {
  library: Library;
  status: SyncStatus;
  wallpaper: ReactNode;
  imports: ReactNode;
  permissions: Permissions;
  preview: (data: Library) => void;
  reportError: (reason: unknown) => void;
};

export function Settings({
  library,
  status,
  wallpaper,
  imports,
  permissions,
  preview,
  reportError,
}: Props) {
  const [category, setCategory] =
    useState<(typeof categories)[number]>("appearance");
  async function downloadPrevious() {
    const previous = await backup();
    if (!previous) throw Error(t.noBackup);
    download(previous);
  }
  return (
    <>
      <div className="categories">
        {categories.map((name) => (
          <button
            type="button"
            aria-pressed={category === name}
            key={name}
            onClick={() => setCategory(name)}
          >
            {t[name]}
          </button>
        ))}
      </div>
      <div className="options" hidden={category !== "appearance"}>
        <label>
          {t.language}
          <select name="language" key={language} defaultValue={language}>
            {Object.entries(languages).map(([code, name]) => (
              <option key={code} value={code} lang={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.columns}
          <select name="columns" defaultValue={library.prefs.columns}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="small"
            defaultChecked={library.prefs.small}
          />
          {t.compact}
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="show"
            defaultChecked={library.prefs.show}
          />
          {t.showPinned}
        </label>
        <label className="check">
          <input
            type="checkbox"
            name="light"
            defaultChecked={library.prefs.light}
          />
          {t.light}
        </label>
      </div>
      <div className="options wallpaper" hidden={category !== "background"}>
        {wallpaper}
      </div>
      <div className="options" hidden={category !== "links"}>
        <label className="check">
          <input
            type="checkbox"
            name="newTab"
            defaultChecked={library.prefs.newTab}
          />
          {t.openNewTab}
        </label>
        <p>{t.newTabHint}</p>
        <PermissionSettings permissions={permissions} />
      </div>
      <div className="options" hidden={category !== "icons"}>
        <p>{t.iconHint}</p>
        <FaviconSetting />
      </div>
      <div className="options" hidden={category !== "data"}>
        <Quota status={status} />
        <h3>{t.backupHeading}</h3>
        <div className="choices">{imports}</div>
        <button
          type="button"
          className="normal"
          onClick={() => download(library)}
        >
          {t.download}
        </button>
        <button
          type="button"
          onClick={() => void downloadPrevious().catch(reportError)}
        >
          {t.previous}
        </button>
        <button type="button" onClick={() => preview(template())}>
          {t.starterGroups}
        </button>
      </div>
    </>
  );
}
