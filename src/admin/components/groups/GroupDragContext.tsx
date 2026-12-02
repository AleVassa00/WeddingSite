import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import type { CollisionDetection, KeyboardCoordinateGetter, Modifier, UniqueIdentifier } from "@dnd-kit/core";
import type { Guest } from "../../../domain/guests/types";
import type { OrganizationItem } from "../../../domain/groups/types";
import { moveTargetIds } from "../../../domain/groups/groups";
import type { OrganizationIndex } from "../../../domain/groups/groups";
import { GroupIcon } from "./GroupIcons";
import { dropInstruction, resolveDropTarget } from "./dropTargets.ts";
import type { DropIntent, DropTarget } from "./dropTargets.ts";

interface DragItem { readonly item: OrganizationItem; readonly label: string }
const DragState = createContext<{ active: DragItem | null; allowed: ReadonlySet<string | null> }>({ active: null, allowed: new Set() });
export const useGroupDragState = () => useContext(DragState);

const keepPreviewVisible: Modifier = ({ transform, overlayNodeRect, windowRect }) => {
  if (!overlayNodeRect || !windowRect) return transform;
  return { ...transform,
    x: Math.max(8 - overlayNodeRect.left, Math.min(transform.x, windowRect.width - overlayNodeRect.right - 8)),
    y: Math.max(8 - overlayNodeRect.top, Math.min(transform.y, windowRect.height - overlayNodeRect.bottom - 8)) };
};

