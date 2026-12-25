import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MeasuringStrategy, MouseSensor, TouchSensor, TraversalOrder, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import type { CollisionDetection, KeyboardCoordinateGetter, Modifier, UniqueIdentifier } from "@dnd-kit/core";
import type { Guest } from "../../../domain/guests/types";
import type { OrganizationItem } from "../../../domain/groups/types";
import { itemContainer, moveTargetIds } from "../../../domain/groups/groups";
import type { OrganizationIndex } from "../../../domain/groups/groups";
import { GroupIcon } from "./GroupIcons";
import { dropInstruction, resolveDropTarget } from "./dropTargets.ts";
import type { DropIntent, DropTarget } from "./dropTargets.ts";

interface DragItem { readonly item: OrganizationItem; readonly label: string; readonly height: number }
interface Projection { readonly item: DragItem; readonly target: DropTarget }
const DragState = createContext<{ active: DragItem | null; allowed: ReadonlySet<string | null>; from: string | null; projection: Projection | null; notice: string }>({ active: null, allowed: new Set(), from: null, projection: null, notice: "" });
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
  readonly onMove: (item: OrganizationItem, destination: string | null, beforeId?: string | null) => void;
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
  const lastHit = useRef<{ x: number; y: number; scroll: string; id: UniqueIdentifier } | null>(null);
  const coordinateGetter = useCallback<KeyboardCoordinateGetter>((event, args) => keyboardCoordinates(event, args, id => { keyboardTarget.current = id; }), []);
  const collisions = useCallback<CollisionDetection>(args => {
    // Cached rectangles assume normal scrolling. Native hit testing also respects
    // sticky navigation, nested boxes and boxes expanded during an active drag.
    if (args.pointerCoordinates) {
      const { x, y } = args.pointerCoordinates;
      const scroll = `${window.scrollY}:${Array.from(document.querySelectorAll(".admin-members-list")).map(node => node.scrollTop).join(",")}`;
      const last = lastHit.current;
      // Only a sortable reservation pins its intent during reprojection.
      // Inside/explore targets must still discover controls revealed below
      // a stationary pointer by expansion or a focused-view change.
      const previous = last && args.droppableContainers.find(container => container.id === last.id);
      if (last && last.x === x && last.y === y && last.scroll === scroll && previous?.data.current?.intent === "beside") return [{ id: last.id }];
      const element = document.elementFromPoint(args.pointerCoordinates.x, args.pointerCoordinates.y);
      if (element?.closest(".admin-action-sheet")) return [];
      const path: string[] = [];
      const entry = element?.closest<HTMLElement>("[data-order-entry]");
      const explicit = element?.closest<HTMLElement>("[data-drop-id]");
      // Explore controls and insertion targets inside a row retain their own
      // intent; only the row's plain surface uses the logical row geometry.
      const onRow = entry && !(explicit && entry.contains(explicit) && explicit.dataset.dropId !== `drop:group:${entry.dataset.orderEntry}`);
      if (onRow && entry.parentElement?.dataset.orderKind === "group") {
        path.push(`drop:group:${entry.dataset.orderEntry}`);
      } else if (onRow && entry.parentElement?.dataset.orderKind === "guest" && entry.parentElement.dataset.orderRoot !== "true") {
        const rect = entry.getBoundingClientRect();
        path.push((y < rect.top + rect.height / 2 ? entry.dataset.orderBefore : entry.dataset.orderAfter)!);
      } else for (let node = element?.closest<HTMLElement>("[data-drop-id]"); node; node = node.parentElement?.closest<HTMLElement>("[data-drop-id]")) path.push(node.dataset.dropId!);
      const target = resolveDropTarget(path, new Map(args.droppableContainers.map(container => [String(container.id), container])));
      lastHit.current = target ? { x, y, scroll, id: target.id } : null;
      return target ? [{ id: target.id }] : [];
    }
    const target = args.droppableContainers.find(container => container.id === keyboardTarget.current && container.data.current?.valid);
    return target ? [{ id: target.id }] : [];
  }, []);
  const allowed = useMemo(() => active ? moveTargetIds(index, guests, active.item) : new Set<string | null>(), [index, guests, active]);
  const from = active ? itemContainer(index, guests, active.item) : null;
  // Hover feedback must not invalidate consumers that only need the active item.
  const projection = useMemo(() => active && hovered?.valid && hovered.intent === "beside" && hovered.beforeId !== active.item.id ? { item: active, target: hovered } : null, [active, hovered]);
  const dragState = useMemo(() => ({ active, allowed, from, projection, notice }), [active, allowed, from, projection, notice]);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 280, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter, scrollBehavior: "auto" }));

  useEffect(() => {
    if (!active || !hovered?.valid || (!hovered.expandId && hovered.focusId === undefined)) return;
    const timer = window.setTimeout(() => {
      // A projected row can finish sliding under a stationary pointer.
      // Recheck the explore button of this same group after the dwell time.
      const pointer = lastHit.current;
      const overExplorer = pointer && hovered.expandId &&
        document.elementFromPoint(pointer.x, pointer.y)?.closest<HTMLElement>("[data-drop-id]")?.dataset.dropId === `drop:explore:${hovered.expandId}`;
      const focusId = overExplorer ? hovered.expandId : hovered.focusId;
      if (focusId !== undefined) {
        setMinimumHeight(previous => Math.max(previous, surfaceRef.current?.getBoundingClientRect().height ?? 0));
        onFocus(focusId);
      } else onExpand(hovered.expandId!);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [active, hovered, onExpand, onFocus]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return <DragState.Provider value={dragState}>
    <DndContext sensors={sensors} collisionDetection={collisions} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      autoScroll={{ threshold: { x: 0.08, y: 0.09 }, acceleration: 5, interval: 16, order: TraversalOrder.ReversedTreeOrder, layoutShiftCompensation: false }}
      accessibility={{
        screenReaderInstructions: { draggable: "Per spostare premi Spazio o Invio sulla maniglia, usa le frecce per scegliere una destinazione e conferma con Spazio o Invio. Escape annulla. Puoi anche usare il menu Azioni." },
        announcements: {
          onDragStart: event => `Stai spostando ${event.active.data.current?.label}. Scegli una destinazione.`,
          onDragOver: event => event.over ? (event.over.data.current?.valid ? `${dropInstruction(event.over.data.current as DropTarget)}. Rilascia per spostare.` : "Spostamento non consentito in questa posizione.") : "Nessuna destinazione selezionata.",
          onDragEnd: event => event.over?.data.current?.valid ? "Spostamento confermato." : "Spostamento annullato. Nessuna modifica.",
          onDragCancel: () => "Trascinamento annullato. Nessuna modifica.",
        },
      }}
      onDragStart={event => {
        keyboardTarget.current = null; lastHit.current = null;
        const data = event.active.data.current as DragItem;
        const selector = data.item.kind === "group" ? "data-group-id" : "data-guest-id";
        const node = surfaceRef.current?.querySelector<HTMLElement>(`[${selector}="${CSS.escape(data.item.id)}"]`);
        setMinimumHeight(surfaceRef.current?.getBoundingClientRect().height ?? 0);
        setActive({ ...data, height: (node?.closest(".admin-order-entry") ?? node)?.getBoundingClientRect().height ?? 80 }); setNotice("");
      }}
      onDragOver={event => setHovered(event.over?.data.current as DropTarget ?? null)}
      onDragCancel={() => { setActive(null); setHovered(null); setNotice("Trascinamento annullato."); }}
      onDragEnd={event => {
        const target = event.over?.data.current as DropTarget | undefined;
        const item = active ?? event.active.data.current as DragItem;
        if (target?.valid) {
          const top = window.scrollY;
          onMove(item.item, target.destination, target.beforeId);
          requestAnimationFrame(() => {
            window.scrollTo({ top, behavior: "instant" });
            const selector = item.item.kind === "group" ? "data-group-id" : "data-guest-id";
            const handle = surfaceRef.current?.querySelector<HTMLElement>(`[${selector}="${CSS.escape(item.item.id)}"] .admin-drag-handle`);
            if (handle && item.item.kind === "guest") {
              const row = handle.closest(".admin-folder-guest") ?? handle;
              const rect = row.getBoundingClientRect();
              const scroller = handle.closest(".admin-members-list")?.getBoundingClientRect();
              if (rect.top < Math.max(0, scroller?.top ?? 0) || rect.bottom > Math.min(window.innerHeight, scroller?.bottom ?? window.innerHeight)) {
                row.scrollIntoView({ block: "nearest", behavior: "instant" });
              }
            }
            if (event.activatorEvent instanceof KeyboardEvent) {
              (handle ?? surfaceRef.current?.querySelector<HTMLElement>("[data-context-title]"))?.focus({ preventScroll: true });
            }
          });
          setNotice("");
        } else setNotice("Spostamento annullato. Nessuna modifica.");
        setActive(null); setHovered(null);
      }}>
      <div ref={surfaceRef} className={active ? "admin-group-dragging" : undefined} style={active ? { minHeight: minimumHeight } : undefined}>
        {children}
        <p className="admin-drag-status" role="status" hidden={!active}>{active ? (hovered ? (hovered.valid ? dropInstruction(hovered) : "Qui non puoi spostare questo elemento") : "Scegli un gruppo oppure una zona di rilascio") : ""}</p>
      </div>
      <DragOverlay dropAnimation={null} transition="none" adjustScale={false} modifiers={[keepPreviewVisible]} style={{ pointerEvents: "none" }} zIndex={1000}>
        {active && <div className="admin-drag-preview" data-drag-preview><GroupIcon kind={active.item.kind === "group" ? "folder" : "person"} /><span>{active.label}<small>In spostamento</small></span></div>}
      </DragOverlay>
    </DndContext>
  </DragState.Provider>;
}

export function useGroupDropTarget(destination: string | null, label: string, depth: number, id: string, expandId?: string, intent: DropIntent = "inside", focusId?: string | null, beforeId?: string | null, itemKind?: "group" | "guest") {
  const { active, allowed, from } = useGroupDragState();
  const manual = intent === "beside" && itemKind === active?.item.kind && !(itemKind === "guest" && destination === null);
  const navigation = focusId !== undefined && from === destination;
  const valid = active !== null && (itemKind === undefined || itemKind === active.item.kind) && (allowed.has(destination) || ((manual || navigation) && from === destination));
  const { setNodeRef, isOver } = useDroppable({ id, data: { destination, label, valid, depth, expandId, intent, focusId, beforeId, itemKind, targetId: id } satisfies DropTarget });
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

export function GroupDropNavigation({ destination, label, onNavigate, id, focusDestination, targetLabel }: { readonly destination: string | null; readonly label: string; readonly onNavigate: () => void; readonly id: string; readonly focusDestination?: string | null; readonly targetLabel?: string }) {
  const { active } = useGroupDragState();
  const { setNodeRef: setDropRef, state: dropState, isOver } = useGroupDropTarget(destination, targetLabel ?? label, 1000, id, undefined, "outside", focusDestination);
  return <button type="button" className="admin-drop-navigation" ref={setDropRef} data-drop-state={dropState} data-over={isOver} data-drop-id={id} onClick={() => { if (!active) onNavigate(); }}>
    <span aria-hidden="true">↶</span><span>{label}</span>
  </button>;
}
