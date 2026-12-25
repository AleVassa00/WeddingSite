import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { InvitationsController, InvitationOutcome } from "../../../application/invitations/contracts";
import { changedReviewMessage, emptyInvitationSelection, reviewChange } from "../../../application/invitations/selection";
import type { InvitationReview, InvitationSelectionTarget } from "../../../application/invitations/selection";
import { groupPath, indexOrganization } from "../../../domain/groups/groups";
import type { Group, OrganizationOrder } from "../../../domain/groups/types";
import { selectGuests } from "../../../domain/guests/guests";
import type { Guest } from "../../../domain/guests/types";
import type { InvitationCreationMode, InvitationSelection, InvitationTransfer } from "../../../domain/invitations/types";
import { invitationTitleMaxLength } from "../../../domain/invitations/invitations";
import { AdminDialog } from "../AdminDialog";
import { GroupIcon } from "../groups/GroupIcons";
import { InvitationPagination } from "./InvitationPagination";
import { InvitationRecipients } from "./InvitationRecipients";
import { invitationDisplayTitles, invitationSearchKey, recipientLabels } from "./display";
import type { InvitationSharingController } from "./useInvitationSharing";
import { InvitationCreatedLinks } from "./InvitationCreatedLinks";
import { InvitationFeedback } from "./InvitationSharing";

