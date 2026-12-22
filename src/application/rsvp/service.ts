import { isRsvpExpired, rsvpRecipientState, validateRsvp } from "../../domain/rsvp/rsvp.ts";
import type { RsvpGateway, RsvpService } from "./contracts.ts";

export function createRsvpService(gateway: RsvpGateway, deadline: string, now: () => Date): RsvpService {
  const resolve: RsvpService["resolve"] = async (reference, signal) => {
    signal.throwIfAborted();
    if (!reference) return { kind: "missing" };
    if (isRsvpExpired(deadline, now())) return { kind: "expired" };
    const context = await gateway.resolve(reference, signal);
    signal.throwIfAborted();
    return isRsvpExpired(deadline, now()) ? { kind: "expired" } : context;
  };
  return {
    mode: gateway.mode,
    deadline,
    resolve,
    async submit(reference, guestId, draft, signal) {
      const context = await resolve(reference, signal);
      signal.throwIfAborted();
      if (context.kind !== "ready") return context;
      if (isRsvpExpired(deadline, now())) return { kind: "expired" };
      const state = rsvpRecipientState(context.recipients, guestId);
      if (state !== "pending") return { kind: state };
      const validation = validateRsvp(draft);
      if (validation.kind === "invalid") return { kind: "invalid-fields", errors: validation.errors };
      const result = await gateway.submit(reference!, guestId, validation.response, signal);
      return result.kind === "simulated" || result.kind === "recorded" ? { ...result, guestId } : result;
    },
  };
}
