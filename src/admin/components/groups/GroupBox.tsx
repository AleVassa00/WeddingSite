import { useDraggable } from "@dnd-kit/core";
import { useId } from "react";
import type { Guest } from "../../../domain/guests/types";
import type { Group, OrganizationItem } from "../../../domain/groups/types";
import type { OrganizationIndex } from "../../../domain/groups/groups";
import { GroupActions } from "./GroupActions";
import { GroupGuestRow } from "./GroupGuestRow";
import { GroupIcon } from "./GroupIcons";
import { GroupDragExplorer, useGroupDropTarget } from "./GroupDragContext";
import { GroupOrderList } from "./GroupOrderList";

export interface GroupBoxActions {
  readonly open: (id: string) => void;
  readonly rename: (group: Group) => void;
  readonly create: (parentId: string) => void;
  readonly addGuests: (id: string) => void;
  readonly createInvitation: (id: string) => void;
  readonly move: (item: OrganizationItem) => void;
  readonly removeGuest: (guest: Guest) => void;
  readonly delete: (group: Group) => void;
}

interface Props {
  readonly group: Group;
  readonly index: OrganizationIndex;
  readonly expanded: ReadonlySet<string>;
  readonly onToggle: (id: string) => void;
  readonly actions: GroupBoxActions;
  readonly depth?: number;
}

export function GroupBox({ group, index, expanded, onToggle, actions, depth = 0 }: Props) {
  const contentId = useId();
  const item: OrganizationItem = { kind: "group", id: group.id };
  const { setNodeRef: setDragRef, setActivatorNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `drag:group:${group.id}`, data: { item, label: group.name } });
  const { setNodeRef: setDropRef, state: dropState, isOver } = useGroupDropTarget(group.id, group.name, depth + 1, `drop:group:${group.id}`, group.id);
  const isExpanded = expanded.has(group.id);
  const children = index.children.get(group.id) ?? [];
  const members = index.direct.get(group.id) ?? [];
  const total = index.totals.get(group.id) ?? 0;
  return <article className="admin-folder" ref={setDropRef} data-expanded={isExpanded} data-group-id={group.id} data-drop-id={`drop:group:${group.id}`} data-drop-state={dropState} data-over={isOver} data-dragging={isDragging}>
    <header className="admin-folder-header" ref={setDragRef}>
      <button type="button" className="admin-drag-handle" ref={setActivatorNodeRef} {...listeners} {...attributes}
        aria-label={`Trascina ${group.name}`} aria-roledescription="elemento spostabile" onContextMenu={event => event.preventDefault()}><GroupIcon kind="grip" /></button>
      <button type="button" className="admin-folder-toggle" aria-expanded={isExpanded} aria-controls={isExpanded ? contentId : undefined} onClick={() => onToggle(group.id)}>
        <span className="admin-folder-symbol"><GroupIcon kind={isExpanded ? "folder-open" : "folder"} /></span>
        <span><strong>{group.name}</strong><small>{total} {total === 1 ? "invitato" : "invitati"}{children.length > 0 ? ` · ${children.length} ${children.length === 1 ? "gruppo" : "gruppi"}` : ""}</small></span>
        <span className="admin-folder-chevron" aria-hidden="true"><GroupIcon kind="chevron" /></span>
      </button>
      <GroupActions name={group.name} actions={[
        { label: "Apri gruppo", icon: "folder-open", run: () => actions.open(group.id) },
        { label: "Rinomina", icon: "edit", run: () => actions.rename(group) },
        { label: "Nuovo sottogruppo", icon: "folder-plus", run: () => actions.create(group.id) },
        { label: "Aggiungi persone al gruppo", icon: "person-plus", run: () => actions.addGuests(group.id) },
        { label: "Crea inviti", icon: "invitation", run: () => actions.createInvitation(group.id) },
        { label: "Sposta", icon: "move", run: () => actions.move(item) },
        { label: "Elimina", icon: "trash", danger: true, run: () => actions.delete(group) },
      ]} />
    </header>
    {isExpanded && <div className="admin-folder-body" id={contentId}>
      {members.length > 0 && <><p className="admin-folder-content-label">{members.length} {members.length === 1 ? "persona qui" : "persone qui"}</p>
        <GroupOrderList items={members.slice(0, 5)} container={group.id} label={group.name} kind="guest" className="admin-folder-guests" endBeforeId={members[5]?.id ?? null} renderItem={guest => <GroupGuestRow guest={guest} onMove={actions.move} onRemove={actions.removeGuest} />} />
        {members.length > 5 && <button type="button" className="admin-row-action" onClick={() => actions.open(group.id)}>Vedi tutti i {members.length} invitati</button>}</>}
      {children.length > 0 && <div className="admin-folder-children">
        {depth < 2 ? <GroupOrderList items={children} container={group.id} label={group.name} kind="group" renderItem={child =>
          <GroupBox group={child} index={index} expanded={expanded} onToggle={onToggle} actions={actions} depth={depth + 1} />} />
          : <GroupDragExplorer id={group.id} label={group.name} count={children.length} onOpen={() => actions.open(group.id)} />}
      </div>}
      {children.length === 0 && members.length === 0 && <p className="admin-folder-empty">Ancora tutto da organizzare. Aggiungi persone o un sottogruppo.</p>}
      <div className="admin-folder-quick-actions">
        <button type="button" className="admin-row-action" onClick={() => actions.addGuests(group.id)}>+ Aggiungi persone al gruppo</button>
        <button type="button" className="admin-row-action" onClick={() => actions.create(group.id)}>+ Nuovo sottogruppo</button>
      </div>
    </div>}
  </article>;
}
