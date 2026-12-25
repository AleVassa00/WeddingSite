import { useState } from "react";
import type { Guest } from "../../domain/guests/types";
import type { OrganizationItem } from "../../domain/groups/types";
import { itemContainer } from "../../domain/groups/groups";
import type { OrganizationIndex } from "../../domain/groups/groups";
import type { GroupOutcome } from "../../application/groups/contracts";
import { AdminDialog } from "./AdminDialog";
import { GroupDestinationSelect } from "./GroupDestinationSelect";

interface Props {
  readonly item: OrganizationItem;
  readonly index: OrganizationIndex;
  readonly guests: readonly Guest[];
  readonly outcome: GroupOutcome | null;
  readonly onMove: (item: OrganizationItem, destination: string | null, beforeId?: string | null) => void;
  readonly onDismiss: () => void;
}

export function GroupMoveDialog({ item, index, guests, outcome, onMove, onDismiss }: Props) {
  const from = itemContainer(index, guests, item);
  const [target, setTarget] = useState(from);
  const source = item.kind === "group" ? index.children.get(from) : index.direct.get(from);
  const originalBefore = source?.[source.findIndex(sibling => sibling.id === item.id) + 1]?.id ?? null;
  const [beforeId, setBeforeId] = useState(originalBefore);
  const group = item.kind === "group" ? index.byId.get(item.id)! : null;
  const guest = item.kind === "guest" ? guests.find(person => person.id === item.id)! : null;
  const name = group?.name ?? `${guest!.firstName} ${guest!.lastName}`;
  const manual = item.kind === "group" || target !== null;
  const siblings = item.kind === "group" ? index.children.get(target) ?? [] : index.direct.get(target) ?? [];
  const options = siblings.filter(sibling => sibling.id !== item.id);
  const position = beforeId === null ? options.length : options.findIndex(sibling => sibling.id === beforeId);
  const unchanged = target === from && (!manual || siblings.findIndex(sibling => sibling.id === item.id) === position);
  return <AdminDialog title={`Sposta ${group ? "gruppo" : "invitato"}`} onDismiss={onDismiss}>
    <p className="admin-dialog-intro">{name}{group ? ". Le persone e tutti i gruppi contenuti si sposteranno insieme." : ". Cambierà soltanto il gruppo, conservando la risposta all’invito."}</p>
    <form className="admin-guest-form" onSubmit={event => { event.preventDefault(); if (!unchanged) onMove(item, target, manual ? beforeId : undefined); }}>
      <GroupDestinationSelect index={index} value={target} movingId={group?.id} label="Sposta in" rootLabel={group ? "Tutti i gruppi · fuori da altri gruppi" : "Senza gruppo"} onChange={value => { setTarget(value); setBeforeId(value === from ? originalBefore : null); }} />
      {manual ? <label className="admin-field">Posizione
        <select value={beforeId ?? ""} onChange={event => setBeforeId(event.target.value || null)}>
          <option value="">In fondo alla lista</option>
          {options.map(sibling => <option key={sibling.id} value={sibling.id}>Prima di {"name" in sibling ? sibling.name : `${sibling.firstName} ${sibling.lastName}`}</option>)}
        </select>
      </label> : <p className="admin-group-note">Gli invitati senza gruppo restano in ordine alfabetico.</p>}
      {outcome?.kind === "error" && <p role="alert" className="admin-field-error">{outcome.message}</p>}
      <div className="admin-dialog-actions"><button type="button" className="admin-button" data-dialog-focus onClick={onDismiss}>Annulla</button><button type="submit" className="admin-button admin-button-primary" disabled={unchanged}>Conferma spostamento</button></div>
    </form>
  </AdminDialog>;
}
