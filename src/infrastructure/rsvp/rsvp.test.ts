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
  assert.deepEqual(await service.submit(null, "rsvp-demo-person", draft, signal()), { kind: "missing" });
  const expired = createRsvpService(gateway, deadline, () => new Date("2027-08-01T00:00:00Z"));
  assert.deepEqual(await expired.resolve("any", signal()), { kind: "expired" });
  assert.deepEqual(await expired.submit("any", "rsvp-demo-person", draft, signal()), { kind: "expired" });
});

test("service validates before submission and strips dietary/age data for absence", async () => {
  let submissions = 0;
  const gateway: RsvpGateway = { mode: "live",
    async resolve() { return { kind: "ready", recipients: [{ id: "one", firstName: "Test", lastName: "Example", responseStatus: "pending" }] }; },
    async submit(_reference, guestId, response) { submissions++; assert.equal(guestId, "one"); assert.deepEqual(response, { attendance: "declined" }); return { kind: "recorded" }; },
  };
  const service = createRsvpService(gateway, deadline, now);
  assert.equal((await service.submit("one", "one", { ...draft, age: "" }, signal())).kind, "invalid-fields");
  assert.equal(submissions, 0);
  assert.deepEqual(await service.submit("one", "one", { attendance: "declined", age: "25", dietary: "private" }, signal()), { kind: "recorded", guestId: "one" });
  assert.equal(submissions, 1);
});

test("demo invalid, inactive, expired and answered contexts never submit or reveal guests", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  for (const [reference, kind] of [["demo-1", "invalid"], ["unknown", "invalid"], ["rsvp-demo-inactive", "inactive"], ["rsvp-demo-expired", "expired"], ["rsvp-demo-answered", "answered"]]) {
    assert.deepEqual(await service.resolve(reference, signal()), { kind });
    assert.deepEqual(await service.submit(reference, "rsvp-demo-person", draft, signal()), { kind });
  }
});

test("demo resolves only one public identity and simulates once, resets with a new adapter", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  assert.deepEqual(await service.resolve("rsvp-demo-individual", signal()), { kind: "ready", recipients: [{ id: "rsvp-demo-person", firstName: "Andrea", lastName: "Esempio RSVP", responseStatus: "pending" }] });
  const results = await Promise.all([service.submit("rsvp-demo-individual", "rsvp-demo-person", draft, signal()), service.submit("rsvp-demo-individual", "rsvp-demo-person", draft, signal())]);
  assert.deepEqual(results.map(result => result.kind).sort(), ["answered", "simulated"]);
  assert.deepEqual(await service.resolve("rsvp-demo-individual", signal()), { kind: "answered" });
  assert.equal((await createDemoRsvpGateway(deadline, now).resolve("rsvp-demo-individual", signal())).kind, "ready");
});

test("deadline is rechecked after asynchronous resolution and abort never submits", async () => {
  let current = now();
  const gateway: RsvpGateway = { mode: "live",
    async resolve() { current = new Date("2027-08-01T00:00:00Z"); return { kind: "ready", recipients: [{ id: "one", firstName: "Test", lastName: "Example", responseStatus: "pending" }] }; },
    async submit() { throw new Error("must not submit"); },
  };
  const service = createRsvpService(gateway, deadline, () => current);
  assert.deepEqual(await service.submit("one", "one", draft, signal()), { kind: "expired" });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(service.resolve("one", controller.signal), { name: "AbortError" });
});

test("empty or ambiguous recipient IDs fail closed, while homonyms keep their own IDs", async () => {
  const person = { id: "one", firstName: "Ada", lastName: "Esempio", responseStatus: "pending" } as const;
  for (const recipients of [[], [person, person], [{ ...person, id: " " }]]) {
    const service = createRsvpService({ mode: "live", async resolve() { return { kind: "ready", recipients }; },
      async submit() { throw new Error("must not submit"); } }, deadline, now);
    assert.deepEqual(await service.resolve("link", signal()), { kind: "invalid" });
    assert.deepEqual(await service.submit("link", "one", draft, signal()), { kind: "invalid" });
  }
  const controller = new AbortController();
  const service = createRsvpService({ mode: "live",
    async resolve() { return { kind: "ready", recipients: [person, { ...person, id: "two" }] }; },
    async submit(_reference, id) { assert.equal(id, "two"); controller.abort(); return { kind: "recorded" }; },
  }, deadline, now);
  await assert.rejects(service.submit("link", "two", draft, controller.signal), { name: "AbortError" });
});

test("gateway errors propagate for the UI to offer retry", async () => {
  const gateway: RsvpGateway = { mode: "live", async resolve() { throw new Error("offline"); }, async submit() { throw new Error("offline"); } };
  await assert.rejects(createRsvpService(gateway, deadline, now).resolve("one", signal()), /offline/);
});

