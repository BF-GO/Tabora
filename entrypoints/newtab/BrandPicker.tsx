import { t } from "../../lib/i18n/index.ts";
import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { brands, brandFor, brandClass } from "../../lib/brands";
import { url, type Link } from "../../lib/model";

export default function BrandPicker({ link }: { link?: Link }) {
  const [name, rename] = useState(link?.n ?? "");
  const [address, change] = useState(link?.u ?? "");
  const [chosen, choose] = useState(link?.brand ?? "");
  const [expanded, expand] = useState(false);
  const [filter, search] = useState("");
  let normalized = "https://unknown.invalid/";
  try {
    normalized = url(address);
  } catch {
    // При вводе адрес может быть неполным. Пока подбираем значок по названию.
  }
  const key = chosen || brandFor(name, normalized);
  const selected = brands.find((item) => item.key === key);
  const match = brandFor(filter, "https://unknown.invalid/");
  const filtered = brands.filter(
    (item) =>
      item.key === match ||
      item.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  function pick(value: string) {
    choose(value);
    expand(false);
    search("");
  }
  return (
    <>
      <label>
        {t.name}
        <input
          name="name"
          required
          maxLength={240}
          value={name}
          onChange={(e) => rename(e.target.value)}
          autoFocus
        />
      </label>
      <label>
        {t.address}
        <input
          name="url"
          required
          placeholder="https://"
          value={address}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <input type="hidden" name="brand" value={chosen} />
      <div className="brand-picker">
        <button
          type="button"
          className="normal"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {selected ? (
            <img
              alt=""
              className={brandClass(selected.key)}
              src={"/sites/" + selected.key + ".svg"}
            />
          ) : (
            <Sparkles />
          )}
          <span>
            {chosen ? t.icon : t.automatic}
            {selected ? " · " + selected.name : ""}
          </span>
          <ChevronDown />
        </button>
        {expanded && (
          <div className="brand-list">
            <input
              type="search"
              autoFocus
              aria-label={t.iconSearch}
              placeholder={t.findLogo}
              value={filter}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  expand(false);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered[0]) pick(filtered[0].key);
                }
              }}
            />
            <button type="button" onClick={() => pick("")}>
              <Sparkles />
              {t.autoIcon}
            </button>
            <div>
              {filtered.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={chosen === item.key}
                  title={item.name}
                  onClick={() => pick(item.key)}
                >
                  <img
                    alt=""
                    loading="lazy"
                    className={brandClass(item.key)}
                    src={"/sites/" + item.key + ".svg"}
                  />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
            {!filtered.length && <p>{t.noMatches}</p>}
          </div>
        )}
      </div>
    </>
  );
}
