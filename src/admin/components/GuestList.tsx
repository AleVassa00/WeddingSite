import type { Guest } from "../../domain/guests/types";
import { attendanceLabels } from "../guestLabels";
import { hasDietaryNeeds } from "../../domain/guests/guests";
import { DietaryPreview } from "./DietaryPreview";
import { guestSortOptions, nextGuestSort } from "../guests/sorting";
import type { GuestSort, GuestSortKey } from "../guests/sorting";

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
            <th scope="row">{guest.firstName} {guest.lastName}<small className="admin-guest-group-label">{guest.groupId === null ? "Senza gruppo" : groupNames.get(guest.groupId)}</small></th>
            <td><span className={`admin-attendance admin-attendance-${guest.status}`}>{attendanceLabels[guest.status]}</span></td>
            <td className={`admin-guest-dietary${hasDietaryNeeds(guest) ? "" : " admin-guest-dietary-none"}`}>
              {hasDietaryNeeds(guest) ? <>
                <span className="admin-dietary-mobile-label">Esigenze alimentari</span>
                <DietaryPreview text={guest.response!.dietary} guestName={`${guest.firstName} ${guest.lastName}`} />
              </> : <span aria-label="Nessuna esigenza alimentare segnalata">—</span>}
            </td>
            <td className="admin-guest-actions">
              <button type="button" className="admin-row-action" aria-label={`Modifica ${guest.firstName} ${guest.lastName}`} onClick={() => onEdit(guest)}>Modifica</button>
              <button type="button" className="admin-row-action" aria-label={`Elimina ${guest.firstName} ${guest.lastName}`} onClick={() => onDelete(guest)}>Elimina</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