test("collective context contains only authorized identities and summary states, never response details", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  const context = await service.resolve("rsvp-demo-collective", signal());
  assert.deepEqual(context, { kind: "ready", recipients: [
    { id: "rsvp-demo-giulia", firstName: "Giulia", lastName: "Esempio RSVP", responseStatus: "pending" },
    { id: "rsvp-demo-luca", firstName: "Luca", lastName: "Esempio RSVP", responseStatus: "pending" },
    { id: "rsvp-demo-sara", firstName: "Sara", lastName: "Esempio RSVP", responseStatus: "answered" },
  ] });
});

test("collective responses are partial, independent, and cannot overwrite a person already answered", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  assert.deepEqual(await service.submit("rsvp-demo-collective", "rsvp-demo-sara", draft, signal()), { kind: "answered" });
  assert.deepEqual(await service.submit("rsvp-demo-collective", "rsvp-demo-luca", { ...draft, dietary: "private detail" }, signal()), { kind: "simulated", guestId: "rsvp-demo-luca" });
  let context = await service.resolve("rsvp-demo-collective", signal());
  assert.equal(context.kind, "ready");
  if (context.kind !== "ready") return;
  assert.deepEqual(context.recipients.map(person => person.responseStatus), ["pending", "answered", "answered"]);
  assert.equal(JSON.stringify(context).includes("private detail"), false);
  assert.deepEqual(await service.submit("rsvp-demo-collective", "rsvp-demo-luca", { attendance: "declined", age: "", dietary: "" }, signal()), { kind: "answered" });
  assert.equal((await service.submit("rsvp-demo-collective", "rsvp-demo-giulia", { attendance: "declined", age: "", dietary: "" }, signal())).kind, "simulated");
  context = await service.resolve("rsvp-demo-collective", signal());
  assert.equal(context.kind, "ready");
  if (context.kind === "ready") assert.ok(context.recipients.every(person => person.responseStatus === "answered"));
  assert.equal((await service.resolve("rsvp-demo-individual", signal())).kind, "ready");
});

test("foreign person IDs are rejected by both service and adapter without altering any response", async () => {
  const gateway = createDemoRsvpGateway(deadline, now);
  const service = createRsvpService(gateway, deadline, now);
  const before = await service.resolve("rsvp-demo-collective", signal());
  for (const guestId of ["", "unknown", "rsvp-demo-person", "Giulia Esempio RSVP"]) {
    assert.deepEqual(await service.submit("rsvp-demo-collective", guestId, draft, signal()), { kind: "invalid" });
    assert.deepEqual(await gateway.submit("rsvp-demo-collective", guestId, { attendance: "declined" }, signal()), { kind: "invalid" });
  }
  assert.deepEqual(await service.resolve("rsvp-demo-collective", signal()), before);
});

test("concurrent submissions for the same collective recipient simulate once; distinct recipients can respond", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  const results = await Promise.all([
    service.submit("rsvp-demo-collective", "rsvp-demo-giulia", draft, signal()),
    service.submit("rsvp-demo-collective", "rsvp-demo-giulia", draft, signal()),
    service.submit("rsvp-demo-collective", "rsvp-demo-luca", draft, signal()),
  ]);
  assert.deepEqual(results.map(result => result.kind), ["simulated", "answered", "simulated"]);
});

test("an already completed collective invitation stays readable and cannot be changed", async () => {
  const service = createRsvpService(createDemoRsvpGateway(deadline, now), deadline, now);
  const context = await service.resolve("rsvp-demo-completed", signal());
  assert.equal(context.kind, "ready");
  if (context.kind !== "ready") return;
  assert.ok(context.recipients.every(person => person.responseStatus === "answered"));
  for (const person of context.recipients) assert.deepEqual(await service.submit("rsvp-demo-completed", person.id, draft, signal()), { kind: "answered" });
  assert.deepEqual(await service.resolve("rsvp-demo-completed", signal()), context);
});

test("collective validation, expiry and cancellation never mark a pending person as answered", async () => {
  let current = now();
  const gateway = createDemoRsvpGateway(deadline, () => current);
  const service = createRsvpService(gateway, deadline, () => current);
  const before = await service.resolve("rsvp-demo-collective", signal());
  assert.equal((await service.submit("rsvp-demo-collective", "rsvp-demo-luca", { ...draft, age: "" }, signal())).kind, "invalid-fields");
  const controller = new AbortController(); controller.abort();
  await assert.rejects(service.submit("rsvp-demo-collective", "rsvp-demo-luca", draft, controller.signal), { name: "AbortError" });
  current = new Date("2027-08-01T00:00:00Z");
  assert.deepEqual(await service.submit("rsvp-demo-collective", "rsvp-demo-luca", draft, signal()), { kind: "expired" });
  assert.deepEqual(await gateway.submit("rsvp-demo-collective", "rsvp-demo-luca", { attendance: "declined" }, signal()), { kind: "expired" });
  current = now();
  assert.deepEqual(await service.resolve("rsvp-demo-collective", signal()), before);
});
