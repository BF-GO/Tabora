import { t } from "../lib/i18n/index.ts";
import { browser } from "wxt/browser";
import {
  compact,
  pack,
  unpack,
  plan,
  PREFIX,
  META,
  bytes,
  type StorageMap,
} from "../lib/codec";
import { read, receive } from "../lib/store";

function storageChanged(before: StorageMap, after: StorageMap) {
  return Object.keys({ ...before, ...after }).some(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
}

export default defineBackground(() => {
  const { local, sync } = browser.storage;
  let running: Promise<void> | undefined;
  let queued = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastWrite = 0;
  let localMeta = "";
  const usedBytes = async () =>
    typeof sync.getBytesInUse === "function"
      ? sync.getBytesInUse(null)
      : bytes(await sync.get(null));

  async function markSynced(needed: number) {
    await local.set({
      syncInfo: { used: await usedBytes(), needed, checked: Date.now() },
      dirty: false,
    });
  }

  async function writeChanges(
    target: StorageMap,
    patch: StorageMap,
    remove: string[],
  ) {
    if (Object.keys(patch).length) {
      // Событие собственной записи не должно запускать ещё один обмен.
      localMeta = JSON.stringify(target[META]);
      try {
        await sync.set(patch);
        lastWrite = Date.now();
      } catch (error) {
        localMeta = "";
        throw error;
      }
    }
    if (remove.length) await sync.remove(remove);
  }

  async function reconcile() {
    const before = await sync.get(null);
    const remote = await unpack(before);
    const current = remote ? await receive(remote.library) : await read();
    const raw = compact(current);
    const freshProfile =
      !remote &&
      !current.sections?.length &&
      !current.groups.length &&
      !current.links.length &&
      !current.prefs.rev;
    if (freshProfile || raw === remote?.raw) return markSynced(bytes(before));

    const target = await pack(raw);
    const { patch, remove, needed, overflow } = plan(before, target);
    if (overflow) {
      await local.set({
        syncInfo: { used: await usedBytes(), needed, overflow: true },
        dirty: true,
      });
      return;
    }
    // Пока шло сжатие, могла прийти новая версия с другого устройства.
    if (storageChanged(before, await sync.get(null))) {
      queued = true;
      return;
    }
    await writeChanges(target, patch, remove);
    await markSynced(needed);
  }

  async function attempt() {
    try {
      await reconcile();
    } catch (e) {
      const message = e instanceof Error ? e.message : t.readFailed;
      const used = await usedBytes().catch(() => undefined);
      const quota = /quota_bytes|max_items/i.test(message);
      await local.set({
        syncInfo: {
          used,
          overflow: quota,
          error: quota ? undefined : message.slice(0, 200),
        },
        dirty: true,
      });
    }
  }
  function schedule(delay = 600) {
    clearTimeout(timer);
    timer = setTimeout(
      () => void run(),
      Math.max(delay, 2300 - (Date.now() - lastWrite)),
    );
  }
  function run() {
    if (running) {
      queued = true;
      return running;
    }
    clearTimeout(timer);
    running = attempt().finally(() => {
      running = undefined;
      if (queued) {
        queued = false;
        schedule();
      }
    });
    return running;
  }
  browser.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type !== "sync") return;
    void run().then(
      () => reply(true),
      () => reply(false),
    );
    return true;
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.edit?.newValue) schedule(850);
    if (
      area === "sync" &&
      Object.keys(changes).some((k) => k.startsWith(PREFIX))
    ) {
      if (localMeta && JSON.stringify(changes[META]?.newValue) === localMeta) {
        localMeta = "";
        return;
      }
      schedule(350);
    }
  });
  browser.runtime.onInstalled.addListener(() => {
    // Удаляем устаревшие настройки версий до 0.2. Библиотека хранится отдельно.
    void Promise.all([
      local.remove(["cloud", "lastSync", "syncing", "syncError"]),
      browser.storage.session.remove("auth"),
    ]).then(run);
  });
  browser.runtime.onStartup.addListener(() => void run());
});
