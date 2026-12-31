import { t } from "./i18n/index.ts";

export const presets = [
  "aurora",
  "ocean",
  "sunset",
  "forest",
  "lavender",
  "graphite",
] as const;
export type Preset = (typeof presets)[number];

export type Wallpaper = {
  mode?: Preset | "solid" | "photo";
  color?: string;
  photo?: Blob;
  panel?: string;
  dim: number;
  transparency: number;
};

export const defaults: Wallpaper = { dim: 0, transparency: 0 };

// У фонов из версии 0.3.3 ещё нет поля mode.
export function backgroundMode(value: Wallpaper) {
  return value.mode ?? (value.photo ? "photo" : "solid");
}

// Приглушённые оттенки сохраняют контраст с текстом текущей темы.
export function randomColor(light: boolean, previous: string) {
  const min = light ? 218 : 16;
  const max = light ? 250 : 53;
  const channel = () => min + Math.floor(Math.random() * (max - min + 1));
  const rgb = [channel(), channel(), channel()];
  const hex = () =>
    "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  if (hex() === previous.toLowerCase()) rgb[0] = rgb[0] === min ? max : min;
  return hex();
}

// Ограничиваем и длинную сторону, и число пикселей у квадратных снимков.
export function fitPhoto(width: number, height: number) {
  const scale = Math.min(
    1,
    2560 / Math.max(width, height),
    Math.sqrt((2560 * 1440) / (width * height)),
  );
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function optimizePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error(t.wrongType);
  if (file.size > 20 * 1024 * 1024) throw Error(t.photoTooLarge);
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error(t.unreadable);
  });
  const canvas = document.createElement("canvas");
  try {
    const { width, height } = fitPhoto(bitmap.width, bitmap.height);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw Error(t.unreadable);
    context.drawImage(bitmap, 0, 0, width, height);
  } finally {
    bitmap.close();
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error(t.unreadable))),
      "image/webp",
      0.82,
    );
  });
}
