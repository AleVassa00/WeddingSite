import type { Guest } from "../../domain/guests/types";
import { attendanceLabels } from "../guestLabels";

interface GuestListProps {
  readonly guests: readonly Guest[];
  readonly groupNames: ReadonlyMap<string, string>;
  readonly onEdit: (guest: Guest) => void;
  readonly onDelete: (guest: Guest) => void;
}

export function GuestList({ guests, groupNames, onEdit, onDelete }: GuestListProps) {
  return (
    <table className="admin-guest-table" role="table">
      <caption className="admin-visually-hidden">Elenco degli invitati dimostrativi</caption>
      <thead><tr><th scope="col">Invitato</th><th scope="col">Partecipazione</th><th scope="col">Azioni</th></tr></thead>
      <tbody>
        {guests.map(guest => (
          <tr key={guest.id} data-guest-id={guest.id}>
            <th scope="row">{guest.firstName} {guest.lastName}<small className="admin-guest-group-label">{guest.groupId === null ? "Senza gruppo" : groupNames.get(guest.groupId)}</small></th>
            <td><span className={`admin-attendance admin-attendance-${guest.status}`}>{attendanceLabels[guest.status]}</span></td>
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
