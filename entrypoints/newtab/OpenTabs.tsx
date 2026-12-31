import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

type Tab = { url?: string; pendingUrl?: string };
const address = (tab: Tab) =>
  ("pendingUrl" in tab &&
    typeof tab.pendingUrl === "string" &&
    tab.pendingUrl) ||
  tab.url ||
  "";
const normalTabs = async () =>
  (await browser.tabs.query({ windowType: "normal" })).filter(
    (tab) =>
      tab.incognito === browser.extension.inIncognitoContext &&
      /^https?:/.test(address(tab)),
  );

export function useOpenTabs(enabled: boolean) {
  const [urls, setUrls] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!enabled) {
      setUrls(new Set());
      return;
    }
    let requestId = 0,
      timer: number | undefined;
    const refresh = async () => {
      const request = ++requestId;
      if (document.hidden) return;
      const tabs = await normalTabs().catch(() => []);
      if (requestId === request) setUrls(new Set(tabs.map(address)));
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(refresh, 100);
    };
    const changed = (_id: number, info: { url?: string; status?: string }) => {
      if (info.url || info.status) schedule();
    };
    browser.tabs.onUpdated.addListener(changed);
    browser.tabs.onCreated.addListener(schedule);
    browser.tabs.onRemoved.addListener(schedule);
    browser.tabs.onReplaced?.addListener(schedule);
    document.addEventListener("visibilitychange", refresh);
    void refresh();
    return () => {
      requestId++;
      clearTimeout(timer);
      browser.tabs.onUpdated.removeListener(changed);
      browser.tabs.onCreated.removeListener(schedule);
      browser.tabs.onRemoved.removeListener(schedule);
      browser.tabs.onReplaced?.removeListener(schedule);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled]);
  return urls;
}
const opening = new Set<string>();
export async function activateOrCreate(url: string, newTab: boolean) {
  if (opening.has(url)) return;
  opening.add(url);
  try {
    const [tabs, currentWindow] = await Promise.all([
      normalTabs(),
      browser.windows.getCurrent(),
    ]);
    const matches = tabs.filter(
      (tab) => address(tab) === url && tab.id !== undefined,
    );
    matches.sort(
      (a, b) =>
        Number(b.windowId === currentWindow.id) -
          Number(a.windowId === currentWindow.id) ||
        (b.lastAccessed || 0) - (a.lastAccessed || 0),
    );
    for (const tab of matches) {
      try {
        const fresh = await browser.tabs.get(tab.id!);
        if (address(fresh) !== url) continue;
        await browser.tabs.update(tab.id!, { active: true });
        if (fresh.windowId !== currentWindow.id)
          await browser.windows.update(fresh.windowId, { focused: true });
        return;
      } catch (err) {
        if (await browser.tabs.get(tab.id!).catch(() => null)) throw err;
      }
    }
    if (newTab) await browser.tabs.create({ url, active: true });
    else window.location.assign(url);
  } finally {
    opening.delete(url);
  }
}
export async function openGroup(urls: string[], enabled: boolean) {
  const known = new Set(enabled ? (await normalTabs()).map(address) : []);
  for (const url of urls) {
    const key = new URL(url).href;
    if (known.has(key)) continue;
    await browser.tabs.create({ url: key, active: false });
    if (enabled) known.add(key);
  }
}
