import { useGroupDropTarget } from "./GroupDragContext";

export function GroupDropGap({ id, container, label, empty = false }: {
  readonly id: string; readonly container: string | null; readonly label: string; readonly empty?: boolean;
}) {
  const { setNodeRef, state, isOver } = useGroupDropTarget(container, label, 0, id, undefined, "beside");
  return <div ref={setNodeRef} className={`admin-drop-gap${empty ? " admin-drop-gap-empty" : ""}`} data-drop-id={id} data-drop-state={state} data-over={isOver} data-container-id={container ?? "root"}>
    <span aria-hidden="true">{isOver ? (state === "valid" ? (container === null ? "↗ Fuori dai gruppi" : `↳ In ${label}`) : "Spostamento non disponibile") : ""}</span>
    {empty && <p className="admin-folder-empty">Non ci sono ancora gruppi qui.</p>}
  </div>;
}
