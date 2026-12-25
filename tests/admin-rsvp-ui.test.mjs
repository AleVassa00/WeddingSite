/* global document, window */
import assert from "node:assert/strict";
import { applyGuestFilters } from "./guest-controls.mjs";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer } from "vite";

// Installed tools only. No screenshots, traces, recordings or reports.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const guests = [
  { id: "a", firstName: "Ada", lastName: "Esempio", groupId: "g", status: "pending" },
  { id: "b", firstName: "Lia", lastName: "Esempio", groupId: "g", status: "attending", response: { age: 0, dietary: "Allergia demo al latte", source: "invitation", recordedAt: "2026-12-20T10:00:00.000Z" } },
  { id: "c", firstName: "Neri", lastName: "Esempio", groupId: null, status: "declined" },
  { id: "d", firstName: "Zoe", lastName: "Esempio", groupId: null, status: "attending", response: { age: null, dietary: "", source: "administrative", recordedAt: "2026-12-20T11:00:00.000Z" } },
];

test("Invitati: unified edit and dietary UX", { timeout: 120000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    async function withPage(width, run, fixtures = guests) {
      const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, ...(width < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}) });
      const page = await context.newPage(); page.setDefaultTimeout(8000);
      const errors = []; page.on("pageerror", error => errors.push(String(error)));
      try {
        await page.clock.setFixedTime(new Date("2026-12-22T12:00:00Z"));
        if (fixtures) await page.route("**/src/composition/admin.ts*", route => route.fulfill({ contentType: "text/javascript", body: `
import { weddingConfig } from '/src/config/wedding.config.ts';
export const adminIdentity={couple:weddingConfig.couple,date:weddingConfig.date};
export const organizationDependencies={createInitialGuests:()=>${JSON.stringify(fixtures)},createInitialGroups:()=>[{id:'g',name:'Famiglia demo',parentGroupId:null}],
createInitialInvitations:()=>${fixtures === guests ? "[{id:'invite',title:'Famiglia demo',recipientIds:['a','b','c'],status:'active'}]" : "[]"},
createGuestId:()=>crypto.randomUUID(),createGroupId:()=>crypto.randomUUID(),createInvitationId:()=>crypto.randomUUID(),createResponseTimestamp:()=>new Date().toISOString()};
` }));
        await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/admin/#/invitati`);
        await page.getByRole("heading", { name: "Invitati", exact: true }).waitFor();
        await run(page);
        assert.deepEqual(errors, []);
        assert.deepEqual(await page.evaluate(() => [window.localStorage.length, window.sessionStorage.length]), [0, 0]);
      } finally { await context.close(); }
    }
    const row = (page, id) => page.locator(`[data-guest-id="${id}"]`);
    async function edit(page, id) {
      const actions = row(page, id).getByRole("button", { name: /^Azioni per / });
      if (await actions.isVisible()) {
        await actions.click();
        await page.getByRole("dialog").getByRole("button", { name: "Modifica", exact: true }).click();
      } else await row(page, id).getByRole("button", { name: /^Modifica / }).click();
      const dialog = page.getByRole("dialog", { name: "Modifica invitato", exact: true });
      await dialog.waitFor(); return dialog;
    }
    async function save(dialog) { await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).click(); await dialog.waitFor({ state: "detached" }); }
    async function layout(page, dialog) {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      if (dialog) {
        assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
        const box = await dialog.boundingBox(); const viewport = page.viewportSize();
        assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1);
      }
    }
    async function navigate(page, path) {
      await page.evaluate(value => { window.location.hash = value; }, path);
      await page.getByRole("heading", { level: 1, name: path === "/" ? "Dashboard" : path === "/inviti" ? "Inviti" : "Invitati", exact: true }).waitFor();
    }
    for (const width of [1280, 390]) {
      await t.test(`single form, sections, informative status, food indicator and metadata at ${width}px`, async () => withPage(width, async page => {
        assert.equal(await page.getByRole("button", { name: /Risposta RSVP di/ }).count(), 0);
        assert.equal(await row(page, "b").locator("select").count(), 0);
        assert.equal(await row(page, "b").locator(".admin-dietary-preview").innerText(), "Allergia demo al latte");
        assert.ok(await row(page, "b").locator(".admin-dietary-preview").isVisible());
        if (width > 900) assert.ok(await page.getByRole("columnheader", { name: "Esigenze alimentari", exact: true }).isVisible());
        else assert.ok(await row(page, "b").locator(".admin-dietary-mobile-icon").isVisible());
        let dialog = await edit(page, "b");
        assert.ok(await dialog.getByRole("group", { name: "Dati anagrafici", exact: true }).isVisible());
        assert.ok(await dialog.getByRole("group", { name: "Partecipazione", exact: true }).isVisible());
        assert.equal(await dialog.getByRole("textbox", { name: /Età al giorno/ }).inputValue(), "0");
        assert.equal(await dialog.getByRole("textbox", { name: /Allergie, intolleranze/ }).inputValue(), "Allergia demo al latte");
        assert.ok(await dialog.getByText("Tramite invito", { exact: true }).isVisible());
        assert.match(await dialog.innerText(), /20 dicembre 2026/);
        await layout(page, dialog); await page.keyboard.press("Escape");
        await page.waitForFunction(label => document.activeElement?.getAttribute("aria-label") === label,
          width < 900 ? "Azioni per Lia Esempio" : "Modifica Lia Esempio");
        dialog = await edit(page, "d");
        assert.equal(await dialog.getByRole("textbox", { name: /Età al giorno/ }).inputValue(), "");
        assert.ok(await dialog.getByText(/Lascia vuoto se non ancora nota/).isVisible());
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        dialog = await edit(page, "c"); assert.equal(await dialog.getByText("Non disponibile", { exact: true }).count(), 2);
      }));

      await t.test(`atomic name/RSVP save, validation, counters, invites and unchanged metadata at ${width}px`, async () => withPage(width, async page => {
        let dialog = await edit(page, "a");
        await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Adriana");
        await dialog.locator("#guest-response-status").selectOption("attending");
        await dialog.getByRole("textbox", { name: /Età al giorno/ }).fill("-1");
        await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).click();
        await dialog.locator("#admin-response-age-error").waitFor();
        assert.match(await row(page, "a").locator(".admin-guest-contact-identity").innerText(), /^Ada\s+Esempio/); assert.ok(await row(page, "a").getByText("In attesa", { exact: true }).isVisible());
        await dialog.getByRole("textbox", { name: /Età al giorno/ }).fill("0");
        await dialog.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("Nuova esigenza");
        await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("");
        await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).click();
        await dialog.locator("#guest-first-name-error").waitFor();
        assert.ok(await row(page, "a").getByText("In attesa", { exact: true }).isVisible());
        await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Adriana");
        await layout(page, dialog); await save(dialog);
        assert.match(await row(page, "a").locator(".admin-guest-contact-identity").innerText(), /^Adriana\s+Esempio/);
        assert.ok(await row(page, "a").getByText("Presente", { exact: true }).isVisible());
        assert.ok(await row(page, "a").locator(".admin-guest-group-label:visible").getByText("Famiglia demo", { exact: true }).isVisible());
        await navigate(page, "/"); await page.getByText("4 risposte su 4 invitati", { exact: true }).waitFor();
        await navigate(page, "/inviti"); await page.getByText("3 su 3 hanno risposto", { exact: true }).waitFor();
        await navigate(page, "/invitati"); dialog = await edit(page, "a");
        assert.equal(await dialog.getByRole("textbox", { name: /Età al giorno/ }).inputValue(), "0");
        assert.ok(await dialog.getByText("Registrazione amministrativa", { exact: true }).isVisible());
        await page.clock.setFixedTime(new Date("2026-12-24T12:00:00Z"));
        await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Adriano"); await save(dialog);
        dialog = await edit(page, "a"); assert.match(await dialog.innerText(), /22 dicembre 2026/);
      }));

      await t.test(`removal, reset and cancellation preserve confirmations without partial renames at ${width}px`, async () => withPage(width, async page => {
        let dialog = await edit(page, "b");
        await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Elisa");
        await dialog.locator("#guest-response-status").selectOption("declined");
        assert.equal(await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).isDisabled(), true);
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        assert.match(await row(page, "b").locator(".admin-guest-contact-identity").innerText(), /^Lia\s+Esempio/); assert.ok(await row(page, "b").locator(".admin-dietary-preview").isVisible());
        dialog = await edit(page, "b"); await dialog.locator("#guest-response-status").selectOption("declined");
        await dialog.getByRole("checkbox", { name: /^Confermo/ }).check(); await save(dialog);
        assert.equal(await row(page, "b").locator(".admin-dietary-preview").count(), 0);
        dialog = await edit(page, "b"); await dialog.locator("#guest-response-status").selectOption("pending");
        await dialog.getByRole("checkbox", { name: /^Confermo/ }).check();
        await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Elisa");
        assert.equal(await dialog.getByRole("checkbox", { name: /^Confermo/ }).isChecked(), false);
        assert.equal(await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).isDisabled(), true);
        await dialog.getByRole("checkbox", { name: /^Confermo/ }).check(); await save(dialog);
        assert.match(await row(page, "b").locator(".admin-guest-contact-identity").innerText(), /^Elisa\s+Esempio/); assert.ok(await row(page, "b").getByText("In attesa", { exact: true }).isVisible());
        dialog = await edit(page, "b"); assert.equal(await dialog.getByText("Registrazione amministrativa", { exact: true }).count(), 0);
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        await navigate(page, "/inviti"); await page.getByText("1 su 3 hanno risposto", { exact: true }).waitFor();
      }));

      await t.test(`unknown age vs zero, clearing details, and duplicate consent at ${width}px`, async () => withPage(width, async page => {
        let dialog = await edit(page, "b");
        await dialog.getByRole("textbox", { name: /Età al giorno/ }).fill("");
        await dialog.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("");
        await dialog.getByRole("checkbox", { name: /^Confermo/ }).check(); await save(dialog);
        dialog = await edit(page, "b"); assert.equal(await dialog.getByRole("textbox", { name: /Età al giorno/ }).inputValue(), "");
        await dialog.getByRole("textbox", { name: /Età al giorno/ }).fill("0"); await save(dialog);
        dialog = await edit(page, "a"); await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Lia");
        await dialog.locator("#guest-response-status").selectOption("attending");
        await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).click();
        await dialog.getByText("Possibile omonimo", { exact: true }).waitFor();
        assert.match(await row(page, "a").locator(".admin-guest-contact-identity").innerText(), /^Ada\s+Esempio/); assert.ok(await row(page, "a").getByText("In attesa", { exact: true }).isVisible());
        await dialog.getByRole("checkbox", { name: /Ho verificato il nominativo/ }).check(); await save(dialog);
        dialog = await edit(page, "a"); assert.equal(await dialog.getByRole("textbox", { name: /Età al giorno/ }).inputValue(), "");
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click(); await page.reload();
        assert.match(await row(page, "a").locator(".admin-guest-contact-identity").innerText(), /^Ada\s+Esempio/);
      }));

      const many = Array.from({ length: 47 }, (_, i) => ({ id: `p${i}`, firstName: i === 45 ? "Zoe" : "Anna", lastName: "Esempio", groupId: null,
        status: i < 25 ? "pending" : i === 46 ? "declined" : "attending",
        ...(i >= 25 ? { response: { age: null, dietary: "Nota demo", source: "administrative", recordedAt: "2026-12-20T10:00:00Z" } } : {}) }));
      await t.test(`food filter combines with search/status and precedes pagination at ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: "Successiva", exact: true }).click(); await page.getByRole("button", { name: "Successiva", exact: true }).click();
        await applyGuestFilters(page, { dietary: true });
        await page.getByText("1–20 di 21 invitati", { exact: true }).waitFor();
        assert.equal(await page.locator("[data-guest-id]").count(), 20);
        await page.getByRole("button", { name: "Successiva", exact: true }).click();
        assert.equal(await page.locator("[data-guest-id]").count(), 1);
        await applyGuestFilters(page, { status: "declined" });
        await page.getByRole("heading", { name: "Nessun invitato trovato", exact: true }).waitFor();
        await page.getByText(/disponibili solo per i presenti/).waitFor();
        await applyGuestFilters(page, { status: "all" });
        await page.getByRole("searchbox", { name: "Cerca per nome o cognome", exact: true }).fill("Zoe");
        await page.getByText("1–1 di 1 invitato", { exact: true }).waitFor();
        assert.equal(await page.locator("[data-guest-id]").count(), 1); await layout(page);
      }, many));
    }
    await t.test("actual composition supports unified editing and adding a new pending guest", async () => withPage(390, async page => {
      await page.getByRole("searchbox", { name: "Cerca per nome o cognome", exact: true }).fill("Ada Esempio Alfa");
      await page.getByRole("button", { name: "Azioni per Ada Esempio Alfa", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Modifica", exact: true }).click();
      let dialog = page.getByRole("dialog", { name: "Modifica invitato", exact: true });
      assert.equal(await dialog.getByRole("textbox", { name: /Allergie, intolleranze/ }).inputValue(), "Esempio alimentare: senza lattosio");
      await save(dialog);
      await page.getByRole("button", { name: "Aggiungi invitato", exact: true }).click();
      dialog = page.getByRole("dialog", { name: "Aggiungi invitato", exact: true });
      await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Alex"); await dialog.getByRole("textbox", { name: "Cognome", exact: true }).fill("Esempio");
      await dialog.getByRole("button", { name: "Aggiungi invitato", exact: true }).click(); await dialog.waitFor({ state: "detached" });
      await page.getByRole("searchbox", { name: "Cerca per nome o cognome", exact: true }).fill("Alex Esempio");
      assert.equal(await page.locator("[data-guest-id]").count(), 1); assert.ok(await page.locator("[data-guest-id]").getByText("In attesa", { exact: true }).isVisible());
    }, false));
  } finally { await browser?.close(); await server.close(); }
});
