import { useDraggable } from "@dnd-kit/core";
import type { Guest } from "../../../domain/guests/types";
import type { OrganizationItem } from "../../../domain/groups/types";
import { attendanceLabels } from "../../guestLabels";
import { GroupActions } from "./GroupActions";
import { GroupIcon } from "./GroupIcons";

interface Props {
  readonly guest: Guest;
  readonly onMove: (item: OrganizationItem) => void;
  readonly onRemove: (guest: Guest) => void;
}

export function GroupGuestRow({ guest, onMove, onRemove }: Props) {
  const item: OrganizationItem = { kind: "guest", id: guest.id };
  const name = `${guest.firstName} ${guest.lastName}`;
  const { setNodeRef: setDragRef, setActivatorNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `drag:guest:${guest.id}`, data: { item, label: name } });
  return <div className="admin-folder-guest" ref={setDragRef} data-guest-id={guest.id} data-dragging={isDragging}>
    <button type="button" className="admin-drag-handle" ref={setActivatorNodeRef} {...listeners} {...attributes}
      aria-label={`Trascina ${name}`} aria-roledescription="elemento spostabile" onContextMenu={event => event.preventDefault()}><GroupIcon kind="grip" /></button>
    <span className="admin-guest-avatar" aria-hidden="true">{Array.from(guest.firstName.trim())[0]}{Array.from(guest.lastName.trim())[0]}</span>
    <div><strong>{name}</strong><span className={`admin-attendance admin-attendance-${guest.status}`}>{attendanceLabels[guest.status]}</span></div>
    <GroupActions name={name} actions={[
      { label: "Sposta in un gruppo", icon: "move", run: () => onMove(item) },
      ...(guest.groupId !== null ? [{ label: "Rimuovi dal gruppo", icon: "remove" as const, run: () => onRemove(guest) }] : []),
    ]} />
  </div>;
}
