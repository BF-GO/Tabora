import { t } from "../../../lib/i18n/index.ts";
import { useWallpaperDraft } from "../wallpaper";
import { WallpaperFields } from "./WallpaperFields";
import { saveLanguage } from "../../../lib/i18n/browser";
import { useState, type FormEvent, type ReactNode } from "react";
import { browser } from "wxt/browser";
import { X } from "lucide-react";
import {
  visible,
  removeSpace,
  type SpaceId,
  type Group,
  type Link,
} from "../../../lib/model";
import type { BoardView } from "../layout";
import type { LibraryStore } from "../useLibrary";
import { IconButton } from "../controls";
import { SyncDetails } from "../Sync";
import { preferencesChanged, prepareEdit, type Dialog } from "./edit";
import { ImportGroups } from "./ImportGroups";
import { SectionFields } from "./SectionFields";
import { GroupFields } from "./GroupFields";
import { LinkFields, PinFields } from "./LinkFields";
import { Settings } from "./Settings";

import type { Navigation } from "../useNavigation";
import type { Permissions } from "../Permissions";

type Props = {
  dialog: Dialog;
  board: BoardView;
  store: LibraryStore;
  navigation: Navigation;
  permissions: Permissions;
  imports: ReactNode;
  remove: (group: Group, link?: Link) => void;
};

function dialogTitle(dialog: Dialog) {
  switch (dialog.kind) {
    case "space":
      return dialog.id ? t.editSection : t.newSection;
    case "group":
      return dialog.group ? t.editGroup : t.newGroup;
    case "link":
      return dialog.link ? t.editLink : t.newLink;
    case "pin":
      return t.pinSite;
    case "prefs":
      return t.settings;
    case "sync":
      return t.sync;
    case "import":
      return t.chooseGroups;
  }
}

function submitLabel(kind: Dialog["kind"], busy: boolean) {
  if (kind === "sync") return busy ? t.checking : t.checkSync;
  return kind === "import" ? t.add : t.save;
}

export function LibraryDialog({
  dialog,
  board,
  store,
  navigation,
  permissions,
  imports,
  remove,
}: Props) {
  const { library, status, commit, reportError, error } = store;
  const { show, select } = navigation;
  const close = () => show();
  const [chosen, setChosen] = useState(() =>
    dialog.kind === "import"
      ? visible(dialog.data.groups).map((group) => group.id)
      : [],
  );
  const [busy, setBusy] = useState(false);
  const wallpaper = useWallpaperDraft();
  const disabled =
    busy ||
    wallpaper.processing ||
    (dialog.kind === "import" && chosen.length === 0);
  const group = "group" in dialog ? dialog.group : undefined;
  const link = dialog.kind === "link" ? dialog.link : undefined;

  function removeSection(id: SpaceId, destination: SpaceId) {
    void commit((draft) => removeSpace(draft, id, destination), true)
      .then(() => {
        select(destination);
        close();
      })
      .catch(reportError);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    reportError("");
    setBusy(true);
    try {
      if (dialog.kind === "sync") {
        const success = await browser.runtime.sendMessage({ type: "sync" });
        if (!success) reportError(t.retry);
        return;
      }
      const form = new FormData(event.currentTarget);
      const edit = prepareEdit(dialog, form, board, chosen);
      if (dialog.kind === "prefs") {
        await wallpaper.save();
        await saveLanguage(form.get("language"));
        if (!preferencesChanged(form, library.prefs)) return close();
      }
      await commit(edit.apply, edit.saveBackup);
      if (edit.select !== undefined) select(edit.select);
      close();
    } catch (reason) {
      reportError(reason);
    } finally {
      setBusy(false);
    }
  }

  function fields() {
    switch (dialog.kind) {
      case "space":
        return (
          <SectionFields
            sections={board.sections}
            id={dialog.id}
            onRemove={removeSection}
          />
        );
      case "group":
        return (
          <GroupFields
            group={dialog.group}
            board={board}
            columns={library.prefs.columns}
            tabsEnabled={permissions.tabs}
            close={close}
            reportError={reportError}
          />
        );
      case "link":
        return (
          <LinkFields board={board} group={dialog.group} link={dialog.link} />
        );
      case "pin":
        return <PinFields board={board} />;
      case "prefs":
        return (
          <Settings
            wallpaper={<WallpaperFields draft={wallpaper} />}
            library={library}
            status={status}
            permissions={permissions}
            imports={imports}
            preview={(data) => show({ kind: "import", data })}
            reportError={reportError}
          />
        );
      case "sync":
        return <SyncDetails library={library} status={status} />;
      case "import":
        return (
          <ImportGroups
            source={dialog.data}
            chosen={chosen}
            choose={setChosen}
          />
        );
    }
  }
  return (
    <dialog
      aria-labelledby="modal-heading"
      className={"modal-" + dialog.kind}
      ref={(element) => {
        if (element && !element.open) element.showModal();
      }}
      onCancel={close}
    >
      <form onSubmit={submit}>
        <div className="row">
          <h2 id="modal-heading">{dialogTitle(dialog)}</h2>
          <IconButton title={t.close} click={close}>
            <X />
          </IconButton>
        </div>
        {fields()}
        {error && <p role="alert">{error}</p>}
        <div className="end">
          {group && (dialog.kind === "group" || link) && (
            <button
              type="button"
              className="danger"
              onClick={() => remove(group, link)}
            >
              {t.remove}
            </button>
          )}
          <button type="button" className="normal" onClick={close}>
            {t.close}
          </button>
          <button className="main" disabled={disabled}>
            {submitLabel(dialog.kind, busy)}
          </button>
        </div>
      </form>
    </dialog>
  );
}
