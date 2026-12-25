import type { RsvpGateway, RsvpService } from "../application/rsvp/contracts";
import { createRsvpService } from "../application/rsvp/service";

export function composeRsvp(deadline: string, ambiguousReference: boolean): RsvpService {
  const now = () => new Date();
  if (ambiguousReference) {
    return { mode: import.meta.env.DEV ? "demo" : "live", deadline,
      async resolve() { return { kind: "invalid" }; },
      async submit() { return { kind: "invalid" }; } };
  }
  if (import.meta.env.DEV) {
    // A failed demo import must affect only RSVP, never the invitation itself.
    let adapter: RsvpGateway | undefined;
    async function load() {
      const { createDemoRsvpGateway } = await import("../infrastructure/rsvp/demoRsvpGateway");
      return adapter ??= createDemoRsvpGateway(deadline, now);
    }
    return createRsvpService({
      mode: "demo",
      async resolve(...args) { return (await load()).resolve(...args); },
      async submit(...args) { return (await load()).submit(...args); },
    }, deadline, now);
  }
  return createRsvpService({
    mode: "live",
    async resolve() { return { kind: "unavailable" }; },
    async submit() { return { kind: "unavailable" }; },
  }, deadline, now);
}
