import { t, language } from "../../lib/i18n/index.ts";
import { useEffect, useState, useRef, useLayoutEffect } from "react";
import { browser } from "wxt/browser";
import { Clock3 } from "lucide-react";

function format(time: number) {
  if (!time) return t.noVisits;
  const date = new Date(time),
    today = new Date(),
    yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const day =
    date.toDateString() === today.toDateString()
      ? t.today
      : date.toDateString() === yesterday.toDateString()
        ? t.yesterday
        : date.toLocaleDateString(language);
  return t.visited(
    day,
    date.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }),
  );
}
async function lastVisit(url: string) {
  try {
    const visits = await browser.history.getVisits({ url });
    const last = visits.reduce(
      (latest, visit) => Math.max(latest, visit.visitTime ?? 0),
      0,
    );
    return format(last);
  } catch {
    return t.historyUnavailable;
  }
}

type Tip = {
  anchor: HTMLAnchorElement;
  url: string;
  name: string;
  date: string;
};
export function VisitTooltip({
  history,
  urls,
}: {
  history: boolean;
  urls: Set<string>;
}) {
  const [tip, setTip] = useState<Tip>();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let current: HTMLAnchorElement | undefined,
      timer: number | undefined,
      requestId = 0;
    function hide() {
      requestId++;
      window.clearTimeout(timer);
      current?.removeAttribute("aria-describedby");
      current = undefined;
      setTip(undefined);
    }
    function enter(e: Event) {
      const anchor =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>("a[data-id]")
          : null;
      if (!anchor || current === anchor) return;
      if (e.type === "focusin" && !anchor.matches(":focus-visible")) return;
      hide();
      current = anchor;
      const url = anchor.href,
        id = requestId;
      timer = window.setTimeout(async () => {
        if (!anchor.isConnected || anchor.href !== url || id !== requestId)
          return;
        const date = history ? await lastVisit(url) : "";
        if (
          id !== requestId ||
          !anchor.isConnected ||
          anchor.href !== url ||
          document.hidden
        )
          return;
        anchor.setAttribute("aria-describedby", "visit-tooltip");
        setTip({
          anchor,
          url,
          name: anchor.getAttribute("aria-label") || url,
          date,
        });
      }, 300);
    }
    function leave(e: MouseEvent | FocusEvent) {
      if (
        current &&
        e.target instanceof Node &&
        current.contains(e.target) &&
        !(e.relatedTarget instanceof Node && current.contains(e.relatedTarget))
      )
        hide();
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true };
    document.addEventListener("mouseover", enter, options);
    document.addEventListener("mouseout", leave, options);
    document.addEventListener("focusin", enter, options);
    document.addEventListener("focusout", leave, options);
    for (const name of [
      "scroll",
      "resize",
      "blur",
      "keydown",
      "pointerdown",
      "dragstart",
      "visibilitychange",
    ])
      window.addEventListener(name, hide, options);
    return () => {
      controller.abort();
      hide();
    };
  }, [history, language]);
  useLayoutEffect(() => {
    if (!tip || !ref.current) return;
    const node = ref.current,
      box = tip.anchor.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(box.left, innerWidth - node.offsetWidth - 8),
    );
    const top =
      box.bottom + 9 + node.offsetHeight <= innerHeight - 8
        ? box.bottom + 9
        : Math.max(8, box.top - node.offsetHeight - 9);
    node.style.transform = "translate(" + left + "px," + top + "px)";
  }, [tip, urls]);
  if (!tip) return null;
  return (
    <div id="visit-tooltip" ref={ref} role="tooltip">
      <strong>{tip.name}</strong>
      <div dir="ltr">{tip.url}</div>
      {urls.has(tip.url) && <span className="is-open">● {t.alreadyOpen}</span>}
      {tip.date && (
        <span>
          <Clock3 size={15} />
          {tip.date}
        </span>
      )}
    </div>
  );
}
