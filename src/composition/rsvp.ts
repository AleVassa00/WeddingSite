import type { RsvpGateway, RsvpService } from "../application/rsvp/contracts";
import { createRsvpService } from "../application/rsvp/service";

export async function composeRsvp(deadline: string): Promise<RsvpService> {
  const now = () => new Date();
  let gateway: RsvpGateway = {
    mode: "live",
    async resolve() { return { kind: "unavailable" }; },
    async submit() { return { kind: "unavailable" }; },
  };
  if (import.meta.env.DEV) {
    const { createDemoRsvpGateway } = await import("../infrastructure/rsvp/demoRsvpGateway");
    gateway = createDemoRsvpGateway(deadline, now);
  }
  return createRsvpService(gateway, deadline, now);
}
