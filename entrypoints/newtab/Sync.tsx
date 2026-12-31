import { t, language, syncErrorText } from "../../lib/i18n/index.ts";
import { Cloud, CloudAlert, CloudCheck } from "lucide-react";
import { LIMIT } from "../../lib/codec";
import type { Library } from "../../lib/model";
import { download } from "./io";
import type { SyncStatus } from "./useLibrary";

const kb = (bytes: number) =>
  (bytes / 1024).toLocaleString(language, { maximumFractionDigits: 1 }) +
  " " +
  t.kb;
export const storageLabel = () =>
  import.meta.env.FIREFOX
    ? "Firefox Sync"
    : /Edg\//.test(navigator.userAgent)
      ? t.edgeSync
      : t.storage;

type SyncProps = { status: SyncStatus; onOpen: () => void };
function statusLabel({ dirty, syncInfo }: SyncStatus) {
  if (syncInfo?.overflow) return t.syncLimit;
  if (syncInfo?.error) return t.syncError;
  if (dirty) return t.saving;
  return syncInfo?.used === undefined
    ? t.sync
    : kb(syncInfo.used) + " / " + kb(LIMIT);
}
export function SyncButton({ status, onOpen }: SyncProps) {
  const info = status.syncInfo;
  const problem = info?.overflow || info?.error;

  return (
    <button
      type="button"
      className="local icon"
      title={t.sync + " · " + statusLabel(status)}
      aria-label={t.sync}
      onClick={onOpen}
    >
      {problem ? (
        <CloudAlert />
      ) : !status.dirty && info?.checked ? (
        <CloudCheck />
      ) : (
        <Cloud />
      )}
    </button>
  );
}
export function SyncWarning({ status, onOpen }: SyncProps) {
  const info = status.syncInfo;
  const problem = info?.overflow || info?.error;

  if (!problem) return null;
  return (
    <button className="sync-warning" onClick={onOpen}>
      <CloudAlert />
      {info?.overflow ? t.syncFull : t.syncPaused}
    </button>
  );
}
export function Quota({ status }: { status: SyncStatus }) {
  const info = status.syncInfo;
  return (
    <div className="quota">
      <div className="row">
        <strong>{storageLabel()}</strong>
        <span>
          {info?.used === undefined
            ? t.storageLimit(kb(LIMIT))
            : `${kb(info.used)} / ${kb(LIMIT)}`}
        </span>
      </div>
      <progress max={LIMIT} value={info?.used ?? 0} aria-label={t.spaceUsed} />
      {info?.overflow ? (
        <p role="alert">
          {t.limitReached} {info.needed ? t.requiredSpace(kb(info.needed)) : ""}{" "}
          {t.reduceSize}
        </p>
      ) : info?.error ? (
        <p role="alert">{syncErrorText(info.error)}</p>
      ) : info?.used !== undefined && info.used > LIMIT * 0.85 ? (
        <p>{t.lowSpace}</p>
      ) : null}
    </div>
  );
}
export function SyncDetails({
  status,
  library,
}: {
  status: SyncStatus;
  library: Library;
}) {
  const info = status.syncInfo;
  return (
    <>
      <Quota status={status} />
      <p>{t.syncContents}</p>
      <p>{t.syncSetup}</p>
      {info?.checked && (
        <p>
          {t.lastChecked} · {new Date(info.checked).toLocaleString(language)}
        </p>
      )}
      <button
        type="button"
        className="normal"
        onClick={() => download(library)}
      >
        {t.download}
      </button>
    </>
  );
}
