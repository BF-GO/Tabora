import { t } from "../../lib/i18n/index.ts";
import type React from "react";
import {
  Plus,
  Pin,
  Folder,
  ChevronDown,
  LayoutGrid,
  List,
  Ellipsis,
  ArrowUpRight,
  Cloud,
} from "lucide-react";
import type { Group, Link } from "../../lib/model";
import { groupLabel } from "../../lib/pins";
import { template } from "../../lib/templates";
import { icons, IconButton } from "./controls";
import { SiteIcon } from "./Favicon";
import { activateOrCreate } from "./OpenTabs";
import { storageLabel } from "./Sync";
import { moveOnBoard, type BoardView } from "./layout";
import type { LibraryStore } from "./useLibrary";
import type { Navigation } from "./useNavigation";
import type { Permissions } from "./Permissions";

type Props = {
  board: BoardView;
  store: LibraryStore;
  navigation: Navigation;
  permissions: Permissions;
  openUrls: Set<string>;
  imports: React.ReactNode;
};

function EmptyBoard({
  board,
  newTab,
  show,
  imports,
}: {
  board: BoardView;
  newTab: boolean;
  show: Navigation["show"];
  imports: React.ReactNode;
}) {
  const { query, showBar, pins, groups, current } = board;
  if (query)
    return (
      <div className="empty">
        {t.noResults}{" "}
        <a
          className="normal"
          href={"https://www.google.com/search?q=" + encodeURIComponent(query)}
          target={newTab ? "_blank" : undefined}
          rel="noreferrer"
        >
          {t.searchGoogle} <ArrowUpRight />
        </a>
      </div>
    );
  if (showBar && pins.length) return null;
  return (
    <div className="welcome">
      <img alt="" src="/icons/tabora.svg" />
      <h1>{groups.length ? t.empty : t.welcome}</h1>
      <p>{current ? t.emptySection(current.name) : t.getStarted}</p>
      <div className="choices">
        <button className="main" onClick={() => show({ kind: "group" })}>
          <Plus />
          {t.createGroup}
        </button>
        {imports}
        <button className="normal" onClick={() => show({ kind: "sync" })}>
          <Cloud />
          {storageLabel()}
        </button>
      </div>
      {!groups.length && (
        <button
          className="template"
          onClick={() => show({ kind: "import", data: template() })}
        >
          {t.browseGroups} <ArrowUpRight />
        </button>
      )}
    </div>
  );
}

