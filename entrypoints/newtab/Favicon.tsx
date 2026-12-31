import { t } from "../../lib/i18n/index.ts";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { browser } from "wxt/browser";
import { brandClass, brandFor, brands } from "../../lib/brands";
import { lookupIcon, resetLookups, thumbnail } from "../../lib/favicon";
import type { Link } from "../../lib/model";

const access = {
  browser: { permissions: ["favicon" as const] },
  site: { origins: ["https://*/*"] },
};
const keys = { browser: "taboraBrowserIcons", site: "taboraSiteIcons" };
let controller = new AbortController();
let sources = { browser: false, site: false, signal: controller.signal };
const listeners = new Set<() => void>();
function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
const useSources = () => useSyncExternalStore(subscribe, () => sources);

let version = 0;
async function refresh() {
  const seq = ++version;
  const settings = await browser.storage.local.get(Object.values(keys));
  // Загрузка с сайта требует отдельного согласия даже при выданном разрешении.
  const enabled = async (key: keyof typeof keys) =>
    settings[keys[key]] === true &&
    (await browser.permissions.contains(access[key]));
  const local = !import.meta.env.FIREFOX && (await enabled("browser"));
  const online =
    !browser.extension.inIncognitoContext && (await enabled("site"));
  if (seq !== version || (local === sources.browser && online === sources.site))
    return;
  controller.abort();
  resetLookups();
  controller = new AbortController();
  sources = { browser: local, site: online, signal: controller.signal };
  listeners.forEach((notify) => notify());
}
const update = () => void refresh().catch(() => undefined);
browser.permissions.onAdded.addListener(update);
browser.permissions.onRemoved.addListener(update);
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes[keys.browser] || changes[keys.site]))
    update();
});
update();

function IconSetting({ kind }: { kind: keyof typeof keys }) {
  const enabled = useSources()[kind];
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const local = kind === "browser";
  async function toggle() {
    setBusy(true);
    setMessage("");
    try {
      if (!enabled && !(await browser.permissions.request(access[kind]))) {
        setMessage(t.accessDenied);
        return;
      }
      await browser.storage.local.set({ [keys[kind]]: !enabled });
      await refresh();
      if (enabled) await browser.permissions.remove(access[kind]);
    } catch {
      setMessage(t.checkPermissions);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="visit-setting">
      <div className="row">
        <strong>{local ? t.browserIcons : t.siteIcons}</strong>
        <button
          type="button"
          className="normal"
          disabled={busy}
          onClick={toggle}
        >
          {enabled ? t.disable : t.enable}
        </button>
      </div>
      <p>{local ? t.browserIconHint : t.siteIconHint}</p>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

export function FaviconSetting() {
  return (
    <div>
      {!import.meta.env.FIREFOX && <IconSetting kind="browser" />}
      {!browser.extension.inIncognitoContext && <IconSetting kind="site" />}
    </div>
  );
}

// Событие storage приходит только в соседние вкладки. На текущей обновляем все копии значка сами.
function subscribeUploads(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}
const uploadKey = (id: string) => "tabora-upload:" + id;
const useUpload = (id: string) =>
  useSyncExternalStore(subscribeUploads, () => {
    try {
      return localStorage.getItem(uploadKey(id));
    } catch {
      return null;
    }
  });

export function IconUpload({ id }: { id: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const src = useUpload(id);
  async function change(file?: File) {
    setBusy(true);
    fail("");
    try {
      if (file)
        localStorage.setItem(uploadKey(id), await thumbnail(file, true));
      else localStorage.removeItem(uploadKey(id));
      window.dispatchEvent(new StorageEvent("storage", { key: uploadKey(id) }));
    } catch (e) {
      fail(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : t.iconSaveFailed,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="icon-upload">
      <div className="row">
        {src && <img alt={t.customIcon} src={src} width={24} height={24} />}
        <input
          hidden
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void change(file);
          }}
        />
        <button
          type="button"
          className="normal"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {src ? t.replaceFile : t.uploadIcon}
        </button>
        {src && (
          <button type="button" disabled={busy} onClick={() => change()}>
            {t.reset}
          </button>
        )}
      </div>
      <p>{t.uploadHint}</p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function UnknownIcon({ link }: { link: Link }) {
  const options = useSources();
  const ref = useRef<HTMLElement>(null);
  const [icon, setIcon] = useState<{ src: string; signal: AbortSignal }>();
  const src = icon?.signal === options.signal ? icon.src : undefined;
  useEffect(() => {
    if ((!options.browser && !options.site) || !ref.current) return;
    let active = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || !active) return;
        observer.disconnect();
        void lookupIcon(link.u, options)
          .then((src) => {
            if (active && src) setIcon({ src, signal: options.signal });
          })
          .catch(() => undefined);
      },
      { rootMargin: "150px" },
    );
    observer.observe(ref.current);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [link.u, options]);
  return src ? (
    <img src={src} alt="" />
  ) : (
    <b ref={ref} className="letter">
      {Array.from(link.n)[0]?.toUpperCase()}
    </b>
  );
}

const known = new Set(brands.map(({ key }) => key));
export function SiteIcon({ link }: { link: Link }) {
  const file = useUpload(link.id);
  const [failed, setFailed] = useState<string[]>([]);
  const key =
    link.brand && known.has(link.brand) ? link.brand : brandFor(link.n, link.u);
  const src =
    file && !failed.includes(file) ? file : key && "/sites/" + key + ".svg";
  if (!src || failed.includes(src))
    return <UnknownIcon key={link.u} link={link} />;
  return (
    <img
      alt=""
      className={src !== file && key ? brandClass(key) : ""}
      src={src}
      onError={() => setFailed((list) => [...list, src])}
    />
  );
}
