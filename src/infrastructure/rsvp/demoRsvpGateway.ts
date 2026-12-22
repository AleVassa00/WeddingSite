import type { RsvpGateway } from "../../application/rsvp/contracts.ts";
import type { Guest } from "../../domain/guests/types.ts";
import { isRsvpExpired, rsvpRecipientState } from "../../domain/rsvp/rsvp.ts";

// Loaded exclusively by the DEV composition branch. Independent of the admin demo.
export function createDemoRsvpGateway(deadline: string, now: () => Date): RsvpGateway {
  const individual = [{ id: "rsvp-demo-person", firstName: "Andrea", lastName: "Esempio RSVP" }];
  const collective = [
    { id: "rsvp-demo-giulia", firstName: "Giulia", lastName: "Esempio RSVP" },
    { id: "rsvp-demo-luca", firstName: "Luca", lastName: "Esempio RSVP" },
    { id: "rsvp-demo-sara", firstName: "Sara", lastName: "Esempio RSVP" },
  ];
  const completed = [
    { id: "rsvp-demo-nora", firstName: "Nora", lastName: "Esempio RSVP" },
    { id: "rsvp-demo-paolo", firstName: "Paolo", lastName: "Esempio RSVP" },
  ];
  const recipients = new Map<string, readonly Pick<Guest, "id" | "firstName" | "lastName">[]>([
    ["rsvp-demo-individual", individual], ["rsvp-demo-collective", collective], ["rsvp-demo-completed", completed],
  ]);
  // Response bookkeeping is keyed by person, never by invitation or name. No private details are retained.
  const answered = new Set(["rsvp-demo-sara", "rsvp-demo-nora", "rsvp-demo-paolo"]);
  const resolve: RsvpGateway["resolve"] = async (reference, signal) => {
    signal.throwIfAborted();
    if (isRsvpExpired(deadline, now()) || reference === "rsvp-demo-expired") return { kind: "expired" };
    if (reference === "rsvp-demo-inactive") return { kind: "inactive" };
    if (reference === "rsvp-demo-answered") return { kind: "answered" };
    const people = recipients.get(reference);
    if (!people) return { kind: "invalid" };
    if (people.length === 1 && answered.has(people[0].id)) return { kind: "answered" };
    return { kind: "ready", recipients: people.map(person => ({ ...person, responseStatus: answered.has(person.id) ? "answered" : "pending" })) };
  };
  return {
    mode: "demo",
    resolve,
    async submit(reference, guestId, _response, signal) {
      const context = await resolve(reference, signal);
      signal.throwIfAborted();
      if (context.kind !== "ready") return context;
      const state = rsvpRecipientState(context.recipients, guestId);
      if (state !== "pending") return { kind: state };
      // Recheck after the asynchronous boundary; never overwrite a previous simulation.
      if (answered.has(guestId)) return { kind: "answered" };
      answered.add(guestId);
      return { kind: "simulated" };
    },
  };
}
