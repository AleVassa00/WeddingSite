import type { Guest } from "../../domain/guests/types";
import { attendanceLabels } from "../guestLabels";
import { hasDietaryNeeds } from "../../domain/guests/guests";
import { DietaryPreview } from "./DietaryPreview";
import { guestSortOptions, nextGuestSort } from "../guests/sorting";
import type { GuestSort, GuestSortKey } from "../guests/sorting";
import { GroupActions } from "./groups/GroupActions";

interface GuestListProps {
  readonly guests: readonly Guest[];
  readonly groupNames: ReadonlyMap<string, string>;
  readonly sort: GuestSort;
  readonly onSort: (key: GuestSortKey) => void;
  readonly onEdit: (guest: Guest) => void;
  readonly onDelete: (guest: Guest) => void;
}

function SortHeading({ label, field, sort, onSort }: {
  readonly label: string; readonly field: GuestSortKey;
  readonly sort: GuestSort; readonly onSort: (key: GuestSortKey) => void;
}) {
  const active = sort.key === field || (field === "lastName" && sort.key === "firstName");
  const next = nextGuestSort(sort, field);
  const nextLabel = guestSortOptions.find(option => option.sort.key === next.key && option.sort.direction === next.direction)!.label;
  const arrow = !active ? "M4 6l4-4 4 4M4 10l4 4 4-4" : sort.direction === "asc" ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4";
  return <th scope="col" aria-sort={active ? sort.direction === "asc" ? "ascending" : "descending" : undefined}>
    <button className="admin-guest-sort-heading" type="button" title={`Ordina: ${nextLabel}`} onClick={() => onSort(field)}>
      <span>{label}</span><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d={arrow} /></svg>
    </button>
    <span className="admin-guest-heading-mobile">{label}</span>
  </th>;
}

export function GuestList({ guests, groupNames, sort, onSort, onEdit, onDelete }: GuestListProps) {
  return (
    <table className="admin-guest-table" role="table">
      <caption className="admin-visually-hidden">Elenco degli invitati dimostrativi</caption>
      <thead><tr>
        <SortHeading label="Invitato" field="lastName" sort={sort} onSort={onSort} />
        <SortHeading label="Partecipazione" field="status" sort={sort} onSort={onSort} />
        <SortHeading label="Esigenze alimentari" field="dietary" sort={sort} onSort={onSort} />
        <th scope="col">Azioni</th>
      </tr></thead>
      <tbody>
        {guests.map(guest => (
          <tr key={guest.id} data-guest-id={guest.id}>
            <th scope="row">
              <span className="admin-guest-avatar admin-guest-contact-avatar" aria-hidden="true">{Array.from(guest.firstName.trim())[0]}{Array.from(guest.lastName.trim())[0]}</span>
              <button className="admin-guest-contact-identity" type="button" aria-label={`Apri scheda di ${guest.firstName} ${guest.lastName}, ${guest.groupId === null ? "Senza gruppo" : groupNames.get(guest.groupId)}`} onClick={() => onEdit(guest)}>{guest.firstName} {guest.lastName}<small className="admin-guest-group-label">{guest.groupId === null ? "Senza gruppo" : groupNames.get(guest.groupId)}</small></button>
            </th>
            <td><span className={`admin-attendance admin-attendance-${guest.status}`}>{attendanceLabels[guest.status]}</span></td>
            <td className={`admin-guest-dietary${hasDietaryNeeds(guest) ? "" : " admin-guest-dietary-none"}`}>
              {hasDietaryNeeds(guest) ? <>
                <svg className="admin-dietary-mobile-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 4C11 4 4 5 4 12a6 6 0 0 0 12 0c0-3 2-6 4-8ZM4 21l10-11" /></svg>
                <DietaryPreview text={guest.response!.dietary} guestName={`${guest.firstName} ${guest.lastName}`} />
              </> : <span aria-label="Nessuna esigenza alimentare segnalata">—</span>}
            </td>
            <td className="admin-guest-actions">
              <span className="admin-guest-desktop-actions">
              <button type="button" className="admin-row-action" aria-label={`Modifica ${guest.firstName} ${guest.lastName}`} onClick={() => onEdit(guest)}>Modifica</button>
              <button type="button" className="admin-row-action admin-delete-action" aria-label={`Elimina ${guest.firstName} ${guest.lastName}`} onClick={() => onDelete(guest)}>Elimina</button>
              </span>
              <div className="admin-guest-mobile-actions"><GroupActions name={`${guest.firstName} ${guest.lastName}`} actions={[
                { label: "Modifica", icon: "edit", run: () => onEdit(guest) },
                { label: "Elimina", icon: "trash", danger: true, run: () => onDelete(guest) },
              ]} /></div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
