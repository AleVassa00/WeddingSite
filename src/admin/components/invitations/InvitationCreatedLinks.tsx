import { useState } from "react";
import type { InvitationsController } from "../../../application/invitations/contracts";
import type { Guest } from "../../../domain/guests/types";
import { invitationDisplayTitles } from "./display";
import type { InvitationSharingController } from "./useInvitationSharing";
import { InvitationDemoNotice, InvitationLinkActions, InvitationMessageEditor } from "./InvitationSharing";
import { InvitationPagination } from "./InvitationPagination";

export function InvitationCreatedLinks({ ids, controller, guests, sharing }: {
  readonly ids: readonly string[]; readonly controller: InvitationsController; readonly guests: readonly Guest[]; readonly sharing: InvitationSharingController;
}) {
  const [page, setPage] = useState(1);
  const createdIds = new Set(ids);
  const invitations = controller.invitations.filter(invitation => createdIds.has(invitation.id));
  const titles = invitationDisplayTitles(controller.invitations);
  const people = new Map(guests.map(guest => [guest.id, `${guest.firstName} ${guest.lastName}`]));
  const pages = Math.max(1, Math.ceil(invitations.length / 20));
  const currentPage = Math.min(page, pages);
  return <>
    <p className="admin-invitation-note">Potete copiare o condividere subito ogni collegamento, senza cercare gli inviti nell’elenco.</p>
    <InvitationDemoNotice />
    <InvitationMessageEditor sharing={sharing} sampleId={invitations[0]?.id} />
    <div className="admin-created-links">
      {invitations.slice((currentPage - 1) * 20, currentPage * 20).map(invitation => <article className="admin-created-link" key={invitation.id}>
        <h4>{titles.get(invitation.id)}</h4>
        <p className="admin-invitation-note">{invitation.recipientIds.map(id => people.get(id)).join(", ")}</p>
        <InvitationLinkActions id={invitation.id} title={titles.get(invitation.id)!} sharing={sharing} />
      </article>)}
    </div>
    <InvitationPagination page={currentPage} pages={pages} onChange={setPage} label="Pagine dei collegamenti appena creati" />
  </>;
}
