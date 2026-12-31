import { t } from "../../lib/i18n/index.ts";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Import } from "lucide-react";
import type { Group, Library, Link } from "../../lib/model";
import { VisitTooltip } from "./Visits";
import { useOpenTabs } from "./OpenTabs";
import { bookmarks, upload } from "./io";
import { SyncWarning } from "./Sync";
import { useLibrary, type LibraryStore } from "./useLibrary";
import { buildBoard } from "./layout";
import { Board } from "./Board";
import { Header } from "./Header";
import { LibraryDialog } from "./dialogs/LibraryDialog";
import { prepareRemoval, type Removal } from "./dialogs/edit";
import { useNavigation } from "./useNavigation";
import { usePermissions } from "./Permissions";

export default function App() {
  const store = useLibrary();
  if (!store.ready)
    return <div className="empty">{store.error || t.loading}</div>;
  return <Dashboard store={store} />;
}

function Dashboard({ store }: { store: LibraryStore }) {
  const { library, status, error, reportError, commit } = store;
  const navigation = useNavigation(() => reportError(""));
  const { selection, search, editing, dialog, show } = navigation;
  const permissions = usePermissions();
  const openUrls = useOpenTabs(permissions.tabs);
  const [undo, setUndo] = useState<Removal>();
  const file = useRef<HTMLInputElement>(null);
  const board = buildBoard(library, selection, search, editing);

  useEffect(() => {
    document.body.classList.toggle("edit", editing);
    document.body.classList.toggle("small", library.prefs.small);
    document.body.classList.toggle("day", library.prefs.light);
  }, [editing, library.prefs.small, library.prefs.light]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 12_000);
    return () => clearTimeout(timer);
  }, [undo]);

  function preview(data: Library) {
    show({ kind: "import", data });
  }

  async function remove(group: Group, link?: Link) {
    if (!link && !window.confirm(t.deleteGroup(group.name))) return;
    const removal = prepareRemoval(board, group, link);
    try {
      await commit(removal.apply, true);
      setUndo(removal);
      show();
    } catch (reason) {
      reportError(reason);
    }
  }

  async function restore() {
    if (!undo) return;
    try {
      await commit(undo.restore);
      setUndo(undefined);
    } catch (reason) {
      reportError(reason);
    }
  }

  const imports = (
    <>
      <button
        className="normal"
        type="button"
        onClick={() => {
          void bookmarks().then(preview).catch(reportError);
        }}
      >
        <BookOpen />
        {t.fromBookmarks}
      </button>
      <button
        type="button"
        className="normal"
        onClick={() => {
          file.current?.click();
        }}
      >
        <Import />
        {t.fromJson}
      </button>
    </>
  );

  return (
    <div className="wrap">
      {(permissions.history || permissions.tabs) && !dialog && (
        <VisitTooltip history={permissions.history} urls={openUrls} />
      )}
      <input
        hidden
        ref={file}
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          const selectedFile = e.target.files?.[0];
          if (selectedFile)
            void upload(selectedFile).then(preview).catch(reportError);
          e.target.value = "";
        }}
      />

      <Header
        board={board}
        status={status}
        navigation={navigation}
        imports={imports}
        reportError={reportError}
      />
      <SyncWarning status={status} onOpen={() => show({ kind: "sync" })} />
      <Board
        board={board}
        store={store}
        navigation={navigation}
        permissions={permissions}
        openUrls={openUrls}
        imports={imports}
      />
      {undo && (
        <div className="toast">
          {t.removed} <button onClick={restore}>{t.undo}</button>
        </div>
      )}
      {error && !dialog && (
        <button className="toast" onClick={() => reportError("")}>
          {error} ×
        </button>
      )}
      {dialog && (
        <LibraryDialog
          key={dialog.kind}
          dialog={dialog}
          store={store}
          board={board}
          navigation={navigation}
          permissions={permissions}
          imports={imports}
          remove={remove}
        />
      )}
    </div>
  );
}
