import { useSyncExternalStore } from "react";
import type { MouseEvent } from "react";

export const adminSections = [
  { path: "/", title: "Dashboard", icon: "home", description: "Il riepilogo delle risposte al vostro invito." },
  { path: "/invitati", title: "Invitati", icon: "guests", description: "Qui potrete consultare e organizzare la lista degli invitati." },
  { path: "/gruppi", title: "Gruppi", icon: "groups", description: "Qui potrete organizzare invitati, gruppi e sottogruppi." },
  { path: "/inviti", title: "Inviti", icon: "invitation", description: "Componete gli inviti e consultate i destinatari." },
  { path: "/notifiche", title: "Notifiche", icon: "bell", description: "Qui troverete gli aggiornamenti sulle risposte e sulle persone aggiunte." },
  { path: "/impostazioni", title: "Impostazioni", icon: "settings", description: "Qui potrete configurare il sistema RSVP." },
] as const;

export const adminMoreSection = {
  path: "/altro",
  title: "Altro",
} as const;

export const adminMoreSections = adminSections.filter(section =>
  ["/impostazioni"].includes(section.path),
);

export const adminSidebarSections = adminSections.filter(section => section.path !== "/notifiche");

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function currentPath() {
  const path = window.location.hash.slice(1) || "/";
  return path === "/risposte" ? "/invitati" : path;
}

export function useAdminRoute() {
  return useSyncExternalStore(subscribe, currentPath);
}

export function returnToSectionStart(event: MouseEvent<HTMLAnchorElement>) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (event.currentTarget.hash !== `#${currentPath()}`) return;
  event.preventDefault();
  document.getElementById("admin-content")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}
