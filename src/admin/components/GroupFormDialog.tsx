import { useRef, useState } from "react";
import type { Group, GroupDraft } from "../../domain/groups/types";
import { groupNameMaxLength, normalizeGroupName } from "../../domain/groups/groups";
import type { OrganizationIndex } from "../../domain/groups/groups";
import type { GroupOutcome } from "../../application/groups/contracts";
import { AdminDialog } from "./AdminDialog";

interface Props {
  readonly group: Group | null;
  readonly parentId: string | null;
  readonly index: OrganizationIndex;
  readonly outcome: GroupOutcome | null;
  readonly onSave: (draft: GroupDraft, id: string | null) => void;
  readonly onDismiss: () => void;
}

export function GroupFormDialog({ group, parentId, index, outcome, onSave, onDismiss }: Props) {
  const [name, setName] = useState(group?.name ?? "");
  const unchanged = group?.name === normalizeGroupName(name);
  const parent = group ? group.parentGroupId : parentId;
  const [submitted, setSubmitted] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const error = submitted && outcome?.kind === "error" ? outcome.message : null;
  return (
    <AdminDialog title={group ? "Rinomina gruppo" : parent === null ? "Nuovo gruppo" : "Nuovo sottogruppo"} onDismiss={onDismiss}>
      <p className="admin-dialog-intro">{group ? "Scegli il nome con cui riconoscere questo gruppo." : `Verrà creato in ${parent === null ? "Tutti i gruppi" : index.byId.get(parent)!.name}.`}</p>
      <form className="admin-guest-form" noValidate onSubmit={event => {
        event.preventDefault();
        if (unchanged) return;
        setSubmitted(true); onSave({ name, parentGroupId: parent }, group?.id ?? null);
        nameRef.current?.focus();
      }}>
        <label className="admin-field">
          {!group && parent !== null ? "Nome del sottogruppo" : "Nome del gruppo"}
          <input value={name} ref={nameRef} required maxLength={groupNameMaxLength} autoComplete="off" data-dialog-focus
            aria-invalid={Boolean(error)} aria-describedby={error ? "group-form-error" : undefined}
            onChange={event => { setName(event.target.value); setSubmitted(false); }} />
        </label>
        {error && <p id="group-form-error" className="admin-field-error" role="alert">{error}</p>}
        <div className="admin-dialog-actions">
          <button type="button" className="admin-button" onClick={onDismiss}>Annulla</button>
          <button type="submit" className="admin-button admin-button-primary" disabled={unchanged}>{group ? "Salva gruppo" : parent === null ? "Crea gruppo" : "Crea sottogruppo"}</button>
        </div>
      </form>
    </AdminDialog>
  );
}