export function Board({
  board,
  store,
  navigation,
  permissions,
  openUrls,
  imports,
}: Props) {
  const {
    groupById,
    quick,
    showBar,
    pins,
    available,
    columns,
    groupCount,
    linkCount,
  } = board;
  const { editing, show, setSearch } = navigation;
  const { commit, reportError } = store;
  const newTab = !!store.library.prefs.newTab;
  const visibleColumns = columns.filter((column) => column.length > 0);

  function change(group: Group, patch: Partial<Group>) {
    void commit((draft) => {
      const target = draft.groups.find(
        (item) => item.id === group.id && !item.deleted,
      );
      if (target) Object.assign(target, patch);
    }).catch(reportError);
  }
  function drop(event: React.DragEvent, group: Group, before?: Link) {
    event.preventDefault();
    event.stopPropagation();
    const id = event.dataTransfer.getData("application/x-links-id");
    if (id)
      void commit((draft) => moveOnBoard(draft, id, group, before)).catch(
        reportError,
      );
  }
  function renderLink(link: Link, pin = false) {
    const group = groupById.get(link.group)!;
    const caption =
      link.caption || (quick.has(link.group) && link.pin === null);
    const isOpen = permissions.tabs && openUrls.has(new URL(link.u).href);
    const modify = () => show({ kind: "link", group, link });
    return (
      <a
        key={link.id}
        data-id={link.id}
        className={pin ? "pin" + (caption ? " label" : "") : "link"}
        href={link.u}
        data-open={isOpen || undefined}
        title={
          permissions.history || permissions.tabs
            ? undefined
            : link.n + " · " + link.u
        }
        aria-label={link.n}
        target={newTab ? "_blank" : undefined}
        rel="noreferrer"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.clearData();
          e.dataTransfer.setData("application/x-links-id", link.id);
        }}
        onDragOver={(e) => {
          if (!pin) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!pin) drop(e, group, link);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          modify();
        }}
        onClick={(e) => {
          if (editing || e.altKey) {
            e.preventDefault();
            modify();
          } else if (
            permissions.tabs &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.shiftKey &&
            e.button === 0
          ) {
            e.preventDefault();
            void activateOrCreate(e.currentTarget.href, newTab).catch(
              reportError,
            );
          }
        }}
      >
        <SiteIcon link={link} />
        {(!pin || caption) && <span>{link.n}</span>}
      </a>
    );
  }

  function renderGroup({ group, items }: { group: Group; items: Link[] }) {
    const Icon = Object.hasOwn(icons, group.icon) ? icons[group.icon]! : Folder;
    const fold = group.fold && !board.query;
    return (
      <section
        key={group.id}
        className={fold ? "fold" : ""}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => drop(e, group)}
      >
        <div className="heading">
          <button
            className="title"
            draggable
            onDragStart={(e) =>
              e.dataTransfer.setData("application/x-links-id", group.id)
            }
            aria-expanded={!fold}
            onClick={() => {
              if (board.query) setSearch("");
              change(group, { fold: !fold });
            }}
          >
            <i style={{ "--tint": group.color } as React.CSSProperties}>
              <Icon />
            </i>
            <span>{groupLabel(group)}</span>
            <em>{items.length}</em>
            <ChevronDown />
          </button>
          <div className="actions">
            <IconButton
              title={group.list ? t.asButtons : t.asList}
              click={() => change(group, { list: !group.list })}
            >
              {group.list ? <LayoutGrid /> : <List />}
            </IconButton>
            <IconButton
              title={t.addLink}
              click={() => show({ kind: "link", group })}
            >
              <Plus />
            </IconButton>
            <IconButton
              title={t.editGroup}
              click={() => show({ kind: "group", group })}
            >
              <Ellipsis />
            </IconButton>
          </div>
        </div>
        {!fold && (
          <div className={"links " + (group.list ? "list" : "")}>
            {items.length ? (
              items.map((link) => renderLink(link))
            ) : (
              <button onClick={() => show({ kind: "link", group })}>
                <Plus />
                {t.addLink}
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  return (
    <>
      {showBar && (
        <div className={quick.size ? "pins merged" : "pins"}>
          <b>
            <Pin />
            {t.pinned}
          </b>
          {pins.map((link) => renderLink(link, true))}
          {available.length > 0 && (
            <IconButton title={t.pinSite} click={() => show({ kind: "pin" })}>
              <Plus />
            </IconButton>
          )}
        </div>
      )}

      {groupCount === 0 ? (
        <EmptyBoard
          board={board}
          newTab={newTab}
          show={show}
          imports={imports}
        />
      ) : (
        <>
          <main
            id="board"
            style={{
              gridTemplateColumns: `repeat(${visibleColumns.length},minmax(0,1fr))`,
            }}
          >
            {visibleColumns.map((column, index) => (
              <div key={index} className="col">
                {column.map(renderGroup)}
              </div>
            ))}
          </main>
          <footer>
            <span>{t.counts(groupCount, linkCount)}</span>
            <span>
              {editing ? (
                <>
                  <kbd>Esc</kbd> {t.finishEditing}
                </>
              ) : (
                <>
                  <kbd>/</kbd> {t.search} <kbd>Alt</kbd> {t.shortcut}
                </>
              )}
            </span>
          </footer>
        </>
      )}
    </>
  );
}
