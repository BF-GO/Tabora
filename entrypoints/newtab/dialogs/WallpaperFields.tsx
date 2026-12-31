import { useRef, useState } from "react";
import { Check, Dice5, ImagePlus, RotateCcw } from "lucide-react";
import { t } from "../../../lib/i18n";
import {
  backgroundMode,
  defaults,
  optimizePhoto,
  presets,
  randomColor,
} from "../../../lib/wallpaper";
import type { useWallpaperDraft } from "../wallpaper";

type Control<T> = { label: string; value: T; onChange: (value: T) => void };

function Color({
  label,
  value,
  onChange,
  randomLabel,
}: Control<string> & { randomLabel: string }) {
  const [input, setInput] = useState<string>();
  return (
    <div className="row paint">
      <label>
        {label}
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <input
        type="text"
        aria-label={label + " HEX"}
        maxLength={7}
        spellCheck={false}
        value={input ?? value.toUpperCase()}
        onFocus={(event) => event.target.select()}
        onBlur={() => setInput(undefined)}
        onChange={(event) => {
          const text = event.target.value;
          setInput(text);
          if (/^#?[0-9a-f]{6}$/i.test(text))
            onChange("#" + text.slice(-6).toLowerCase());
        }}
      />
      <button
        className="icon normal"
        type="button"
        aria-label={randomLabel}
        title={randomLabel}
        onClick={(event) => {
          const light =
            event.currentTarget.form?.querySelector<HTMLInputElement>(
              "[name=light]",
            )?.checked ?? false;
          onChange(randomColor(light, value));
        }}
      >
        <Dice5 />
      </button>
    </div>
  );
}

function Slider({ label, value, onChange }: Control<number>) {
  return (
    <label className="slider">
      <span className="row">
        {label}
        <span className="percent" aria-hidden="true">
          {value}%
        </span>
      </span>
      <input
        type="range"
        min="0"
        max="100"
        aria-valuetext={value + "%"}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}

export function WallpaperFields({
  draft,
}: {
  draft: ReturnType<typeof useWallpaperDraft>;
}) {
  const { value, change, processing, setProcessing } = draft;
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const light = document.body.classList.contains("day");
  const mode = backgroundMode(value);

  function selectBackground(mode: typeof value.mode) {
    setError("");
    change({ ...value, mode });
  }

  async function upload(selected: File) {
    setProcessing(true);
    setError("");
    try {
      const photo = await optimizePhoto(selected);
      change({
        ...value,
        mode: "photo",
        photo,
        dim: value.photo ? value.dim : 30,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t.unreadable);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <>
      <div className="wallpaper-preview" aria-hidden="true">
        <div />
        <div />
      </div>
      <fieldset disabled={processing}>
        <div role="group" aria-label={t.presets} className="presets">
          {(["solid", ...presets] as const).map((id) => (
            <button
              key={id}
              type="button"
              data-preset={id}
              title={t[id]}
              aria-label={t[id]}
              aria-pressed={mode === id}
              onClick={() => selectBackground(id)}
            >
              {mode === id && <Check />}
            </button>
          ))}
        </div>
        <div className="photo-actions">
          {value.photo && mode !== "photo" && (
            <button
              type="button"
              className="normal"
              onClick={() => selectBackground("photo")}
            >
              {t.usePhoto}
            </button>
          )}
          <input
            hidden
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              event.target.value = "";
              if (selected) void upload(selected);
            }}
          />
          <button
            className="normal"
            type="button"
            onClick={() => file.current?.click()}
          >
            <ImagePlus />
            {processing
              ? t.preparingPhoto
              : value.photo
                ? t.replacePhoto
                : t.choosePhoto}
          </button>
          {value.photo && mode === "photo" && (
            <button
              type="button"
              onClick={() => {
                setError("");
                change({ ...value, mode: "solid", photo: undefined, dim: 0 });
              }}
            >
              {t.removePhoto}
            </button>
          )}
        </div>
        <p>{t.photoHint}</p>
        {error && <p role="alert">{error}</p>}
        <Color
          randomLabel={t.randomPage}
          label={t.pageColor}
          value={value.color ?? (light ? "#f4f5fa" : "#0e0f15")}
          onChange={(color) => {
            setError("");
            change({ ...value, mode: "solid", color });
          }}
        />
        <Color
          randomLabel={t.randomPanel}
          label={t.panelColor}
          value={value.panel ?? (light ? "#ffffff" : "#181920")}
          onChange={(panel) => change({ ...value, panel })}
        />
        <Slider
          label={t.dim}
          value={value.dim}
          onChange={(dim) => change({ ...value, dim })}
        />
        <Slider
          label={t.transparency}
          value={value.transparency}
          onChange={(transparency) => change({ ...value, transparency })}
        />
        <button
          className="reset-background"
          type="button"
          onClick={() => {
            setError("");
            change(defaults);
          }}
        >
          <RotateCcw />
          {t.resetBackground}
        </button>
      </fieldset>
    </>
  );
}
