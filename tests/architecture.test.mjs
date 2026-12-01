import assert from "node:assert/strict";
import test from "node:test";
import { ESLint } from "eslint";

const eslint = new ESLint();

async function restrictedImports(filePath, imports) {
  for (const source of imports) {
    const [result] = await eslint.lintText(`import type { Value } from "${source}"; export type { Value };`, { filePath });
    assert.ok(result.messages.some(message => message.ruleId === "no-restricted-imports"), `${filePath} deve rifiutare ${source}`);
  }
}

test("domain rejects React and outer layers through relative paths and aliases", async () => {
  await restrictedImports("src/domain/guests/probe.ts", [
    "react", "react-dom/client", "../../application/guests/contracts", "@/src/application/guests/contracts",
    "../../admin/identity", "@/src/presentation/components/HeroSection", "../../composition/admin",
    "../../config/wedding.config", "../../infrastructure/guests", "../../shared/ui/Monogram",
  ]);
  const [jsx] = await eslint.lintText("export const value = <div />;", { filePath: "src/domain/probe.tsx" });
  assert.ok(jsx.messages.some(message => message.ruleId === "no-restricted-syntax"));
  const [browser] = await eslint.lintText("export const value = window.location;", { filePath: "src/domain/probe.ts" });
  assert.ok(browser.messages.some(message => message.ruleId === "no-restricted-globals"));
});

test("application rejects presentation and concrete composition dependencies", async () => {
  await restrictedImports("src/application/guests/probe.ts", [
    "../../admin/pages/AdminGuests", "@/src/admin/data/demoGuests", "../../presentation/components/GiftsSection",
    "../../composition/admin", "@/src/config/wedding.config", "../../infrastructure/guests",
  ]);
  await restrictedImports("src/application/guests/state.ts", ["react", "react-dom", "@/src/admin/identity"]);
});

test("shared UI rejects coupling to application-specific areas", async () => {
  await restrictedImports("src/shared/ui/probe.ts", [
    "../../admin/components/AdminLayout", "@/src/presentation/components/HeroSection",
    "../../application/guests/contracts", "../../composition/admin", "../../config/wedding.config",
  ]);
});

test("legitimate inward dependencies and React hook adapters remain allowed", async () => {
  for (const [filePath, source] of [
    ["src/domain/guests/probe.ts", "./types.ts"],
    ["src/application/guests/probe.ts", "../../domain/guests/types"],
    ["src/application/guests/useGuests.ts", "react"],
    ["src/shared/ui/probe.ts", "react"],
    ["src/shared/ui/probe.ts", "@/src/domain/wedding/types"],
  ]) {
    const [result] = await eslint.lintText(`import type { Value } from "${source}"; export type { Value };`, { filePath });
    assert.equal(result.errorCount, 0, JSON.stringify({ filePath, source, messages: result.messages }));
  }
});