function keyboardCoordinates(event: KeyboardEvent, { context, currentCoordinates }: Parameters<KeyboardCoordinateGetter>[1], select: (id: UniqueIdentifier) => void) {
  if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.code)) return;
  const targets = context.droppableContainers.getEnabled().filter(container => container.data.current?.valid && container.node.current);
  targets.sort((a, b) => a.node.current!.compareDocumentPosition(b.node.current!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  const previous = targets.findIndex(container => container.id === context.over?.id);
  const direction = event.code === "ArrowDown" || event.code === "ArrowRight" ? 1 : -1;
  const next = targets[previous < 0 ? (direction > 0 ? 0 : targets.length - 1) : (previous + direction + targets.length) % targets.length];
  if (!next || !context.collisionRect) return;
  select(next.id);
  next.node.current!.scrollIntoView({ block: "nearest", behavior: "instant" });
  const rect = next.node.current!.getBoundingClientRect();
  return { x: currentCoordinates.x + rect.left + rect.width / 2 - (context.collisionRect.left + context.collisionRect.width / 2),
    y: currentCoordinates.y + rect.top + rect.height / 2 - (context.collisionRect.top + context.collisionRect.height / 2) };
}

interface Props {
  readonly index: OrganizationIndex;
  readonly guests: readonly Guest[];
  readonly onMove: (item: OrganizationItem, destination: string | null) => void;
  readonly onExpand: (id: string) => void;
  readonly onFocus: (id: string | null) => void;
  readonly children: ReactNode;
}

export function GroupDragContext({ index, guests, onMove, onExpand, onFocus, children }: Props) {
  const [active, setActive] = useState<DragItem | null>(null);
  const [hovered, setHovered] = useState<DropTarget | null>(null);
  const [notice, setNotice] = useState("");
  const [minimumHeight, setMinimumHeight] = useState(0);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const keyboardTarget = useRef<UniqueIdentifier | null>(null);
  const coordinateGetter = useCallback<KeyboardCoordinateGetter>((event, args) => keyboardCoordinates(event, args, id => { keyboardTarget.current = id; }), []);
  const collisions = useCallback<CollisionDetection>(args => {
    // Cached rectangles assume normal scrolling. Native hit testing also respects
    // sticky navigation, nested boxes and boxes expanded during an active drag.
    if (args.pointerCoordinates) {
      const element = document.elementFromPoint(args.pointerCoordinates.x, args.pointerCoordinates.y);
      if (element?.closest(".admin-action-sheet")) return [];
      const path: string[] = [];
      for (let node = element?.closest<HTMLElement>("[data-drop-id]"); node; node = node.parentElement?.closest<HTMLElement>("[data-drop-id]")) path.push(node.dataset.dropId!);
      const target = resolveDropTarget(path, new Map(args.droppableContainers.map(container => [String(container.id), container])));
      return target ? [{ id: target.id }] : [];
    }
    const target = args.droppableContainers.find(container => container.id === keyboardTarget.current && container.data.current?.valid);
    return target ? [{ id: target.id }] : [];
  }, []);
  const allowed = useMemo(() => active ? moveTargetIds(index, guests, active.item) : new Set<string | null>(), [index, guests, active]);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter, scrollBehavior: "auto" }));

  useEffect(() => {
    if (!active || !hovered?.valid || (!hovered.expandId && hovered.focusId === undefined)) return;
    const timer = window.setTimeout(() => {
      if (hovered.focusId !== undefined) {
        setMinimumHeight(previous => Math.max(previous, surfaceRef.current?.getBoundingClientRect().height ?? 0));
        onFocus(hovered.focusId);
      } else onExpand(hovered.expandId!);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [active, hovered, onExpand, onFocus]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return <DragState.Provider value={{ active, allowed }}>
    <DndContext sensors={sensors} collisionDetection={collisions} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      autoScroll={{ threshold: { x: 0.1, y: 0.14 }, acceleration: 6, interval: 10, layoutShiftCompensation: false }}
      accessibility={{
        screenReaderInstructions: { draggable: "Per spostare premi Spazio o Invio sulla maniglia, usa le frecce per scegliere una destinazione e conferma con Spazio o Invio. Escape annulla. Puoi anche usare il menu Azioni." },
        announcements: {
          onDragStart: event => `Stai spostando ${event.active.data.current?.label}. Scegli una destinazione.`,
          onDragOver: event => event.over ? (event.over.data.current?.valid ? `${dropInstruction(event.over.data.current as DropTarget)}. Rilascia per spostare.` : "Spostamento non consentito in questa posizione.") : "Nessuna destinazione selezionata.",
          onDragEnd: event => event.over?.data.current?.valid ? "Spostamento confermato." : "Spostamento annullato. Nessuna modifica.",
          onDragCancel: () => "Trascinamento annullato. Nessuna modifica.",
        },
      }}
      onDragStart={event => { keyboardTarget.current = null; setMinimumHeight(surfaceRef.current?.getBoundingClientRect().height ?? 0); setActive(event.active.data.current as DragItem); setNotice(""); }}
      onDragOver={event => setHovered(event.over?.data.current as DropTarget ?? null)}
      onDragCancel={() => { setActive(null); setHovered(null); setNotice("Trascinamento annullato."); }}
      onDragEnd={event => {
        const target = event.over?.data.current as DropTarget | undefined;
        const item = active ?? event.active.data.current as DragItem;
        if (target?.valid) {
          const top = window.scrollY;
          onMove(item.item, target.destination);
          requestAnimationFrame(() => window.scrollTo({ top, behavior: "instant" }));
          setNotice("");
        } else setNotice("Spostamento annullato. Nessuna modifica.");
        setActive(null); setHovered(null);
      }}>
      <div ref={surfaceRef} className={active ? "admin-group-dragging" : undefined} style={active ? { minHeight: minimumHeight } : undefined}>
        {children}
        <p className="admin-drag-status" role="status">{active ? (hovered ? (hovered.valid ? dropInstruction(hovered) : "Qui non puoi spostare questo elemento") : "Scegli un gruppo oppure una zona di rilascio") : notice}</p>
      </div>
      <DragOverlay dropAnimation={null} transition="none" adjustScale={false} modifiers={[keepPreviewVisible]} style={{ pointerEvents: "none" }} zIndex={1000}>
        {active && <div className="admin-drag-preview" data-drag-preview><GroupIcon kind={active.item.kind === "group" ? "folder" : "person"} /><span>{active.label}<small>In spostamento</small></span></div>}
      </DragOverlay>
    </DndContext>
  </DragState.Provider>;
}

export function useGroupDropTarget(destination: string | null, label: string, depth: number, id: string, expandId?: string, intent: DropIntent = "inside", focusId?: string | null) {
  const { active, allowed } = useGroupDragState();
  const valid = active !== null && allowed.has(destination);
  const { setNodeRef, isOver } = useDroppable({ id, data: { destination, label, valid, depth, expandId, intent, focusId } satisfies DropTarget });
  return { setNodeRef, isOver, state: active ? (valid ? "valid" : "invalid") : "idle" };
}

export function GroupDragExplorer({ id, label, count, onOpen }: { readonly id: string; readonly label: string; readonly count: number; readonly onOpen: () => void }) {
  const { active } = useGroupDragState();
  const targetId = `drop:explore:${id}`;
  const { setNodeRef, isOver, state } = useGroupDropTarget(id, label, 0, targetId, undefined, "inside", id);
  return <button type="button" className="admin-button admin-folder-explore" ref={setNodeRef} data-drop-id={targetId} data-drop-state={state} data-over={isOver} onClick={onOpen}>
    {active ? "Resta qui per continuare dentro il gruppo" : (count === 1 ? "Esplora il gruppo contenuto" : `Esplora i ${count} gruppi contenuti`)} →
  </button>;
}

export function GroupDropNavigation({ destination, label, onNavigate, id, focusDestination }: { readonly destination: string | null; readonly label: string; readonly onNavigate: () => void; readonly id: string; readonly focusDestination?: string | null }) {
  const { active } = useGroupDragState();
  const { setNodeRef: setDropRef, state: dropState, isOver } = useGroupDropTarget(destination, label, 1000, id, undefined, "outside", focusDestination);
  return <button type="button" className="admin-drop-navigation" ref={setDropRef} data-drop-state={dropState} data-over={isOver} data-drop-id={id} onClick={() => { if (!active) onNavigate(); }}>
    <span aria-hidden="true">↶</span><span>{label}</span>
  </button>;
}
