import { useGroupDropTarget } from "./GroupDragContext";

export function GroupDropGap({ id, container, label, empty = false, leading = false, beforeId = null, kind = "group" }: {
  readonly id: string; readonly container: string | null; readonly label: string; readonly empty?: boolean; readonly leading?: boolean;
  readonly beforeId?: string | null; readonly kind?: "group" | "guest";
}) {
  const { setNodeRef, state, isOver } = useGroupDropTarget(container, label, 0, id, undefined, "beside", undefined, beforeId, kind);
  return <div ref={setNodeRef} className={`admin-drop-gap${empty ? " admin-drop-gap-empty" : ""}${kind === "guest" ? " admin-guest-drop-gap" : ""}`} data-edge={id.endsWith(":end") ? "end" : leading ? "start" : "between"} data-drop-id={id} data-drop-state={state} data-over={isOver} data-container-id={container ?? "root"}>
    {empty && <p className="admin-folder-empty">Non ci sono ancora gruppi qui.</p>}
  </div>;
}
