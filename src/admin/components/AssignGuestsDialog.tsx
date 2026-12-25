import { useMemo, useRef, useState } from "react";
import { selectGuests } from "../../domain/guests/guests";
import type { Guest } from "../../domain/guests/types";
import type { OrganizationIndex } from "../../domain/groups/groups";
import type { GroupOutcome } from "../../application/groups/contracts";
import { AdminDialog } from "./AdminDialog";
import { GroupDestinationSelect } from "./GroupDestinationSelect";

interface Props {
  readonly guests: readonly Guest[];
  readonly index: OrganizationIndex;
  readonly initialTarget: string | null;
  readonly initialIds: readonly string[];
  readonly outcome: GroupOutcome | null;
  readonly onAssign: (ids: readonly string[], groupId: string | null) => void;
  readonly onDismiss: () => void;
}

export function AssignGuestsDialog({ guests, index, initialTarget, initialIds, outcome, onAssign, onDismiss }: Props) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const optionsRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState(initialTarget);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(initialIds));
  const shown = useMemo(() => selectGuests(guests, { query, status: "all", sort: "asc" }), [guests, query]);
  const pages = Math.max(1, Math.ceil(shown.length / 30));
  const activePage = Math.min(page, pages);
  function showPage(next: number) {
    setPage(next);
    optionsRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }
  const changing = guests.filter(guest => selected.has(guest.id) && guest.groupId !== target);
  const transfers = changing.filter(guest => guest.groupId !== null);
  return (
    <AdminDialog title={target === null ? "Organizza persone" : "Aggiungi persone al gruppo"} onDismiss={onDismiss}>
      <p className="admin-dialog-intro">Scegli persone già presenti nella lista. Se sono in un altro gruppo, saranno spostate. Questa operazione non crea inviti.</p>
      <form className="admin-guest-form" onSubmit={event => { event.preventDefault(); if (changing.length) onAssign([...selected], target); }}>
        <GroupDestinationSelect index={index} value={target} label="Gruppo di destinazione" rootLabel="Senza gruppo" onChange={setTarget} />
        {target === null && <p className="admin-group-note">Le persone selezionate resteranno senza gruppo.</p>}
        <label className="admin-field">Cerca per nome e cognome
          <input type="search" value={query} data-dialog-focus autoComplete="off" onChange={event => { setQuery(event.target.value); showPage(1); }} />
        </label>
        <fieldset className="admin-members-picker">
          <legend>Persone · {selected.size} selezionate</legend>
          <div className="admin-members-options" ref={optionsRef}>
            {shown.slice((activePage - 1) * 30, activePage * 30).map(guest => <label className="admin-member-option" key={guest.id}>
              <input type="checkbox" checked={selected.has(guest.id)} value={guest.id} onChange={event => {
                const next = new Set(selected); if (event.target.checked) next.add(guest.id); else next.delete(guest.id); setSelected(next);
              }} />
              <span><strong>{guest.firstName} {guest.lastName}</strong><small>Attualmente: {guest.groupId === null ? "senza gruppo" : index.byId.get(guest.groupId)!.name}</small></span>
            </label>)}
            {shown.length === 0 && <p>Nessuna persona trovata. Prova un altro nominativo.</p>}
          </div>
          {pages > 1 && <nav className="admin-pagination" aria-label="Pagine delle persone da organizzare">
            <button type="button" className="admin-button" disabled={activePage === 1} onClick={() => showPage(activePage - 1)}>Precedente</button>
            <span>{activePage} / {pages} · {shown.length} persone</span>
            <button type="button" className="admin-button" disabled={activePage === pages} onClick={() => showPage(activePage + 1)}>Successiva</button>
          </nav>}
        </fieldset>
        <div className="admin-assignment-preview" aria-live="polite">
          <p>{changing.length} {changing.length === 1 ? "persona da spostare" : "persone da spostare"} · {selected.size - changing.length} già nella destinazione.</p>
          {transfers.length > 0 && <p><strong>{transfers.length} {transfers.length === 1 ? "persona lascerà" : "persone lasceranno"} il gruppo attuale.</strong> Ogni persona resta in un solo gruppo.</p>}
          {changing.length > 0 && <details><summary>Rivedi gli spostamenti</summary><ul>{changing.map(guest => <li key={guest.id}>{guest.firstName} {guest.lastName}: {guest.groupId === null ? "senza gruppo" : index.byId.get(guest.groupId)!.name} → {target === null ? "senza gruppo" : index.byId.get(target)!.name}</li>)}</ul></details>}
        </div>
        {outcome?.kind === "error" && <p role="alert" className="admin-field-error">{outcome.message}</p>}
        <div className="admin-dialog-actions">
          <button type="button" className="admin-button" onClick={onDismiss}>Annulla</button>
          <button type="submit" className="admin-button admin-button-primary" disabled={!changing.length}>Conferma</button>
        </div>
      </form>
    </AdminDialog>
  );
}
