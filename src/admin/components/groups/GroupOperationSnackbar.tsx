import { useEffect, useState } from "react";
import type { GroupsController } from "../../../application/groups/contracts";
import type { Guest } from "../../../domain/guests/types";
import type { OrganizationIndex } from "../../../domain/groups/groups";
import { useGroupDragState } from "./GroupDragContext";
import { GroupIcon } from "./GroupIcons";

interface Props {
  readonly outcome: GroupsController["outcome"];
  readonly lastMove: GroupsController["lastMove"];
  readonly canUndo: boolean;
  readonly index: OrganizationIndex;
  readonly guests: readonly Guest[];
  readonly onUndo: () => void;
}

export function GroupOperationSnackbar({ outcome, lastMove, canUndo, index, guests, onUndo }: Props) {
  const { active, notice } = useGroupDragState();
  const [initialOutcome] = useState(outcome);
  const [expired, setExpired] = useState<Props["outcome"]>(null);
  const hasUndo = canUndo && lastMove !== null;
  // An actionable undo never expires. Acknowledgements expire only in the UI;
  // navigating back must not replay an old acknowledgement.
  const acknowledge = outcome && outcome !== initialOutcome && outcome.kind !== "error" && outcome.kind !== "moved";
  useEffect(() => {
    if (!acknowledge || hasUndo) return;
    const timer = window.setTimeout(() => setExpired(outcome), 5000);
    return () => window.clearTimeout(timer);
  }, [acknowledge, outcome, hasUndo]);

  const reordered = hasUndo && lastMove.from === lastMove.to;
  const success = hasUndo ? (reordered ? "Ordine aggiornato" : lastMove.item.kind === "group" ? "Gruppo spostato" : "Invitato spostato")
    : outcome?.kind === "assigned" ? "Persone organizzate. Gli inviti restano invariati."
    : outcome?.kind === "undone" ? "Spostamento annullato" : outcome?.message ?? "";
  const showAcknowledgement = Boolean(acknowledge) && expired !== outcome;
  const available = hasUndo || showAcknowledgement;
  const visible = !active && (notice !== "" || available);
  const message = notice || (hasUndo || acknowledge ? success : "");
  const guest = lastMove?.item.kind === "guest" ? guests.find(person => person.id === lastMove.item.id) : null;
  const name = lastMove?.item.kind === "group" ? index.byId.get(lastMove.item.id)?.name : guest ? `${guest.firstName} ${guest.lastName}` : "";
  const list = lastMove?.item.kind === "group" ? index.children.get(lastMove.to) : index.direct.get(lastMove?.to ?? null);
  const position = lastMove ? (list?.findIndex(item => item.id === lastMove.item.id) ?? -1) + 1 : 0;
  const announcementKey = lastMove ? JSON.stringify([lastMove.item.kind, lastMove.item.id, lastMove.to, position]) : "undone";

  return <>
    <span className="admin-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
      <span key={announcementKey}>{available ? `${success}${hasUndo ? `. ${name}.${reordered ? ` Posizione ${position}.` : ""} Puoi annullare l'ultima operazione.` : ""}` : ""}</span>
    </span>
    <section className="admin-group-snackbar" aria-label="Esito dell'operazione" aria-hidden={!visible} inert={!visible} data-visible={visible}>
      <GroupIcon kind={notice || outcome?.kind === "undone" ? "undo" : "check"} />
      <span>{message}</span>
      {hasUndo && !notice && <button type="button" aria-label="Annulla spostamento" onClick={onUndo}>Annulla</button>}
    </section>
  </>;
}
