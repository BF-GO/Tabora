import { useLayoutEffect, useState } from "react";
import { readWallpaper, writeWallpaper } from "../../lib/store";
import { backgroundMode, defaults, type Wallpaper } from "../../lib/wallpaper";
import { t } from "../../lib/i18n";

const channel = new BroadcastChannel("tabora-wallpaper");
let saved = defaults;
let previewing = false;
let photo: Blob | undefined;
let photoUrl = "";

// Изменение ползунков не создаёт новый URL и не перерисовывает список ссылок.
function paint(value: Wallpaper) {
  const mode = backgroundMode(value);
  const activePhoto = mode === "photo" ? value.photo : undefined;
  if (photo !== activePhoto) {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photo = activePhoto;
    photoUrl = photo ? URL.createObjectURL(photo) : "";
  }
  const { style, classList } = document.body;
  classList.toggle("custom-groups", !!(value.panel || value.transparency));
  if (mode === "solid" || mode === "photo") delete document.body.dataset.preset;
  else document.body.dataset.preset = mode;
  classList.toggle(
    "custom-background",
    !!(value.color || value.dim || mode !== "solid"),
  );
  style.setProperty(
    "--wallpaper-photo",
    photoUrl ? 'url("' + photoUrl + '")' : null,
  );
  style.setProperty("--wallpaper-color", value.color ?? null);
  style.setProperty("--wallpaper-dim", value.dim ? value.dim + "%" : null);
  style.setProperty("--group-color", value.panel ?? null);
  style.setProperty(
    "--group-opacity",
    value.transparency ? 100 - value.transparency + "%" : null,
  );
}

export async function startWallpaper() {
  async function refresh() {
    const next = (await readWallpaper()) ?? defaults;
    if (next === saved) return;
    saved = next;
    if (!previewing) paint(saved);
  }
  channel.onmessage = refresh;
  await refresh();
}

export function useWallpaperDraft() {
  const [draft, setDraft] = useState<Wallpaper>();
  const [processing, setProcessing] = useState(false);
  useLayoutEffect(() => {
    if (!draft) return;
    previewing = true;
    paint(draft);
  }, [draft]);
  useLayoutEffect(
    () => () => {
      if (previewing) {
        previewing = false;
        paint(saved);
      }
    },
    [],
  );

  async function save() {
    if (!draft) return;
    try {
      await writeWallpaper(draft);
    } catch {
      throw Error(t.wallpaperSaveFailed);
    }
    saved = draft;
    channel.postMessage("changed");
  }
  return {
    value: draft ?? saved,
    change: setDraft,
    save,
    processing,
    setProcessing,
  };
}