function SelectionCheckbox({ label, state, disabled, onChange }: {
  readonly label: string; readonly state: "all" | "some" | "none"; readonly disabled?: boolean; readonly onChange: (checked: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  // A click clears the native indeterminate flag even when exclusions keep a group partial.
  useEffect(() => { if (inputRef.current) inputRef.current.indeterminate = state === "some"; });
  return <input ref={inputRef} type="checkbox" aria-label={label} checked={state === "all"} disabled={disabled}
    onChange={event => onChange(event.target.checked)} />;
}

type PickerRow = { readonly kind: "group"; readonly group: Group } | { readonly kind: "guest"; readonly guest: Guest };

export function InvitationCreateDialog({ controller, guests, groups, order, initialGroupId, createdIds, sharing, onDismiss, onCreated }: {
  readonly controller: InvitationsController; readonly guests: readonly Guest[]; readonly groups: readonly Group[];
  readonly order: OrganizationOrder; readonly initialGroupId: string | null;
  readonly createdIds?: readonly string[]; readonly sharing: InvitationSharingController;
  readonly onDismiss: () => void; readonly onCreated: (ids: readonly string[]) => void;
}) {
  const [selection, setSelection] = useState<InvitationSelection>(() => ({ ...emptyInvitationSelection, groupIds: initialGroupId === null ? [] : [initialGroupId] }));
  const [review, setReview] = useState<InvitationReview | null>(null);
  const step = review ? "review" : "select";
  const [tab, setTab] = useState<"people" | "groups">(initialGroupId === null ? "people" : "groups");
  const [context, setContext] = useState(initialGroupId);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<InvitationCreationMode>("individuals");
  const [transfers, setTransfers] = useState<readonly InvitationTransfer[]>([]);
  const [transfersConfirmed, setTransfersConfirmed] = useState(false);
  const [submission, setSubmission] = useState<{ readonly initialOutcome: InvitationOutcome | null } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const warningId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const { preview: resolvePreview } = controller;
  const options = useMemo(() => ({ mode, transfers, transfersConfirmed }), [mode, transfers, transfersConfirmed]);
  const preview = useMemo(() => resolvePreview(selection, options), [resolvePreview, selection, options]);
  const staleReview = review !== null && reviewChange(review, preview.review) !== null;
  const selectedIds = useMemo(() => new Set(preview.recipientIds), [preview.recipientIds]);
  const selectedGuests = useMemo(() => guests.filter(guest => selectedIds.has(guest.id)), [guests, selectedIds]);
  const index = useMemo(() => indexOrganization(groups, guests, order), [groups, guests, order]);
  const labels = useMemo(() => recipientLabels(guests, groups), [guests, groups]);
  const current = context === null ? null : index.byId.get(context) ?? null;
  const currentId = current?.id ?? null;
  const path = groupPath(index, current?.id ?? null);
  const changedOutcome = submission && controller.outcome !== submission.initialOutcome ? controller.outcome : null;
  const completedIds = changedOutcome?.kind === "created" ? changedOutcome.invitationIds : null;
  const submitting = submission !== null && controller.outcome === submission.initialOutcome;
  useEffect(() => { if (completedIds && !createdIds) onCreated(completedIds); }, [completedIds, createdIds, onCreated]);
  useEffect(() => { headingRef.current?.focus(); bodyRef.current?.scrollTo({ top: 0 }); }, [step, createdIds]);

  const rows: readonly PickerRow[] = (() => {
    if (tab === "people") return selectGuests(guests, { query, status: "all", sort: "asc" }).map(guest => ({ kind: "guest", guest }));
    if (query.trim()) {
      const words = invitationSearchKey(query).split(/\s+/u);
      return index.order.filter(group => words.every(word => invitationSearchKey(group.name).includes(word)))
        .map(group => ({ kind: "group", group }));
    }
    return [
      ...(index.children.get(currentId) ?? []).map(group => ({ kind: "group" as const, group })),
      ...(currentId !== null ? selectGuests(index.direct.get(currentId) ?? [], { query: "", status: "all", sort: "asc" }).map(guest => ({ kind: "guest" as const, guest })) : []),
    ];
  })();
  const pages = Math.max(1, Math.ceil(rows.length / 20));
  const currentPage = Math.min(page, pages);
  const titles = invitationDisplayTitles(controller.invitations);
  const conflicts = new Map(preview.overlaps.map(overlap => [overlap.guestId, overlap.invitationIds.map(id => titles.get(id)).join(", ")]));

  function updateSelection(next: InvitationSelection) {
    setSelection(next);
    // Explicit exclusions in the review update the summary and revoke consent.
    if (review && !staleReview) setReview(resolvePreview(next).review);
    setSubmission(null);
    setTransfersConfirmed(false);
  }
  function change(target: InvitationSelectionTarget, checked: boolean) {
    updateSelection(controller.changeSelection(selection, target, checked));
  }
  function transfer(id: string) {
    const request = preview.availableTransfers.find(item => item.guestId === id);
    if (!request) return;
    setTransfers(previous => {
      const others = previous.filter(item => item.guestId !== id);
      return previous.some(item => item.guestId === id && item.fromInvitationId === request.fromInvitationId)
        ? others : [...others, request];
    });
    setTransfersConfirmed(false); setSubmission(null);
  }
  function excludeOverlaps() {
    updateSelection(controller.excludeGuests(selection, preview.overlaps.map(overlap => overlap.guestId)));
    setTransfers([]);
  }
  function navigate(id: string | null) {
    setContext(id); setQuery(""); setPage(1);
    bodyRef.current?.scrollTo({ top: 0 });
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  }
  if (createdIds) return <AdminDialog title={createdIds.length === 1 ? "Invito creato" : "Inviti creati"} className="admin-invitation-dialog" onDismiss={onDismiss}>
    <div className="admin-invitation-body" ref={bodyRef}>
      <h3 ref={headingRef} tabIndex={-1}>{createdIds.length === 1 ? "Il collegamento è pronto" : `${createdIds.length} collegamenti pronti`}</h3>
      <InvitationCreatedLinks ids={createdIds} controller={controller} people={labels} sharing={sharing} />
    </div>
    <footer className="admin-invitation-footer">
      <InvitationFeedback feedback={sharing.feedback && createdIds.includes(sharing.feedback.invitationId) ? sharing.feedback : null} outcome={controller.outcome} />
      <div className="admin-dialog-actions"><button className="admin-button admin-button-primary" type="button" onClick={onDismiss}>Fine</button></div>
    </footer>
  </AdminDialog>;
  return <AdminDialog title="Nuovo invito" className="admin-invitation-dialog" onDismiss={onDismiss}>
    <ol className="admin-invitation-steps" aria-label="Passaggi di creazione">
      <li aria-current={step === "select" ? "step" : undefined}>1 · Destinatari</li>
      <li aria-current={step === "review" ? "step" : undefined}>2 · Riepilogo</li>
    </ol>
    <div className="admin-invitation-body" ref={bodyRef}>
      <h3 ref={headingRef} tabIndex={-1}>{step === "select" ? "Chi vuoi invitare?" : "Verifica i destinatari"}</h3>
      {step === "select" ? <>
        <div className="admin-invitation-tabs" role="group" aria-label="Cerca tra">
          <button type="button" aria-pressed={tab === "people"} onClick={() => { setTab("people"); setQuery(""); setPage(1); }}>Persone</button>
          <button type="button" aria-pressed={tab === "groups"} onClick={() => { setTab("groups"); setQuery(""); setPage(1); }}>Gruppi</button>
        </div>
        <label className="admin-field">{tab === "people" ? "Cerca invitati" : "Cerca gruppi"}
          <input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>
        {tab === "groups" && <div className="admin-invitation-group-context">
          <nav aria-label="Navigazione dei gruppi">
            {current && <><button type="button" className="admin-row-action" onClick={() => navigate(null)}>Tutti i gruppi</button>
              {current.parentGroupId !== null && <button type="button" className="admin-row-action" onClick={() => navigate(current.parentGroupId)}>↑ Gruppo superiore</button>}</>}
          </nav>
          {current ? <>
            <h4>{current.name}</h4>
            {path.length > 1 && <details><summary>Percorso del gruppo</summary><p>{path.map(group => group.name).join(" / ")}</p></details>}
            <label className="admin-invitation-select-all">
              <SelectionCheckbox label={`Seleziona tutto ${current.name}`} state={preview.groupStates.get(current.id)!.state} disabled={index.totals.get(current.id) === 0} onChange={checked => change({ kind: "group", id: current.id }, checked)} />
              <span>Tutto il gruppo e i sottogruppi <small>{preview.groupStates.get(current.id)!.selected} / {index.totals.get(current.id)} selezionati</small></span>
            </label>
          </> : <p className="admin-invitation-note">Apri un gruppo per scegliere i singoli membri.</p>}
        </div>}
        <div className="admin-invitation-options" role="group" aria-label={tab === "people" ? "Selezione degli invitati" : "Selezione nei gruppi"}>
          {rows.slice((currentPage - 1) * 20, currentPage * 20).map(row => row.kind === "group" ? <div key={`group:${row.group.id}`} className="admin-invitation-option" data-selection={preview.groupStates.get(row.group.id)!.state}>
            <label><SelectionCheckbox label={`Seleziona gruppo ${row.group.name}`} state={preview.groupStates.get(row.group.id)!.state} disabled={index.totals.get(row.group.id) === 0} onChange={checked => change({ kind: "group", id: row.group.id }, checked)} />
              <GroupIcon kind="folder" /><span><strong>{row.group.name}</strong><small>{preview.groupStates.get(row.group.id)!.selected} / {index.totals.get(row.group.id)} selezionati · {preview.groupStates.get(row.group.id)!.state === "all" ? "Completo" : preview.groupStates.get(row.group.id)!.state === "some" ? "Parziale" : "Non selezionato"}</small>
                {query.trim() && <small>{groupPath(index, row.group.id).map(group => group.name).join(" / ")}</small>}</span></label>
            <button type="button" className="admin-row-action" aria-label={`Apri gruppo ${row.group.name}`} onClick={() => navigate(row.group.id)}>Apri →</button>
          </div> : <label key={`guest:${row.guest.id}`} className="admin-invitation-option admin-invitation-person" data-selection={selectedIds.has(row.guest.id) ? "all" : "none"}>
            <SelectionCheckbox label={`Seleziona ${labels.get(row.guest.id)}`} state={selectedIds.has(row.guest.id) ? "all" : "none"} onChange={checked => change({ kind: "guest", id: row.guest.id }, checked)} />
            <span className="admin-invitation-avatar" aria-hidden="true">{row.guest.firstName[0]}{row.guest.lastName[0]}</span>
            <span><strong>{labels.get(row.guest.id)}</strong>
              {labels.get(row.guest.id) === `${row.guest.firstName} ${row.guest.lastName}` && <small>{row.guest.groupId === null ? "Senza gruppo" : index.byId.get(row.guest.groupId)?.name}</small>}
              {conflicts.has(row.guest.id) && <small className="admin-invitation-conflict">Già in: {conflicts.get(row.guest.id)}</small>}</span>
          </label>)}
          {rows.length === 0 && <p className="admin-invitation-note">{query.trim() ? "Nessun risultato. Prova un’altra ricerca." : "Questo gruppo non contiene persone o sottogruppi."}</p>}
        </div>
        <InvitationPagination page={currentPage} pages={pages} label="Pagine della selezione" onChange={next => { setPage(next); bodyRef.current?.scrollTo({ top: 0 }); headingRef.current?.focus({ preventScroll: true }); }} />
      </> : <>
        {preview.recipientIds.length > 1 && <fieldset className="admin-invitation-generation">
          <legend>Come vuoi creare gli inviti?</legend>
          <label><input type="radio" name="invitation-generation" checked={mode === "individuals"} onChange={() => { setMode("individuals"); setTransfersConfirmed(false); setSubmission(null); }} />
            <span><strong>Un invito per ciascuna persona</strong><small>Un link personale per ogni invitato.</small></span></label>
          <label><input type="radio" name="invitation-generation" checked={mode === "collective"} onChange={() => { setMode("collective"); setTransfersConfirmed(false); setSubmission(null); }} />
            <span><strong>Un unico invito per tutti</strong><small>Un solo link condiviso.</small></span></label>
        </fieldset>}
        <p className="admin-invitation-generation-count" role="status">{preview.invitationCount === 0 ? "Nessun invito da creare" : preview.invitationCount === 1 ? "Verrà creato 1 invito" : `Verranno creati ${preview.invitationCount} inviti individuali`}{preview.invitationCount === 1 && preview.kind === "collective" ? " collettivo" : ""}.</p>
        {!preview.individualGeneration && <label className="admin-field">Titolo dell’invito <span className="admin-invitation-note">Facoltativo</span>
          <input value={title} maxLength={invitationTitleMaxLength} placeholder={`Invito ${controller.invitations.length + 1}`} onChange={event => { setTitle(event.target.value); setSubmission(null); }} />
        </label>}
        <InvitationRecipients guests={selectedGuests} labels={labels} invitations={controller.invitations} overlaps={preview.overlaps} transfers={preview.transfers} onTransfer={transfer} onRemove={id => change({ kind: "guest", id }, false)} />
      </>}
      {preview.overlaps.length > 0 && <div className="admin-invitation-warning" tabIndex={-1} role="status" id={warningId}>
        <strong>{preview.overlaps.length} {preview.overlaps.length === 1 ? "persona già associata a un invito attivo" : "persone già associate a inviti attivi"}.</strong>
        <p>Ogni persona può appartenere a un solo invito attivo. Scegli se escluderla o trasferirla.</p>
        {step === "select" ? <p>Puoi farlo nel riepilogo.</p> : <>
          <div className="admin-invitation-bulk-actions">
            <button type="button" className="admin-button" onClick={excludeOverlaps}>Escludi tutti gli associati</button>
            <button type="button" className="admin-button" onClick={() => { setTransfers(preview.availableTransfers); setTransfersConfirmed(false); setSubmission(null); }}>Trasferisci tutti gli associati</button>
          </div>
          {preview.unresolvedOverlaps.length > 0 && <p>{preview.unresolvedOverlaps.length} {preview.unresolvedOverlaps.length === 1 ? "associazione ancora da risolvere" : "associazioni ancora da risolvere"}.</p>}
          {preview.transfers.length > 0 && <>
            <p>{preview.transfers.length} {preview.transfers.length === 1 ? "persona da trasferire" : "persone da trasferire"}. Le risposte RSVP saranno conservate.</p>
            {preview.inactivatedInvitationIds.length > 0 && <p>{preview.inactivatedInvitationIds.length} {preview.inactivatedInvitationIds.length === 1 ? "invito precedente rimarrà senza destinatari e diventerà inattivo" : "inviti precedenti rimarranno senza destinatari e diventeranno inattivi"}, conservando identità e titolo.</p>}
            <label className="admin-confirmation"><input type="checkbox" checked={transfersConfirmed} onChange={event => { setTransfersConfirmed(event.target.checked); setSubmission(null); }} />
              Confermo il trasferimento di {preview.transfers.length} {preview.transfers.length === 1 ? "persona" : "persone"} dagli inviti indicati {preview.invitationCount === 1 ? "nel nuovo invito" : "nei nuovi inviti"}.</label>
          </>}
        </>}
      </div>}
      {staleReview && !completedIds ? <p role="alert" className="admin-invitation-conflict">{changedReviewMessage}</p>
        : changedOutcome && changedOutcome.kind !== "created" && <p role="alert" className="admin-invitation-conflict">{changedOutcome.message}</p>}
    </div>
    <footer className="admin-invitation-footer">
      <p role="status" aria-live="polite"><strong>{preview.recipientIds.length}</strong> {preview.recipientIds.length === 1 ? "destinatario" : "destinatari"}{preview.individualGeneration ? " · Inviti individuali" : preview.kind === "individual" ? " · Individuale" : preview.kind === "collective" ? " · Collettivo" : ""}</p>
      {step === "review" && preview.overlaps.length > 0 && (preview.unresolvedOverlaps.length > 0 || !transfersConfirmed) &&
        <button type="button" className="admin-row-action admin-transfer-jump" onClick={() => {
          const warning = document.getElementById(warningId);
          warning?.focus({ preventScroll: true });
          warning?.scrollIntoView({ block: "start" });
        }}>{preview.unresolvedOverlaps.length ? "Verifica inviti già attivi" : "Vai alla conferma"} ↓</button>}
      <div className="admin-dialog-actions">
        <button className="admin-button" type="button" onClick={step === "select" ? onDismiss : () => {
          setReview(null); setTransfersConfirmed(false); setSubmission(null);
        }}>{step === "select" ? "Annulla" : "Torna alla selezione"}</button>
        {!review ? <button className="admin-button admin-button-primary" type="button" disabled={preview.recipientIds.length === 0} onClick={() => setReview(preview.review)}>Rivedi selezione</button>
          : <button className="admin-button admin-button-primary" type="button" disabled={staleReview || !preview.canCreate || submitting} aria-describedby={preview.overlaps.length ? warningId : undefined} onClick={() => {
            setSubmission({ initialOutcome: controller.outcome });
            controller.createInvitation(selection, review, title.trim() ? title : `Invito ${controller.invitations.length + 1}`, { mode, transfers: preview.transfers, transfersConfirmed });
          }}>{preview.invitationCount > 1 ? `Crea ${preview.invitationCount} inviti` : "Crea invito"}</button>}
      </div>
    </footer>
  </AdminDialog>;
}
