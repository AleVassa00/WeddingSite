import { useCallback, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { GroupDropGap } from "./GroupDropGap";
import { useGroupDragState } from "./GroupDragContext";
import { dropSlotId } from "./dropTargets.ts";

interface Props<T extends { readonly id: string }> {
  readonly items: readonly T[];
  readonly container: string | null;
  readonly label: string;
  readonly kind: "group" | "guest";
  readonly className?: string;
  readonly renderItem: (item: T) => ReactNode;
  readonly endBeforeId?: string | null;
  readonly onNode?: (node: HTMLElement | null) => void;
  readonly dropId?: string;
  readonly dropState?: string;
  readonly isOver?: boolean;
  readonly layoutKey?: string;
}

export function GroupOrderList<T extends { readonly id: string }>({ items, container, label, kind, className = "", renderItem, endBeforeId = null, onNode, dropId, dropState, isOver, layoutKey = "" }: Props<T>) {
  const { active, projection } = useGroupDragState();
  const root = useRef<HTMLElement | null>(null);
  const previous = useRef(new Map<string, { x: number; y: number }>());
  const previousLayout = useRef("");
  const nodeRef = useCallback((node: HTMLElement | null) => { root.current = node; onNode?.(node); }, [onNode]);
  const slot = (id: string | null) => dropSlotId(container, id, kind);
  const projecting = projection?.target.itemKind === kind;
  const inserted = projecting && projection.target.destination === container;
  const rows: ({ type: "item"; item: T } | { type: "space" })[] = items
    .filter(item => !(projecting && item.id === projection.item.item.id))
    .map(item => ({ type: "item", item }));
  if (inserted) {
    const position = rows.findIndex(row => row.type === "item" && row.item.id === projection.target.beforeId);
    rows.splice(position < 0 ? rows.length : position, 0, { type: "space" });
  }
  const following: (string | null)[] = [];
  let nextId: string | null = null;
  for (let i = rows.length - 1; i >= 0; i--) {
    following[i] = nextId;
    const row = rows[i];
    if (row.type === "item") nextId = row.item.id;
  }
  useLayoutEffect(() => {
    const identity = JSON.stringify([kind, container, layoutKey]);
    if (previousLayout.current !== identity) previous.current = new Map();
    previousLayout.current = identity;
    const positions = new Map<string, { x: number; y: number }>();
    for (const node of root.current?.querySelectorAll<HTMLElement>(":scope > [data-order-entry]") ?? []) {
      const key = node.dataset.orderEntry!;
      const card = node.querySelector<HTMLElement>(":scope > .admin-folder, :scope > .admin-folder-guest");
      const next = { x: node.offsetLeft, y: node.offsetTop };
      const old = previous.current.get(key);
      if (!old || old.x !== next.x || old.y !== next.y) {
        const transform = card ? getComputedStyle(card).transform : "none";
        const matrix = transform === "none" ? null : new DOMMatrixReadOnly(transform);
        card?.getAnimations().forEach(animation => animation.cancel());
        if (old && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          card?.animate([{ transform: `translate(${old.x + (matrix?.m41 ?? 0) - next.x}px, ${old.y + (matrix?.m42 ?? 0) - next.y}px)` }, { transform: "translate(0, 0)" }],
            { duration: 160, easing: "cubic-bezier(.2,.7,.3,1)" });
        }
      }
      positions.set(key, next);
    }
    previous.current = positions;
  });
  const Root = kind === "guest" ? "ul" : "div";
  const Row = kind === "guest" ? "li" : "div";
  return <Root ref={nodeRef} className={`admin-order-list ${className}`} data-order-kind={kind} data-order-root={container === null} data-order-container={container ?? "root"} data-drop-id={dropId} data-drop-state={dropState} data-over={isOver}>
    {rows.map((row, i) => row.type === "space"
      ? <Row key="drag-space" className="admin-order-space" data-order-entry={active?.item.id} data-order-placeholder data-over="true" aria-hidden="true" data-drop-id={projection?.target.targetId} style={{ height: active?.height ?? 80 }} />
      : <Row key={row.item.id} data-order-entry={row.item.id}
          data-order-before={slot(row.item.id)} data-order-after={slot(following[i])} className="admin-order-entry">
        {(kind === "group" || container !== null) && <GroupDropGap id={slot(row.item.id)} container={container} label={label} kind={kind} beforeId={row.item.id} leading={i === 0} />}
        {renderItem(row.item)}
      </Row>)}
    {(kind === "group" || container !== null) && <Row className="admin-order-tail"><GroupDropGap id={slot(null)} container={container} label={label} kind={kind} beforeId={endBeforeId} empty={items.length === 0 && !inserted} /></Row>}
  </Root>;
}
