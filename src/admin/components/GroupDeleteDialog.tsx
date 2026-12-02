import type { Group } from "../../domain/groups/types";
import type { OrganizationIndex } from "../../domain/groups/groups";
import type { GroupOutcome } from "../../application/groups/contracts";
import { AdminDialog } from "./AdminDialog";

interface Props {
  readonly group: Group;
  readonly index: OrganizationIndex;
  readonly outcome: GroupOutcome | null;
  readonly onDelete: (id: string, confirmed: boolean) => void;
  readonly onDismiss: () => void;
}

export function GroupDeleteDialog({ group, index, outcome, onDelete, onDismiss }: Props) {
  const direct = index.direct.get(group.id)?.length ?? 0;
  const children = index.children.get(group.id)?.length ?? 0;
  const blocked = direct > 0 || children > 0;
  return (
    <AdminDialog title={blocked ? "Il gruppo contiene ancora elementi" : "Elimina gruppo vuoto"} onDismiss={onDismiss}>
      <p className="admin-dialog-intro">{group.name}</p>
      {blocked ? <p>{direct} invitati e {children} gruppi al suo interno. Sposta prima questi contenuti: nessun invitato verrà eliminato o trasferito automaticamente.</p>
        : <p>Confermi l’eliminazione di questo gruppo vuoto? Nessun invitato verrà eliminato.</p>}
      {outcome?.kind === "error" && <p role="alert" className="admin-field-error">{outcome.message}</p>}
      <div className="admin-dialog-actions">
        <button type="button" className="admin-button" data-dialog-focus onClick={onDismiss}>Annulla</button>
        <button type="button" className="admin-button admin-button-delete" disabled={blocked} onClick={() => onDelete(group.id, true)}>Elimina gruppo</button>
      </div>
    </AdminDialog>
  );
}
