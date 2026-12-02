import assert from "node:assert/strict";
import test from "node:test";
import { dropInstruction, resolveDropTarget, siblingSlots } from "./dropTargets.ts";

test("leading, intermediate and trailing group gaps have stable identities without storing an order", () => {
  const slots = siblingSlots("family", ["a", "b"]);
  assert.deepEqual(slots.map(slot => slot.before), ["a", "b", null]);
  assert.equal(slots[1].id, siblingSlots("family", ["new", "b"])[1].id);
  assert.notEqual(slots[0].id, siblingSlots(null, ["a"])[0].id);
});

test("an empty container still has one explicit drop slot", () => {
  assert.deepEqual(siblingSlots(null, []), [{ id: "drop:gap:root:end", before: null }]);
  assert.deepEqual(siblingSlots("deep-parent", []), [{ id: "drop:gap:group:deep-parent:end", before: null }]);
});

test("zone identities distinguish the root from group IDs and escape separators", () => {
  assert.notEqual(siblingSlots(null, ["a"])[0].id, siblingSlots("root", ["a"])[0].id);
  assert.notEqual(siblingSlots("a:before:b", ["c"])[0].id, siblingSlots("a", ["b:before:c"])[0].id);
});

test("the box and the gap beside it select different containers", () => {
  const box = { destination: "child", valid: true };
  const gap = { destination: "parent", valid: true };
  const root = { destination: null, valid: true };
  const targets = new Map<string, { destination: string | null; valid: boolean }>([["box", box], ["gap", gap], ["root", root]]);
  assert.equal(resolveDropTarget(["box", "gap", "root"], targets), box);
  assert.equal(resolveDropTarget(["gap", "root"], targets), gap);
  assert.equal(resolveDropTarget(["root"], targets), root);
});

test("an invalid nested target cannot fall through to a valid ancestor", () => {
  const inner = { destination: "descendant", valid: false };
  const root = { destination: null, valid: true };
  const targets = new Map<string, { destination: string | null; valid: boolean }>([["inner", inner], ["root", root]]);
  assert.equal(resolveDropTarget(["inner", "root"], targets), inner);
  assert.equal(resolveDropTarget(["stale", "root"], targets), null);
  assert.equal(resolveDropTarget([], targets), null);
});

test("feedback distinguishes insertion, sibling placement and extraction without implying a stored order", () => {
  assert.equal(dropInstruction({ destination: "a", label: "Famiglia A", intent: "inside" }), "Dentro Famiglia A");
  assert.equal(dropInstruction({ destination: "a", label: "Famiglia A", intent: "beside" }), "In Famiglia A, insieme agli altri gruppi");
  assert.equal(dropInstruction({ destination: "a", label: "Famiglia A", intent: "outside" }), "Estrai in Famiglia A");
  assert.equal(dropInstruction({ destination: null, label: "Tutti i gruppi", intent: "beside" }), "Fuori dai gruppi");
});
