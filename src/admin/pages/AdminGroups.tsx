import { useCallback, useMemo, useRef, useState } from "react";
import type { GroupsController, GroupOutcome } from "../../application/groups/contracts";
import { groupPath, indexOrganization } from "../../domain/groups/groups";
import { selectGuests } from "../../domain/guests/guests";
import type { Group, OrganizationItem } from "../../domain/groups/types";
import { GroupFormDialog } from "../components/GroupFormDialog";
import { GroupDeleteDialog } from "../components/GroupDeleteDialog";
import { AssignGuestsDialog } from "../components/AssignGuestsDialog";
import { GroupMoveDialog } from "../components/GroupMoveDialog";
import { GroupBox } from "../components/groups/GroupBox";
import type { GroupBoxActions } from "../components/groups/GroupBox";
import { GroupDragContext, GroupDropNavigation, useGroupDragState, useGroupDropTarget } from "../components/groups/GroupDragContext";
import { GroupOrderList } from "../components/groups/GroupOrderList";
import { GroupGuestRow } from "../components/groups/GroupGuestRow";
import type { Guest } from "../../domain/guests/types";
import type { OrganizationIndex } from "../../domain/groups/groups";

type Modal = (
  | { readonly mode: "form"; readonly group: Group | null; readonly parentId: string | null }
  | { readonly mode: "delete"; readonly group: Group }
  | { readonly mode: "assign"; readonly target: string | null; readonly ids: readonly string[] }
  | { readonly mode: "move"; readonly item: OrganizationItem }
) & { readonly initialOutcome: GroupOutcome | null };

