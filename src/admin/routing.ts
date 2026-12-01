import { useSyncExternalStore } from "react";

export const adminSections = [
  { path: "/", title: "Dashboard", description: "Il riepilogo delle risposte al vostro invito." },
  { path: "/invitati", title: "Invitati", description: "Qui potrete consultare e organizzare la lista degli invitati." },
  { path: "/gruppi", title: "Gruppi", description: "Qui potrete organizzare invitati, gruppi e sottogruppi." },
  { path: "/inviti", title: "Inviti", description: "Qui potrete gestire i collegamenti privati degli inviti." },
  { path: "/risposte", title: "Risposte RSVP", description: "Qui potrete consultare le risposte alla partecipazione." },
  { path: "/notifiche", title: "Notifiche", description: "Qui troverete gli aggiornamenti sulle risposte e sulle persone aggiunte." },
  { path: "/impostazioni", title: "Impostazioni", description: "Qui potrete configurare il sistema RSVP." },
] as const;

export const adminMoreSection = {
  path: "/altro",
  title: "Altro",
} as const;

export const adminMoreSections = adminSections.filter(section =>
  ["/risposte", "/impostazioni"].includes(section.path),
);

export const adminSidebarSections = adminSections.filter(section => section.path !== "/notifiche");

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function currentPath() {
  return window.location.hash.slice(1) || "/";
}

export function useAdminRoute() {
  return useSyncExternalStore(subscribe, currentPath);
}
