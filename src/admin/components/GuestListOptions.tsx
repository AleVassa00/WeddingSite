import { useId, useState } from "react";
import type { GuestQuery } from "../../domain/guests/guests";
import { guestSortOptions } from "../guests/sorting";
import type { GuestSort } from "../guests/sorting";
import { AdminDialog } from "./AdminDialog";

export const guestAttendanceFilters = [
  { value: "all", label: "Tutti" }, { value: "attending", label: "Presenti" },
  { value: "declined", label: "Assenti" }, { value: "pending", label: "In attesa" },
] as const;

export function GuestParticipationSelect({ value, onChange, id, autoFocus = false }: {
  readonly value: GuestQuery["status"]; readonly onChange: (value: GuestQuery["status"]) => void;
  readonly id?: string; readonly autoFocus?: boolean;
}) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return <label className="admin-field" htmlFor={selectId}>Partecipazione
    <select id={selectId} value={value} data-dialog-focus={autoFocus || undefined} onChange={event => onChange(event.target.value as GuestQuery["status"])}>
      {guestAttendanceFilters.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>;
}

export function GuestListOptions({ mode, status, dietaryOnly, sort, onApply, onDismiss }: {
  readonly mode: "filters" | "sort"; readonly status: GuestQuery["status"]; readonly dietaryOnly: boolean; readonly sort: GuestSort;
  readonly onApply: (value: { status: GuestQuery["status"]; dietaryOnly: boolean; sort: GuestSort }) => void;
  readonly onDismiss: () => void;
}) {
  const [draftStatus, setDraftStatus] = useState(status);
  const [draftDietary, setDraftDietary] = useState(dietaryOnly);
  const [draftSort, setDraftSort] = useState(sort);
  return <AdminDialog title={mode === "filters" ? "Filtri" : "Ordina"} className="admin-guest-options-sheet" dismissOnBackdrop onDismiss={onDismiss}>
    <form className="admin-guest-options-form" onSubmit={event => { event.preventDefault(); onApply({ status: draftStatus, dietaryOnly: draftDietary, sort: draftSort }); }}>
      {mode === "filters" ? <>
        <GuestParticipationSelect value={draftStatus} onChange={setDraftStatus} autoFocus />
        <label className="admin-confirmation admin-guest-option-row">
          <input type="checkbox" checked={draftDietary} onChange={event => setDraftDietary(event.target.checked)} />Con esigenze alimentari
        </label>
      </> : <fieldset className="admin-guest-sort-options">
        <legend className="admin-visually-hidden">Criterio e direzione</legend>
        {guestSortOptions.map(option => <label key={option.value} className="admin-guest-option-row">
          <input type="radio" name="guest-sort" value={option.value} checked={draftSort.key === option.sort.key && draftSort.direction === option.sort.direction}
            data-dialog-focus={(draftSort.key === option.sort.key && draftSort.direction === option.sort.direction) || undefined} onChange={() => setDraftSort(option.sort)} />
          <span>{option.label}</span>
        </label>)}
      </fieldset>}
      <div className="admin-dialog-actions">
        {mode === "filters" && <button className="admin-button" type="button" onClick={() => { setDraftStatus("all"); setDraftDietary(false); }}>Azzera filtri</button>}
        <button className="admin-button" type="button" onClick={onDismiss}>Annulla</button>
        <button className="admin-button admin-button-primary" type="submit">{mode === "filters" ? "Applica filtri" : "Applica ordine"}</button>
      </div>
    </form>
  </AdminDialog>;
}
