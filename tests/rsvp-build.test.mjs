import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { URL } from "node:url";

test("production assets exclude the RSVP adapter, fictitious identity and admin UI", async () => {
  const files = await readdir(new URL("../dist/assets/", import.meta.url));
  const text = (await Promise.all(files.filter(file => /\.(js|css)$/.test(file)).map(file => readFile(new URL(`../dist/assets/${file}`, import.meta.url), "utf8")))).join("\n");
  for (const marker of ["rsvp-demo-individual", "rsvp-demo-collective", "rsvp-demo-completed", "rsvp-demo-giulia", "Esempio RSVP", "rsvp-demo-person", "demoRsvpGateway", "admin-app", "Esempio Alfa", "Esempio alimentare", "recordAdministrativeResponse"]) {
    assert.equal(text.includes(marker), false, `production must exclude ${marker}`);
  }
  assert.ok(text.includes("Il modulo non è al momento disponibile"));
});
