import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./styles/admin.css";
import "./styles/guests.css";
import "./styles/groups.css";
import "./styles/invitations.css";
import { AdminApp } from "./AdminApp";
import { adminIdentity, organizationDependencies } from "../composition/admin";
import { createInvitationSharingConfig } from "../composition/invitationSharing";

export function mountAdmin() {
  const root = document.getElementById("admin-root");
  if (!root) throw new Error("Elemento principale amministrativo mancante.");

  createRoot(root).render(
    <StrictMode>
      <AdminApp identity={adminIdentity} organizationDependencies={organizationDependencies} sharingConfig={createInvitationSharingConfig(window.location.href)} />
    </StrictMode>,
  );
}
