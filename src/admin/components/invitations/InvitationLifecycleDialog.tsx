import { useEffect } from "react";
import type { Invitation } from "../../../domain/invitations/types";
import type { InvitationsController, InvitationOutcome } from "../../../application/invitations/contracts";
import { AdminDialog } from "../AdminDialog";

export function InvitationLifecycleDialog({ invitation, title, operation, controller, initialOutcome, onDismiss, onBeforeConfirm }: {
  readonly invitation: Invitation; readonly title: string; readonly operation: "regenerate" | "revoke";
  readonly controller: InvitationsController; readonly initialOutcome: InvitationOutcome | null; readonly onDismiss: () => void;
  readonly onBeforeConfirm: () => void;
}) {
  const outcome = controller.outcome !== initialOutcome ? controller.outcome : null;
  const completed = outcome?.kind === (operation === "regenerate" ? "regenerated" : "revoked") && outcome.invitationId === invitation.id;
  useEffect(() => { if (completed) onDismiss(); }, [completed, onDismiss]);
  return <AdminDialog title={operation === "regenerate" ? "Rigenera collegamento" : "Revoca invito"} onDismiss={onDismiss}>
    <p className="admin-dialog-intro"><strong>{title}</strong> · {invitation.recipientIds.length} {invitation.recipientIds.length === 1 ? "destinatario" : "destinatari"}</p>
    {operation === "regenerate" ? <p>Il riferimento dimostrativo attuale verrà sostituito. ID, destinatari e risposte RSVP saranno conservati.</p>
      : <p>L’invito diventerà inattivo. I suoi destinatari resteranno nello storico e potranno essere associati a nuovi inviti. Le risposte RSVP saranno conservate.</p>}
    <p className="admin-invitation-demo">Operazione simulata in memoria: non blocca accessi reali. La risoluzione dei collegamenti sarà realizzata nelle prossime fasi.</p>
    {outcome?.kind === "error" && <p role="alert" className="admin-invitation-conflict">{outcome.message}</p>}
    <div className="admin-dialog-actions">
      <button className="admin-button" type="button" data-dialog-focus onClick={onDismiss}>Annulla</button>
      <button className={`admin-button ${operation === "revoke" ? "admin-button-delete" : "admin-button-primary"}`} type="button" onClick={() => {
        onBeforeConfirm();
        if (operation === "regenerate") controller.regenerateLink(invitation.id, true); else controller.revokeInvitation(invitation.id, true);
      }}>{operation === "regenerate" ? "Rigenera collegamento" : "Revoca invito"}</button>
    </div>
  </AdminDialog>;
}
