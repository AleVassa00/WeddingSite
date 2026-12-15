import type { Guest, GuestMutation } from "../../domain/guests/types";
import type { GuestDeletionBlock } from "../../application/guests/contracts";
import { AdminDialog } from "./AdminDialog";

interface GuestDeleteDialogProps {
  readonly guest: Guest;
  readonly outcome: GuestMutation | null;
  readonly deletionBlock: GuestDeletionBlock | null;
  readonly onDelete: (id: string, confirmed: boolean) => void;
  readonly onDismiss: () => void;
}

export function GuestDeleteDialog({ guest, outcome, deletionBlock, onDelete, onDismiss }: GuestDeleteDialogProps) {
  return (
    <AdminDialog title="Elimina invitato" onDismiss={onDismiss}>
      <p className="admin-dialog-intro">Vuoi eliminare <strong>{guest.firstName} {guest.lastName}</strong> dalla lista dimostrativa?</p>
      {outcome?.kind === "not-found" && <p role="alert">Questo invitato non è più presente nella lista.</p>}
      {deletionBlock && <p className="admin-invitation-warning" role="alert">{deletionBlock.message}</p>}
      <div className="admin-dialog-actions">
        <button className="admin-button" type="button" data-dialog-focus onClick={onDismiss}>Annulla</button>
        <button className="admin-button admin-button-delete" type="button" disabled={deletionBlock !== null} onClick={() => onDelete(guest.id, true)}>Elimina invitato</button>
      </div>
    </AdminDialog>
  );
}
