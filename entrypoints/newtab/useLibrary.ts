import { t } from "../../lib/i18n/index.ts";
import { useCallback, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import type { Library } from "../../lib/model";
import { read, update } from "../../lib/store";

export type SyncStatus = {
  dirty?: boolean;
  syncInfo?: {
    used?: number;
    needed?: number;
    checked?: number;
    overflow?: boolean;
    error?: string;
  };
};

export type Commit = (
  change: (draft: Library) => void,
  saveBackup?: boolean,
) => Promise<void>;

function errorMessage(e: unknown) {
  return e instanceof Error
    ? e.name === "ZodError"
      ? t.checkInput
      : e.message
    : String(e);
}

export function useLibrary() {
  const [library, setLibrary] = useState<Library>();
  const [status, setStatus] = useState<SyncStatus>({});
  const [error, setError] = useState("");
  const reportError = useCallback(
    (reason: unknown) => setError(errorMessage(reason)),
    [],
  );
  const commit: Commit = async (change, saveBackup = false) =>
    setLibrary(await update(change, saveBackup));
  useEffect(() => {
    const refresh = () => read().then(setLibrary).catch(reportError);
    const refreshStatus = () =>
      browser.storage.local
        .get(["dirty", "syncInfo"])
        .then(setStatus)
        .catch(reportError);
    function listener(changes: Record<string, unknown>, area: string) {
      if (area === "local") {
        if (changes.change) void refresh();
        void refreshStatus();
      }
    }
    void refresh();
    void refreshStatus();
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, [reportError]);

  if (!library) return { ready: false as const, error };
  return { ready: true as const, library, status, error, reportError, commit };
}

export type LibraryStore = Extract<
  ReturnType<typeof useLibrary>,
  { ready: true }
>;
