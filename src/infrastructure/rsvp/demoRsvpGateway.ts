import type { RsvpGateway } from "../../application/rsvp/contracts.ts";
import { isRsvpExpired } from "../../domain/rsvp/rsvp.ts";

// Loaded exclusively by the DEV composition branch. Independent of the admin demo.
export function createDemoRsvpGateway(deadline: string, now: () => Date): RsvpGateway {
  let answered = false;
  const resolve: RsvpGateway["resolve"] = async (reference, signal) => {
    signal.throwIfAborted();
    if (isRsvpExpired(deadline, now()) || reference === "rsvp-demo-expired") return { kind: "expired" };
    if (reference === "rsvp-demo-inactive") return { kind: "inactive" };
    if (reference === "rsvp-demo-collective") return { kind: "unsupported" };
    if (reference === "rsvp-demo-answered") return { kind: "answered" };
    if (reference !== "rsvp-demo-individual") return { kind: "invalid" };
    if (answered) return { kind: "answered" };
    return { kind: "ready", guest: { id: "rsvp-demo-person", firstName: "Andrea", lastName: "Esempio RSVP" } };
  };
  return {
    mode: "demo",
    resolve,
    async submit(reference, _response, signal) {
      const context = await resolve(reference, signal);
      signal.throwIfAborted();
      if (context.kind !== "ready") return context;
      // Recheck after the asynchronous boundary; never overwrite a previous simulation.
      if (answered) return { kind: "answered" };
      answered = true;
      return { kind: "simulated" };
    },
  };
}
