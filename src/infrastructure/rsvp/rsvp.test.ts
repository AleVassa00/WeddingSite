import assert from "node:assert/strict";
import test from "node:test";
import { createRsvpService } from "../../application/rsvp/service.ts";
import type { RsvpGateway } from "../../application/rsvp/contracts.ts";
import { createDemoRsvpGateway } from "./demoRsvpGateway.ts";

const deadline = "2027-07-31";
const now = () => new Date("2027-06-01T12:00:00Z");
const signal = () => new AbortController().signal;
const draft = { attendance: "attending" as const, age: "0", dietary: "" };

test("missing and expired references never access the gateway or expose names", async () => {
  const gateway: RsvpGateway = { mode: "live", async resolve() { throw new Error("must not resolve"); }, async submit() { throw new Error("must not submit"); } };
  const service = createRsvpService(gateway, deadline, now);
  assert.deepEqual(await service.resolve(null, signal()), { kind: "missing" });
  assert.deepEqual(await service.submit(null, draft, signal()), { kind: "missing" });
  const expired = createRsvpService(gateway, deadline, () => new Date("2027-08-01T00:00:00Z"));
  assert.deepEqual(await expired.resolve("any", signal()), { kind: "expired" });
  assert.deepEqual(await expired.submit("any", draft, signal()), { kind: "expired" });
});

test("service validates before submission and strips dietary/age data for absence", async () => {
  let submissions = 0;
  const gateway: RsvpGateway = { mode: "live",
    async resolve() { return { kind: "ready", guest: { id: "one", firstName: "Test", lastName: "Example" } }; },
    async submit(_reference, response) { submissions++; assert.deepEqual(response, { attendance: "declined" }); return { kind: "recorded" }; },
  };
  const service = createRsvpService(gateway, deadline, now);
  assert.equal((await service.submit("one", { ...draft, age: "" }, signal())).kind, "invalid-fields");
  assert.equal(submissions, 0);
  assert.equal((await service.submit("one", { attendance: "declined", age: "25", dietary: "private" }, signal())).kind, "recorded");
  assert.equal(submissions, 1);
});

test("demo invalid, inactive, expired, collective and answered contexts never submit or reveal guests", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  for (const [reference, kind] of [["demo-1", "invalid"], ["unknown", "invalid"], ["rsvp-demo-inactive", "inactive"], ["rsvp-demo-expired", "expired"], ["rsvp-demo-collective", "unsupported"], ["rsvp-demo-answered", "answered"]]) {
    assert.deepEqual(await service.resolve(reference, signal()), { kind });
    assert.deepEqual(await service.submit(reference, draft, signal()), { kind });
  }
});

test("demo resolves only one public identity and simulates once, resets with a new adapter", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  assert.deepEqual(await service.resolve("rsvp-demo-individual", signal()), { kind: "ready", guest: { id: "rsvp-demo-person", firstName: "Andrea", lastName: "Esempio RSVP" } });
  const results = await Promise.all([service.submit("rsvp-demo-individual", draft, signal()), service.submit("rsvp-demo-individual", draft, signal())]);
  assert.deepEqual(results.map(result => result.kind).sort(), ["answered", "simulated"]);
  assert.deepEqual(await service.resolve("rsvp-demo-individual", signal()), { kind: "answered" });
  assert.equal((await createDemoRsvpGateway(deadline, now).resolve("rsvp-demo-individual", signal())).kind, "ready");
});

test("deadline is rechecked after asynchronous resolution and abort never submits", async () => {
  let current = now();
  const gateway: RsvpGateway = { mode: "live",
    async resolve() { current = new Date("2027-08-01T00:00:00Z"); return { kind: "ready", guest: { id: "one", firstName: "Test", lastName: "Example" } }; },
    async submit() { throw new Error("must not submit"); },
  };
  const service = createRsvpService(gateway, deadline, () => current);
  assert.deepEqual(await service.submit("one", draft, signal()), { kind: "expired" });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(service.resolve("one", controller.signal), { name: "AbortError" });
});

test("gateway errors propagate for the UI to offer retry", async () => {
  const gateway: RsvpGateway = { mode: "live", async resolve() { throw new Error("offline"); }, async submit() { throw new Error("offline"); } };
  await assert.rejects(createRsvpService(gateway, deadline, now).resolve("one", signal()), /offline/);
});
