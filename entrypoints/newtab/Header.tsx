import { t } from "../../lib/i18n/index.ts";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { browser } from "wxt/browser";
import {
  Check,
  Search,
  Pencil,
  Settings2,
  Plus,
  Link2,
  FolderPlus,
  Layers,
  LayoutGrid,
} from "lucide-react";
import { IconButton } from "./controls";
import { SyncButton } from "./Sync";
import type { SyncStatus } from "./useLibrary";
import type { BoardView } from "./layout";

import type { Navigation } from "./useNavigation";
type Props = {
  board: BoardView;
  status: SyncStatus;
  navigation: Navigation;
  imports: ReactNode;
  reportError: (reason: unknown) => void;
};

export function Header({
  board,
  status,
  navigation,
  imports,
  reportError,
}: Props) {
  const { show, select, dialog, search, setSearch, editing, setEditing } =
    navigation;
  const dialogOpen = !!dialog;
  function openFirstResult(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || !board.query) return;
    const first = document.querySelector<HTMLAnchorElement>(".link");
    if (!first) return;
    if (event.ctrlKey || event.metaKey) {
      void browser.tabs
        .create({ url: first.href, active: false })
        .catch(reportError);
    } else first.click();
  }
  const { current, sections, space, defaultGroup } = board;
  const input = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (dialogOpen) setMenu(false);
  }, [dialogOpen]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (dialogOpen) return;
      if (menu && e.key === "Escape") {
        setMenu(false);
        document.getElementById("add")?.focus();
        return;
      }
      if (
        e.key === "/" &&
        !e.metaKey &&
        !e.ctrlKey &&
        document.activeElement !== input.current
      ) {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape") {
        setSearch("");
        setEditing(false);
        input.current?.blur();
        reportError("");
      }
    }
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [dialogOpen, menu, setSearch, setEditing, reportError]);

  return (
    <>
      <header>
        <div className="mark">
          <img width="34" height="34" src="/icons/tabora.svg" alt="" />
          Tabora
        </div>
        <label className="find">
          <Search />
          <input
            ref={input}
            placeholder={current ? t.searchIn(current.name) : t.searchAll}
            aria-label={t.searchHint}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={openFirstResult}
          />
          <kbd>/</kbd>
        </label>
        <div className="tools">
          <SyncButton status={status} onOpen={() => show({ kind: "sync" })} />
          <IconButton
            title={editing ? t.finishEditing : t.editLinks}
            click={() => setEditing(!editing)}
          >
            {editing ? <Check /> : <Pencil />}
          </IconButton>
          <IconButton title={t.customize} click={() => show({ kind: "prefs" })}>
            <Settings2 />
          </IconButton>
          <div
            className="add-menu"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
            }}
          >
            <button
              type="button"
              id="add"
              className="main"
              aria-label={t.add}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Plus /> <span>{t.add}</span>
            </button>
            {menu && (
              <div className="flyout" onClick={() => setMenu(false)}>
                <button
                  onClick={() => show({ kind: "link", group: defaultGroup })}
                >
                  <Link2 />
                  {t.link}
                </button>
                <button onClick={() => show({ kind: "group" })}>
                  <FolderPlus />
                  {t.group}
                </button>
                <button onClick={() => show({ kind: "space" })}>
                  <Layers />
                  {t.section}
                </button>
                <hr />
                {imports}
              </div>
            )}
          </div>
        </div>
      </header>
      <nav aria-label={t.sections}>
        <button
          className={!space ? "on" : ""}
          aria-pressed={!space}
          onClick={() => select(0)}
        >
          <LayoutGrid />
          {t.allSites}
        </button>
        {sections.map((section) => (
          <div
            className={"space" + (space === section.id ? " selected" : "")}
            key={section.id}
          >
            <button
              aria-pressed={space === section.id}
              onClick={() => select(section.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                show({ kind: "space", id: section.id });
              }}
            >
              <span>{section.name}</span>
            </button>
            {(space === section.id || editing) && (
              <IconButton
                title={t.editNamed(section.name)}
                click={() => show({ kind: "space", id: section.id })}
              >
                <Pencil />
              </IconButton>
            )}
          </div>
        ))}
        <IconButton
          title={t.createSection}
          click={() => show({ kind: "space" })}
        >
          <Plus />
        </IconButton>
      </nav>
      {editing && (
        <div className="edit-note">
          {t.editHint}
          <button onClick={() => setEditing(false)}>
            <Check />
            {t.done}
          </button>
        </div>
      )}
    </>
  );
}