export function AdminGroups({ controller }: { readonly controller: GroupsController }) {
  const { groups, guests, outcome } = controller;
  const index = useMemo(() => indexOrganization(groups, guests, controller.order), [groups, guests, controller.order]);
  const [context, setContext] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [modal, setModal] = useState<Modal | null>(null);
  const contextRef = useRef<HTMLHeadingElement>(null);
  const membersRef = useRef<HTMLDivElement>(null);
  const current = context !== null ? index.byId.get(context) ?? null : null;
  const currentId = current?.id ?? null;
  const path = groupPath(index, currentId);
  const children = index.children.get(currentId) ?? [];
  const changedOutcome = outcome !== modal?.initialOutcome ? outcome : null;
  const activeModal = changedOutcome && changedOutcome.kind !== "error" ? null : modal;
  const expand = useCallback((id: string) => setExpanded(previous => previous.has(id) ? previous : new Set([...previous, id])), []);
  const focusDuringDrag = useCallback((id: string | null) => {
    const trayTop = document.querySelector<HTMLElement>(".admin-drop-tray-floating")?.getBoundingClientRect().top;
    setContext(id); setExpanded(new Set());
    requestAnimationFrame(() => {
      if (id === null && trayTop !== undefined) {
        const tray = document.querySelector<HTMLElement>(".admin-drop-tray-floating");
        if (tray) window.scrollBy({ top: tray.getBoundingClientRect().top - trayTop, behavior: "instant" });
      } else contextRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }, []);

  function navigate(id: string | null) {
    setContext(id); setExpanded(new Set());
    requestAnimationFrame(() => contextRef.current?.focus({ preventScroll: true }));
  }
  function form(group: Group | null, parentId: string | null) {
    setModal({ mode: "form", group, parentId, initialOutcome: outcome });
  }
  function assign(target: string | null, ids: readonly string[] = []) {
    setModal({ mode: "assign", target, ids, initialOutcome: outcome });
  }
  const actions: GroupBoxActions = {
    open: navigate,
    rename: group => form(group, group.parentGroupId),
    create: id => form(null, id),
    addGuests: id => assign(id),
    move: item => setModal({ mode: "move", item, initialOutcome: outcome }),
    removeGuest: guest => assign(null, [guest.id]),
    delete: group => setModal({ mode: "delete", group, initialOutcome: outcome }),
  };

  return <>
    <div className="admin-page-heading admin-guests-heading admin-groups-heading">
      <div><h1>Gruppi</h1><p>Le persone del vostro invito, organizzate come preferite.</p></div>
    </div>
    <div className="admin-groups-overview" aria-label="Organizzazione degli invitati">
      <span><strong>{index.totalGroups}</strong> gruppi</span><span><strong>{index.groupedGuests}</strong> invitati organizzati</span>
      <button type="button" onClick={() => { navigate(null); requestAnimationFrame(() => membersRef.current?.scrollIntoView({ block: "start", behavior: "instant" })); }}><strong>{index.ungroupedGuests}</strong> senza gruppo ↓</button>
    </div>
    {outcome && <div className="admin-group-feedback-row"><p role={outcome.kind === "error" ? "alert" : "status"}>{outcome.message}</p>
      {controller.canUndoMove && <button type="button" className="admin-row-action" onClick={() => {
        controller.undoMove();
        requestAnimationFrame(() => contextRef.current?.focus({ preventScroll: true }));
      }}>Annulla spostamento</button>}
    </div>}
    <GroupDragContext index={index} guests={guests} onMove={controller.moveItem} onExpand={expand} onFocus={focusDuringDrag}>
      <GroupNavigation current={current} parentName={current?.parentGroupId ? index.byId.get(current.parentGroupId)!.name : null} onNavigate={navigate} />
      {current && <nav className="admin-group-breadcrumb" aria-label="Percorso dei gruppi">
        {path.length > 3 && <details><summary>… {path.length - 2} gruppi</summary><ol>{path.slice(0, -2).map(group => <li key={group.id}><button type="button" onClick={() => navigate(group.id)}>{group.name}</button></li>)}</ol></details>}
        {(path.length > 3 ? path.slice(-2) : path).map(group => <button key={group.id} type="button" onClick={() => navigate(group.id)} aria-current={group.id === currentId ? "location" : undefined}>{group.name}</button>)}
      </nav>}
      <div className="admin-group-context-heading"><h2 ref={contextRef} tabIndex={-1}>{current?.name ?? "I vostri gruppi"}</h2>
        <button type="button" className="admin-button admin-button-primary" onClick={() => form(null, currentId)}>+ Nuovo gruppo</button>
      </div>
      <p className="admin-drag-hint">Tocca un gruppo per esplorarlo. Per spostare, tieni premuta la maniglia oppure usa il menu •••.</p>
      <div className="admin-groups-columns">
        <section className="admin-folder-collection" aria-label="Gruppi da esplorare">
          <GroupOrderList items={children} container={currentId} label={current?.name ?? "Tutti i gruppi"} kind="group" renderItem={group =>
            <GroupBox group={group} index={index} expanded={expanded} actions={actions} onToggle={id => {
            setExpanded(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
          }} />} />
          {children.length >= 6 && <button type="button" className="admin-folder-create" onClick={() => form(null, currentId)}>+ Nuovo gruppo</button>}
        </section>
        <div ref={membersRef} key={currentId === null ? "context:root" : `context:group:${currentId}`} className="admin-group-members-anchor">
          <GroupMembers index={index} current={current} lastMove={controller.lastMove} onMove={actions.move} onRemove={actions.removeGuest} onAdd={() => assign(currentId)} />
        </div>
      </div>
    </GroupDragContext>
    {activeModal?.mode === "form" && <GroupFormDialog group={activeModal.group} parentId={activeModal.parentId} index={index} outcome={changedOutcome} onSave={controller.saveGroup} onDismiss={() => setModal(null)} />}
    {activeModal?.mode === "delete" && <GroupDeleteDialog group={activeModal.group} index={index} outcome={changedOutcome} onDelete={controller.deleteGroup} onDismiss={() => setModal(null)} />}
    {activeModal?.mode === "assign" && <AssignGuestsDialog guests={guests} index={index} initialTarget={activeModal.target} initialIds={activeModal.ids} outcome={changedOutcome} onAssign={controller.assignGuests} onDismiss={() => setModal(null)} />}
    {activeModal?.mode === "move" && <GroupMoveDialog item={activeModal.item} guests={guests} index={index} outcome={changedOutcome} onMove={controller.moveItem} onDismiss={() => setModal(null)} />}
  </>;
}

function GroupMembers({ index, current, lastMove, onMove, onRemove, onAdd }: {
  readonly index: OrganizationIndex; readonly current: Group | null;
  readonly lastMove: GroupsController["lastMove"];
  readonly onMove: (item: OrganizationItem) => void; readonly onRemove: (guest: Guest) => void; readonly onAdd: () => void;
}) {
  const [query, setQuery] = useState("");
  const [pagination, setPagination] = useState({ page: 1, move: lastMove });
  const listRef = useRef<HTMLDivElement>(null);
  function showPage(next: number) {
    setPagination({ page: next, move: lastMove });
    listRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }
  const title = current ? "Invitati qui" : "Invitati senza gruppo";
  const { setNodeRef: setDropRef, state: dropState, isOver } = useGroupDropTarget(current?.id ?? null, current?.name ?? "Senza gruppo", 0, "drop:members", undefined, current ? "inside" : "outside");
  // The target lives inside the scrollable region so dnd-kit discovers that
  // ancestor as well as the page. A target on the panel alone misses the list.
  const { setNodeRef: setListDropRef, state: listDropState, isOver: listIsOver } = useGroupDropTarget(current?.id ?? null, current?.name ?? "Senza gruppo", 0, "drop:members:list", undefined, current ? "inside" : "outside");
  const members = index.direct.get(current?.id ?? null) ?? [];
  const filtered = useMemo(() => {
    const members = index.direct.get(current?.id ?? null) ?? [];
    const matching = selectGuests(members, { query, status: "all", sort: "asc" });
    const ids = new Set(matching.map(guest => guest.id));
    return current ? members.filter(guest => ids.has(guest.id)) : matching;
  }, [index, current, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const movedIndex = lastMove?.item.kind === "guest" && lastMove.to === (current?.id ?? null)
    ? filtered.findIndex(guest => guest.id === lastMove.item.id) : -1;
  const page = lastMove !== pagination.move && movedIndex >= 0 ? Math.floor(movedIndex / 20) + 1 : pagination.page;
  const activePage = Math.min(page, pages);
  return <section className="admin-members-panel" aria-label={title} ref={setDropRef} data-drop-state={dropState} data-over={isOver} data-drop-id="drop:members">
    <header><h3>{title} <span>({members.length})</span></h3><button type="button" className="admin-row-action" onClick={onAdd}>{current ? "Aggiungi" : "Organizza"}</button></header>
    {members.length > 0 && <label className="admin-field admin-group-member-search">Cerca invitati
      <input type="search" value={query} onChange={event => { setQuery(event.target.value); showPage(1); }} />
    </label>}
    <div ref={listRef} className="admin-members-list" tabIndex={0} role="region" aria-label={`Elenco: ${title.toLowerCase()}`}>
      <GroupOrderList items={filtered.slice((activePage - 1) * 20, activePage * 20)} container={current?.id ?? null} label={current?.name ?? "Senza gruppo"} kind="guest" className="admin-folder-guests" layoutKey={JSON.stringify([activePage, query])} onNode={setListDropRef} dropId="drop:members:list" dropState={listDropState} isOver={listIsOver} endBeforeId={filtered[activePage * 20]?.id ?? null} renderItem={guest => <GroupGuestRow guest={guest} onMove={onMove} onRemove={onRemove} />} />
    </div>
    {filtered.length === 0 && <p className="admin-folder-empty">{members.length ? "Nessun invitato trovato." : "Non ci sono ancora persone qui."}</p>}
    {pages > 1 && <nav className="admin-pagination" aria-label="Pagine degli invitati nel gruppo"><button type="button" className="admin-button" disabled={activePage === 1} onClick={() => showPage(activePage - 1)}>Precedente</button><span>{activePage} / {pages}</span><button type="button" className="admin-button" disabled={activePage === pages} onClick={() => showPage(activePage + 1)}>Successiva</button></nav>}
  </section>;
}

function GroupNavigation({ current, parentName, onNavigate }: { readonly current: Group | null; readonly parentName: string | null; readonly onNavigate: (id: string | null) => void }) {
  const { active, from } = useGroupDragState();
  if (!current && (!active || from === null)) return null;
  return <div className={`admin-drop-tray-slot${current ? " admin-drop-tray-slot-focused" : ""}${active ? " admin-drop-tray-slot-active" : ""}`}>
    <nav className={`admin-drop-tray${active ? " admin-drop-tray-floating" : ""}`} aria-label="Navigazione e destinazioni degli spostamenti">
      <GroupDropNavigation id="drop:all" destination={null} label={active ? (from === null ? "Torna a tutti i gruppi" : "Fuori dai gruppi") : "Tutti i gruppi"} onNavigate={() => onNavigate(null)} focusDestination={active && current ? null : undefined} />
      {current?.parentGroupId && <GroupDropNavigation id="drop:up" destination={current.parentGroupId} label={`Indietro a ${parentName}`} onNavigate={() => onNavigate(current.parentGroupId)} />}
    </nav>
  </div>;
}
