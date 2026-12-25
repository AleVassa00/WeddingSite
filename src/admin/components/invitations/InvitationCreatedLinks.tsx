import { useRef, useState } from "react";
import { focusPageStart } from "../focusPageStart";
import type { InvitationsController } from "../../../application/invitations/contracts";
import { invitationDisplayTitles } from "./display";
import type { InvitationSharingController } from "./useInvitationSharing";
import { InvitationDemoNotice, InvitationLinkActions, InvitationMessageEditor } from "./InvitationSharing";
import { InvitationPagination } from "./InvitationPagination";

export function InvitationCreatedLinks({ ids, controller, people, sharing }: {
  readonly ids: readonly string[]; readonly controller: InvitationsController; readonly people: ReadonlyMap<string, string>; readonly sharing: InvitationSharingController;
}) {
  const [page, setPage] = useState(1);
  const list = useRef<HTMLDivElement>(null);
  const createdIds = new Set(ids);
  const invitations = controller.invitations.filter(invitation => createdIds.has(invitation.id));
  const titles = invitationDisplayTitles(controller.invitations);
  const pages = Math.max(1, Math.ceil(invitations.length / 20));
  const currentPage = Math.min(page, pages);
  return <>

    <InvitationDemoNotice />
    <InvitationMessageEditor sharing={sharing} sampleId={invitations[0]?.id} />
    <div className="admin-created-links" tabIndex={-1} ref={list} role="group" aria-label={`Collegamenti, pagina ${currentPage} di ${pages}`}>
      {invitations.slice((currentPage - 1) * 20, currentPage * 20).map(invitation => <article className="admin-created-link" key={invitation.id}>
        <h4>{titles.get(invitation.id)}</h4>
        {(invitation.recipientIds.length > 1 || people.get(invitation.recipientIds[0]) !== titles.get(invitation.id)) &&
          <p className="admin-invitation-note">{invitation.recipientIds.map(id => people.get(id)).join(", ")}</p>}
        <InvitationLinkActions id={invitation.id} title={titles.get(invitation.id)!} sharing={sharing} />
      </article>)}
    </div>
    <InvitationPagination page={currentPage} pages={pages} onChange={next => { setPage(next); focusPageStart(list.current); }} label="Pagine dei collegamenti appena creati" />
  </>;
}
