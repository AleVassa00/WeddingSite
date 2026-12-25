/* global document, window, navigator */
import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
import { URL } from "node:url";
import { createRequire } from "node:module";
import { createServer } from "vite";

// Reuses an installed browser/Playwright. No downloads, screenshots, traces or recordings.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const groups = [
  { id: "a", name: "Famiglia A", parentGroupId: null },
  { id: "b", name: "Nucleo B", parentGroupId: "a" },
  { id: "c", name: "Ramo C", parentGroupId: "b" },
  { id: "d", name: "Amici D", parentGroupId: null },
  { id: "empty", name: "Vuoto", parentGroupId: null },
  ...Array.from({ length: 22 }, (_, i) => ({ id: `extra${i}`, name: `Gruppo ${String(i).padStart(2, "0")}`, parentGroupId: null })),
];
const guests = Array.from({ length: 45 }, (_, i) => ({
  id: `p${i}`, firstName: `Ospite ${String(i).padStart(2, "0")}`, lastName: "Esempio",
  groupId: i < 4 ? ["a", "b", "c", "d"][i] : null,
  status: ["pending", "attending", "declined"][i % 3],
}));
const guestName = i => `Ospite ${String(i).padStart(2, "0")} Esempio`;
const selection = (dialog, i) => dialog.getByRole("checkbox", { name: `Seleziona ${guestName(i)}`, exact: true });
async function requestDeletion(page, index) {
  const menu = page.getByRole("button", { name: `Azioni per ${guestName(index)}`, exact: true });
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole("dialog").getByRole("button", { name: "Elimina", exact: true }).click();
  } else await page.getByRole("button", { name: `Elimina ${guestName(index)}`, exact: true }).click();
  await page.getByRole("button", { name: "Elimina invitato", exact: true }).click();
}
async function count(dialog, expected) {
  assert.match(await dialog.locator(".admin-invitation-footer > p").innerText(), new RegExp(`^${expected} destinatari?`));
}
async function finishCreation(page) {
  const completed = page.getByRole("dialog", { name: /^Invito creato$|^Inviti creati$/ });
  await completed.waitFor();
  await completed.getByRole("button", { name: "Fine", exact: true }).click();
  // Tests that inspect the catalogue navigate explicitly; creation no longer redirects.
  await page.evaluate(() => window.location.hash = "/inviti");
  await page.getByRole("heading", { level: 1, name: "Inviti", exact: true }).waitFor();
}
async function mockClipboard(page, fail = false) {
  await page.evaluate(fails => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async value => {
      if (fails) throw new Error("Clipboard denied");
      window.__copiedLink = value;
    } } });
  }, fail);
}
async function copiedLink(page) { return page.evaluate(() => window.__copiedLink); }
async function layout(page, dialog) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "nessun overflow orizzontale");
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1, JSON.stringify(box));
  assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1), "contenuto contenuto nel dialogo");
  const footer = await dialog.locator(".admin-invitation-footer").boundingBox();
  assert.ok(footer.y + footer.height <= viewport.height, "conferma sempre visibile");
}

test("Inviti: flussi mirati fino alla fase 1.8.1.3", { timeout: 180000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    const address = `http://127.0.0.1:${server.httpServer.address().port}/admin/`;
    async function withPage(width, run, invitations = [], route = "/inviti", guestFixtures = guests) {
      const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, ...(width < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}) });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.route("**/src/composition/admin.ts*", request => request.fulfill({ contentType: "text/javascript", body: `import {weddingConfig} from "/src/config/wedding.config.ts";
export const adminIdentity={couple:weddingConfig.couple,date:weddingConfig.date};
export const organizationDependencies={createResponseTimestamp:()=>new Date().toISOString(),createInitialGroups:()=>${JSON.stringify(groups)},createInitialGuests:()=>${JSON.stringify(guestFixtures)},createInitialInvitations:()=>${JSON.stringify(invitations)},createGuestId:()=>crypto.randomUUID(),createGroupId:()=>crypto.randomUUID(),createInvitationId:()=>crypto.randomUUID()};` }));
      try {
        await page.goto(`${address}#${route}`);
        await page.getByRole("heading", { level: 1, name: route === "/inviti" ? "Inviti" : "Gruppi", exact: true }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        await run(page, context);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const width of [1280, 390]) {
      await t.test(`esclusione individuale mantenuta selezionando il gruppo superiore a ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await dialog.getByRole("button", { name: "Gruppi", exact: true }).click();
        await dialog.getByRole("button", { name: "Apri gruppo Famiglia A" }).click();
        await dialog.getByRole("checkbox", { name: "Seleziona gruppo Nucleo B" }).check();
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        await dialog.getByRole("button", { name: `Escludi ${guestName(1)}` }).click();
        await dialog.getByRole("button", { name: "Torna alla selezione" }).click();
        const ancestor = dialog.getByRole("checkbox", { name: "Seleziona tutto Famiglia A" });
        await ancestor.click();
        await count(dialog, 2);
        assert.equal(await ancestor.evaluate(input => input.indeterminate), true);
        await dialog.getByRole("button", { name: "Persone", exact: true }).click();
        assert.equal(await selection(dialog, 1).isChecked(), false);
        await selection(dialog, 1).check();
        await count(dialog, 3);
      }));

      await t.test(`selezione mista, gerarchia, ricerca, pagine e riepilogo a ${width}px`, async () => withPage(width, async page => {
        assert.ok(await page.getByText("Ogni invito comincia dalle persone", { exact: true }).isVisible());
        assert.equal(await page.getByRole("searchbox").count(), 0);
        const editor = page.locator("summary").filter({ hasText: "Messaggio WhatsApp" });
        await editor.click();
        const field = page.getByRole("textbox", { name: "Testo personalizzato" });
        assert.ok(await field.evaluate(node => node.getBoundingClientRect().right <= node.closest("details").getBoundingClientRect().right + 1));
        await editor.click();
        await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await layout(page, dialog);
        assert.equal(await dialog.getByRole("button", { name: "Rivedi selezione" }).isDisabled(), true);
        assert.equal(await page.evaluate(() => document.activeElement.tagName), "H3");
        if (width < 500) await dialog.getByRole("button", { name: "Gruppi", exact: true }).tap();
        else await dialog.getByRole("button", { name: "Gruppi", exact: true }).click();
        await dialog.getByRole("checkbox", { name: "Seleziona gruppo Famiglia A", exact: true }).check();
        await count(dialog, 3);
        await dialog.getByRole("button", { name: "Apri gruppo Famiglia A", exact: true }).click();
        assert.equal(await dialog.getByRole("checkbox", { name: "Seleziona gruppo Nucleo B", exact: true }).isChecked(), true);
        await dialog.getByRole("button", { name: "Apri gruppo Nucleo B", exact: true }).click();
        assert.equal(await dialog.getByRole("checkbox", { name: "Seleziona gruppo Ramo C", exact: true }).isChecked(), true);
        await selection(dialog, 1).uncheck();
        await count(dialog, 2);
        assert.equal(await dialog.getByRole("checkbox", { name: "Seleziona tutto Nucleo B", exact: true }).evaluate(input => input.indeterminate), true);
        await dialog.getByRole("button", { name: "Tutti i gruppi", exact: true }).click();
        assert.equal(await dialog.getByRole("checkbox", { name: "Seleziona gruppo Famiglia A", exact: true }).evaluate(input => input.indeterminate), true);
        await dialog.getByRole("checkbox", { name: "Seleziona gruppo Amici D", exact: true }).check();
        await count(dialog, 3);
        assert.equal(await dialog.getByRole("checkbox", { name: "Seleziona gruppo Vuoto", exact: true }).isDisabled(), true);
        await dialog.getByRole("navigation", { name: "Pagine della selezione" }).getByRole("button", { name: "Successiva" }).click();
        await count(dialog, 3);
        await dialog.getByRole("navigation", { name: "Pagine della selezione" }).getByRole("button", { name: "Precedente" }).click();
        assert.equal(await dialog.getByRole("checkbox", { name: "Seleziona gruppo Amici D", exact: true }).isChecked(), true);
        await dialog.getByRole("button", { name: "Persone", exact: true }).click();
        await dialog.getByRole("searchbox", { name: "Cerca invitati", exact: true }).fill("Ospite 24");
        await selection(dialog, 24).check(); await count(dialog, 4);
        await dialog.getByRole("searchbox").fill("");
        assert.equal(await selection(dialog, 0).isChecked(), true);
        await dialog.getByRole("navigation", { name: "Pagine della selezione" }).getByRole("button", { name: "Successiva" }).click();
        assert.equal(await selection(dialog, 24).isChecked(), true);
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        assert.equal(await dialog.getByRole("radio", { name: /Un invito per ciascuna persona/ }).isChecked(), true);
        assert.match(await dialog.innerText(), /Verranno creati 4 inviti individuali/);
        await dialog.getByRole("radio", { name: /Un unico invito per tutti/ }).check();
        await dialog.getByRole("textbox", { name: /Titolo dell’invito/ }).fill("Le nostre famiglie");
        await dialog.getByRole("button", { name: `Escludi ${guestName(3)}`, exact: true }).click();
        await count(dialog, 3);
        await dialog.getByRole("button", { name: "Torna alla selezione" }).click();
        assert.equal(await selection(dialog, 24).isChecked(), true);
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        assert.equal(await dialog.getByRole("textbox", { name: /Titolo dell’invito/ }).inputValue(), "Le nostre famiglie");
        await layout(page, dialog);
        await dialog.getByRole("button", { name: "Crea invito", exact: true }).click();
        await finishCreation(page);
        await page.getByRole("heading", { name: "Le nostre famiglie", exact: true }).waitFor();
        assert.match(await page.locator(".admin-invitation-card").innerText(), /3 destinatari.*Collettivo/s);
        assert.match(await page.getByLabel("Riepilogo inviti").innerText(), /3\s+invitati associati/);
        await page.getByRole("button", { name: "Destinatari di Le nostre famiglie", exact: true }).click();
        const recipients = page.getByRole("dialog", { name: "Le nostre famiglie", exact: true });
        assert.equal(await recipients.locator("li").count(), 3);
        await recipients.getByRole("searchbox").fill("Ospite 24");
        assert.equal(await recipients.locator("li").count(), 1);
        await recipients.getByRole("button", { name: "Chiudi", exact: true }).focus();
        await page.keyboard.press("Escape");
        await recipients.waitFor({ state: "detached" });
        assert.equal(await page.getByRole("button", { name: "Destinatari di Le nostre famiglie", exact: true }).evaluate(button => button === document.activeElement), true);
        await page.evaluate(() => window.location.hash = "/invitati");
        await page.getByRole("searchbox", { name: "Cerca per nome o cognome" }).fill("Ospite 24");
        await requestDeletion(page, 24);
        assert.match(await page.getByRole("alert").innerText(), /Cancellazione sospesa/);
        await page.keyboard.press("Escape");
        await page.evaluate(() => window.location.hash = "/inviti");
        await page.getByRole("heading", { name: "Le nostre famiglie", exact: true }).waitFor();
      }));

      await t.test(`esclusione delle associazioni esistenti a ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await dialog.getByRole("button", { name: "Gruppi", exact: true }).click();
        await dialog.getByRole("searchbox").fill("famiglia");
        await dialog.getByRole("checkbox", { name: "Seleziona gruppo Famiglia A", exact: true }).check();
        await count(dialog, 3);
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        await dialog.getByRole("radio", { name: /Un unico invito per tutti/ }).check();
        assert.match(await dialog.innerText(), /Già in: Primo invito/);
        assert.match(await dialog.innerText(), /associazione ancora da risolvere/);
        assert.equal(await dialog.getByRole("button", { name: "Crea invito", exact: true }).isDisabled(), true);
        assert.equal(await page.locator(".admin-invitation-card").count(), 1);
        await dialog.getByRole("button", { name: `Trasferisci ${guestName(1)}`, exact: true }).click();
        await dialog.getByRole("button", { name: `Escludi ${guestName(1)}`, exact: true }).click();
        await dialog.getByRole("button", { name: "Torna alla selezione" }).click();
        await dialog.getByRole("button", { name: "Persone", exact: true }).click();
        await selection(dialog, 1).check();
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        assert.equal(await dialog.getByRole("button", { name: `Trasferisci ${guestName(1)}`, exact: true }).getAttribute("aria-pressed"), "true");
        assert.equal(await dialog.getByRole("checkbox", { name: /Confermo il trasferimento/ }).isChecked(), false);
        assert.ok(await dialog.getByRole("button", { name: "Crea invito", exact: true }).isDisabled());
        await dialog.getByRole("button", { name: `Escludi ${guestName(1)}`, exact: true }).click();
        await count(dialog, 2);
        assert.equal(await dialog.getByRole("button", { name: "Crea invito", exact: true }).isEnabled(), true);
        await dialog.getByRole("button", { name: "Crea invito", exact: true }).click();
        await finishCreation(page);
        assert.equal(await page.locator(".admin-invitation-card").count(), 2);
        await page.getByRole("button", { name: "Destinatari di Primo invito", exact: true }).click();
        assert.equal(await page.getByRole("dialog").locator("li").count(), 1);
        assert.match(await page.getByRole("dialog").innerText(), /Ospite 01/);
      }, [{ id: "existing", title: "Primo invito", recipientIds: ["p1"] }]));

      await t.test(`creazione e annullamento dal menu Gruppi a ${width}px`, async () => withPage(width, async page => {
        const menu = page.locator('[data-group-id="a"] > header').getByRole("button", { name: "Azioni per Famiglia A", exact: true });
        if (width < 500) await menu.tap(); else await menu.click();
        await page.getByRole("button", { name: "Crea inviti", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await count(dialog, 3); await layout(page, dialog);
        await page.keyboard.press("Escape");
        assert.equal(await page.getByRole("heading", { name: "Gruppi", level: 1, exact: true }).isVisible(), true);
        await menu.click(); await page.getByRole("button", { name: "Crea inviti", exact: true }).click();
        await selection(dialog, 0).uncheck(); await count(dialog, 2);
        await dialog.getByRole("button", { name: "Persone", exact: true }).click();
        await selection(dialog, 4).check(); await count(dialog, 3);
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        assert.equal(await dialog.getByRole("radio", { name: /Un invito per ciascuna persona/ }).isChecked(), true);
        assert.match(await dialog.innerText(), /Verranno creati 3 inviti individuali/);
        await dialog.getByRole("button", { name: "Crea 3 inviti", exact: true }).click();
        await finishCreation(page);
        await page.getByRole("heading", { name: guestName(1), exact: true }).waitFor();
        assert.equal(await page.locator(".admin-invitation-card").count(), 3);
        for (const card of await page.locator(".admin-invitation-card").all()) assert.match(await card.innerText(), /1 destinatario.*Individuale/s);
        await page.evaluate(() => window.location.hash = "/gruppi");
        assert.match(await page.locator('[data-group-id="a"] > header').innerText(), /3 invitati/);
        await page.evaluate(() => window.location.hash = "/inviti");
        await page.getByRole("heading", { name: guestName(1), exact: true }).waitFor();
        await page.reload();
        await page.getByText("Ogni invito comincia dalle persone", { exact: true }).waitFor();
      }, [], "/gruppi"));

      await t.test(`trasferimenti singoli e multipli confermati con generazione individuale e collettiva a ${width}px`, async () => {
        for (const mode of ["individuals", "collective"]) await withPage(width, async page => {
          await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
          const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
          for (const id of [0, 1, 2, 3]) await selection(dialog, id).check();
          await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
          assert.match(await dialog.innerText(), /Già in: Famiglia precedente/);
          assert.match(await dialog.innerText(), /Già in: Invito precedente singolo/);
          await dialog.getByRole("button", { name: /Verifica inviti già attivi/ }).click();
          assert.ok(await dialog.locator(".admin-invitation-warning").evaluate(node => node === document.activeElement));
          assert.ok(await dialog.getByRole("button", { name: "Crea 4 inviti", exact: true }).isDisabled());
          await dialog.getByRole("button", { name: `Trasferisci ${guestName(0)}`, exact: true }).click();
          assert.equal(await dialog.getByRole("checkbox", { name: /Confermo il trasferimento/ }).isChecked(), false);
          assert.equal(await dialog.getByRole("button", { name: "Crea 4 inviti", exact: true }).isDisabled(), true);
          await dialog.getByRole("button", { name: "Trasferisci tutti gli associati", exact: true }).click();
          assert.match(await dialog.innerText(), /2 inviti precedenti rimarranno senza destinatari e diventeranno inattivi/);
          assert.equal(await dialog.getByRole("button", { name: "Crea 4 inviti", exact: true }).isDisabled(), true);
          assert.equal(await page.locator(".admin-invitation-card").count(), 2);
          await dialog.getByRole("checkbox", { name: /Confermo il trasferimento/ }).check();
          assert.equal(await dialog.getByRole("button", { name: "Crea 4 inviti", exact: true }).isEnabled(), true);
          await dialog.getByRole("button", { name: "Torna alla selezione" }).click();
          await selection(dialog, 3).uncheck();
          await selection(dialog, 3).check();
          await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
          assert.equal(await dialog.getByRole("checkbox", { name: /Confermo il trasferimento/ }).isChecked(), false);
          if (mode === "collective") {
            await dialog.getByRole("radio", { name: /Un unico invito per tutti/ }).check();
            await dialog.getByRole("textbox", { name: /Titolo dell’invito/ }).fill("Nuova famiglia");
            assert.match(await dialog.innerText(), /Verrà creato 1 invito collettivo/);
          }
          await dialog.getByRole("checkbox", { name: /Confermo il trasferimento/ }).check();
          await layout(page, dialog);
          await dialog.getByRole("button", { name: mode === "individuals" ? "Crea 4 inviti" : "Crea invito", exact: true }).click();
          await finishCreation(page);
          assert.equal(await page.locator(".admin-invitation-card").count(), mode === "individuals" ? 6 : 3);
          const previous = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Famiglia precedente", exact: true }) });
          assert.match(await previous.innerText(), /0 destinatari.*Inattivo/s);
          assert.match(await page.getByLabel("Riepilogo inviti").innerText(), /4\s+invitati associati/);
          await page.getByRole("button", { name: "Destinatari di Famiglia precedente", exact: true }).click();
          assert.match(await page.getByRole("dialog").innerText(), /Tutti i destinatari sono stati trasferiti/);
          await page.getByRole("button", { name: "Chiudi", exact: true }).click();
          await page.evaluate(() => window.location.hash = "/invitati");
          await page.getByRole("searchbox", { name: "Cerca per nome o cognome" }).fill("Ospite 01");
          assert.match(await page.locator('[data-guest-id="p1"]').innerText(), /Presente/);
          await requestDeletion(page, 1);
          assert.match(await page.getByRole("alert").innerText(), /Cancellazione sospesa/);
        }, [{ id: "family", title: "Famiglia precedente", recipientIds: ["p0", "p1", "p2"] }, { id: "solo", title: "Invito precedente singolo", recipientIds: ["p3"] }]);
      });

      await t.test(`risoluzione collettiva tramite esclusione e annullamento senza modifiche a ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        for (const id of [0, 1, 2]) await selection(dialog, id).check();
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        await dialog.getByRole("button", { name: "Escludi tutti gli associati", exact: true }).click();
        await count(dialog, 1);
        assert.equal(await dialog.getByRole("button", { name: "Crea invito", exact: true }).isEnabled(), true);
        await dialog.getByRole("button", { name: "Torna alla selezione" }).click();
        assert.equal(await selection(dialog, 0).isChecked(), false);
        assert.equal(await selection(dialog, 1).isChecked(), false);
        assert.equal(await selection(dialog, 2).isChecked(), true);
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        assert.equal(await page.locator(".admin-invitation-card").count(), 1);
        assert.match(await page.locator(".admin-invitation-card").innerText(), /2 destinatari/);
      }, [{ id: "family", title: "Invito esistente", recipientIds: ["p0", "p1"] }]));
    }

    for (const width of [1280, 390]) {
      await t.test(`collegamenti subito disponibili da Gruppi e WhatsApp personalizzabile a ${width}px`, async () => withPage(width, async (page, context) => {
        await mockClipboard(page);
        await context.route("https://wa.me/**", route => route.fulfill({ contentType: "text/html", body: "<p>Anteprima WhatsApp di prova</p>" }));
        const menu = page.locator('[data-group-id="a"] > header').getByRole("button", { name: "Azioni per Famiglia A", exact: true });
        if (width < 500) await menu.tap(); else await menu.click();
        await page.getByRole("button", { name: "Crea inviti", exact: true }).click();
        const form = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await form.getByRole("button", { name: "Rivedi selezione" }).click();
        await form.getByRole("button", { name: "Crea 3 inviti", exact: true }).click();
        const completed = page.getByRole("dialog", { name: "Inviti creati", exact: true });
        await completed.waitFor();
        assert.equal(new URL(page.url()).hash, "#/gruppi");
        await layout(page, completed);
        assert.equal(await completed.locator(".admin-created-link").count(), 3);
        const references = new Set();
        for (const id of [0, 1, 2]) {
          const item = completed.locator(".admin-created-link").filter({ has: page.getByRole("heading", { name: guestName(id), exact: true }) });
          assert.match(await item.innerText(), new RegExp(guestName(id)));
          await item.getByRole("button", { name: `Copia collegamento di ${guestName(id)}`, exact: true }).click();
          assert.ok((await completed.getByRole("status").innerText()).includes(guestName(id)));
          const url = new URL(await copiedLink(page));
          assert.equal(url.pathname, "/"); assert.match(url.searchParams.get("invito"), /^demo-\d+$/);
          references.add(url.href);
        }
        assert.equal(references.size, 3);
        assert.match(await completed.getByRole("status").innerText(), /Collegamento copiato/);
        await completed.locator("summary").filter({ hasText: "Messaggio WhatsApp" }).click();
        await completed.getByRole("textbox", { name: "Testo personalizzato" }).fill("Vi aspettiamo! ♥ & a presto");
        const whatsapp = completed.getByRole("link", { name: `Condividi ${guestName(0)} tramite WhatsApp`, exact: true });
        const href = new URL(await whatsapp.getAttribute("href"));
        const message = href.searchParams.get("text");
        assert.match(message, /Vi aspettiamo! ♥ & a presto/);
        assert.match(message, /Veronica e Maurizio/);
        assert.match(message, /\?invito=demo-1/);
        assert.deepEqual([...href.searchParams.keys()], ["text"]);
        const popupPromise = page.waitForEvent("popup");
        await whatsapp.click();
        const popup = await popupPromise;
        await popup.waitForURL(/wa\.me/u);
        assert.equal(new URL(popup.url()).searchParams.get("text"), message);
        await popup.close();
        assert.equal(await completed.locator(".admin-created-link").count(), 3);
        assert.doesNotMatch(await completed.innerText(), /inviato|ricevuto/iu);
        await completed.getByRole("button", { name: "Fine", exact: true }).click();
        assert.equal(new URL(page.url()).hash, "#/gruppi");
        await page.evaluate(() => window.location.hash = "/inviti");
        await page.getByRole("heading", { name: "Inviti", level: 1, exact: true }).waitFor();
        assert.equal(await page.locator(".admin-invitation-card").count(), 3);
      }, [], "/gruppi"));

      await t.test(`rigenerazione e revoca confermate, storico e nuova associazione a ${width}px`, async () => withPage(width, async page => {
        await mockClipboard(page);
        const card = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Famiglia", exact: true }) });
        await card.getByRole("button", { name: "Copia collegamento di Famiglia", exact: true }).click();
        const before = await copiedLink(page);
        async function operation(label) {
          await card.getByRole("button", { name: "Azioni per Famiglia", exact: true }).click();
          await page.getByRole("button", { name: label, exact: true }).click();
          return page.getByRole("dialog", { name: label, exact: true });
        }
        let dialog = await operation("Rigenera collegamento");
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        await card.getByRole("button", { name: "Copia collegamento di Famiglia", exact: true }).click();
        assert.equal(await copiedLink(page), before);
        dialog = await operation("Rigenera collegamento");
        assert.match(await dialog.innerText(), /Operazione simulata in memoria/);
        await dialog.getByRole("button", { name: "Rigenera collegamento", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
        await card.getByRole("button", { name: "Copia collegamento di Famiglia", exact: true }).click();
        const after = await copiedLink(page);
        assert.notEqual(after, before);
        assert.match(await card.innerText(), /2 destinatari/);
        assert.match(new URL(await card.getByRole("link", { name: "Condividi Famiglia tramite WhatsApp", exact: true }).getAttribute("href")).searchParams.get("text"), new RegExp(after.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
        dialog = await operation("Revoca invito");
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        assert.equal(await card.getByRole("link").count(), 1);
        dialog = await operation("Revoca invito");
        await dialog.getByRole("button", { name: "Revoca invito", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
        assert.match(await card.innerText(), /2 destinatari.*Inattivo/s);
        assert.equal(await card.getByRole("link").count(), 0);
        assert.equal(await card.getByRole("button", { name: /Copia collegamento|Azioni per/ }).count(), 0);
        await card.getByRole("button", { name: "Destinatari di Famiglia", exact: true }).click();
        const historical = page.getByRole("dialog", { name: "Famiglia", exact: true });
        assert.equal(await historical.locator("li").count(), 2);
        await historical.getByRole("button", { name: "Chiudi", exact: true }).click();
        await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
        const form = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await selection(form, 0).check(); await selection(form, 1).check();
        await form.getByRole("button", { name: "Rivedi selezione" }).click();
        assert.equal(await form.getByRole("button", { name: "Crea 2 inviti", exact: true }).isEnabled(), true);
        await form.getByRole("button", { name: "Crea 2 inviti", exact: true }).click();
        const completed = page.getByRole("dialog", { name: "Inviti creati", exact: true });
        await completed.waitFor();
        await completed.getByRole("button", { name: `Copia collegamento di ${guestName(0)}`, exact: true }).click();
        assert.notEqual(await copiedLink(page), after);
        await completed.getByRole("button", { name: "Fine", exact: true }).click();
        await page.evaluate(() => window.location.hash = "/invitati");
        await page.getByRole("searchbox", { name: "Cerca per nome o cognome" }).fill("Ospite 01");
        assert.match(await page.locator('[data-guest-id="p1"]').innerText(), /Presente/);
      }, [{ id: "family", title: "Famiglia", recipientIds: ["p0", "p1"] }, { id: "other", title: "Altro", recipientIds: ["p2"] }]));

      await t.test(`copia negata con selezione manuale del collegamento a ${width}px`, async () => withPage(width, async page => {
        await mockClipboard(page, true);
        await page.getByRole("button", { name: "Copia collegamento di Invito di prova", exact: true }).click();
        const field = page.getByRole("textbox", { name: "Collegamento dimostrativo di Invito di prova", exact: true });
        await field.waitFor();
        assert.match(await field.inputValue(), /\?invito=demo-1/);
        assert.equal(await field.evaluate(input => input.readOnly && input.selectionStart === 0 && input.selectionEnd === input.value.length), true);
        assert.match(await page.getByRole("alert").innerText(), /Copia automatica non disponibile/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      }, [{ id: "one", title: "Invito di prova", recipientIds: ["p0"] }]));
    }

    await t.test("lotto di 25 inviti condivisibili per destinatario senza lasciare Gruppi", async () => withPage(390, async page => {
      await mockClipboard(page);
      await page.locator('[data-group-id="a"] > header').getByRole("button", { name: "Azioni per Famiglia A", exact: true }).click();
      await page.getByRole("button", { name: "Crea inviti", exact: true }).click();
      const form = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
      await count(form, 25);
      await form.getByRole("button", { name: "Rivedi selezione" }).click();
      await form.getByRole("button", { name: "Crea 25 inviti", exact: true }).click();
      const completed = page.getByRole("dialog", { name: "Inviti creati", exact: true });
      await completed.waitFor();
      assert.equal(await completed.locator(".admin-created-link").count(), 20);
      await completed.getByRole("navigation", { name: "Pagine dei collegamenti appena creati" }).getByRole("button", { name: "Successiva" }).click();
      assert.equal(await completed.locator(".admin-created-link").count(), 5);
      await completed.getByRole("button", { name: `Copia collegamento di ${guestName(24)}`, exact: true }).click();
      assert.equal(new URL(await copiedLink(page)).searchParams.get("invito"), "demo-25");
      assert.equal(new URL(page.url()).hash, "#/gruppi");
      await layout(page, completed);
    }, [], "/gruppi", guests.map((guest, position) => ({ ...guest, groupId: position < 25 ? "a" : null }))));

    await t.test("solo la copia più recente può mostrare un esito o attivare la copia manuale", async () => withPage(1280, async page => {
      await page.evaluate(() => {
        window.__copies = [];
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
          writeText: () => new Promise((resolve, reject) => window.__copies.push({ resolve, reject })),
        } });
      });
      const first = page.getByRole("button", { name: "Copia collegamento di Primo", exact: true });
      const second = page.getByRole("button", { name: "Copia collegamento di Secondo", exact: true });
      const feedback = page.locator(".admin-invitation-feedback");
      await first.click();
      await second.click();
      await page.evaluate(() => window.__copies[1].resolve());
      await feedback.waitFor();
      assert.match(await feedback.innerText(), /Secondo.*Collegamento copiato/);
      await page.evaluate(() => window.__copies[0].reject());
      await page.evaluate(() => new Promise(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))));
      assert.match(await feedback.innerText(), /Secondo.*Collegamento copiato/);
      assert.equal(await page.locator(".admin-invitation-copy-fallback").count(), 0);

      await first.click();
      assert.equal(await feedback.isVisible(), false);
      await first.click();
      await page.evaluate(() => window.__copies[3].reject());
      const field = page.getByRole("textbox", { name: "Collegamento dimostrativo di Primo" });
      await field.waitFor();
      await page.evaluate(() => window.__copies[2].resolve());
      await page.evaluate(() => new Promise(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))));
      assert.match(await feedback.innerText(), /Primo.*Copia automatica non disponibile/);
      assert.equal(await field.isVisible(), true);
    }, [{ id: "one", title: "Primo", recipientIds: ["p0"] }, { id: "two", title: "Secondo", recipientIds: ["p1"] }]));

    await t.test("ogni copia ha cinque secondi e il messaggio scaduto non riappare nel nuovo dialogo", async () => withPage(390, async page => {
      await mockClipboard(page);
      await page.clock.install();
      const copy = page.getByRole("button", { name: "Copia collegamento di Primo", exact: true });
      const feedback = page.locator(".admin-invitation-feedback");
      await copy.click();
      await feedback.waitFor();
      await page.clock.fastForward(3000);
      await copy.click();
      await feedback.waitFor();
      await page.clock.fastForward(2500);
      assert.match(await feedback.innerText(), /Primo.*Collegamento copiato/);
      await page.clock.fastForward(3000);
      await feedback.waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
      const form = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
      await selection(form, 1).check();
      await form.getByRole("button", { name: "Rivedi selezione" }).click();
      await form.getByRole("textbox", { name: /Titolo dell’invito/ }).fill("Secondo");
      await form.getByRole("button", { name: "Crea invito", exact: true }).click();
      const completed = page.getByRole("dialog", { name: "Invito creato", exact: true });
      await completed.waitFor();
      assert.equal(await feedback.isVisible(), false);
      await completed.getByRole("button", { name: "Copia collegamento di Secondo" }).click();
      assert.match(await completed.getByRole("status").innerText(), /Secondo.*Collegamento copiato/);
      await completed.getByRole("button", { name: "Fine", exact: true }).click();
      await completed.waitFor({ state: "detached" });
      assert.equal(await feedback.isVisible(), false);
    }, [{ id: "one", title: "Primo", recipientIds: ["p0"] }]));

    await t.test("una copia in attesa non conferma un riferimento sostituito nel frattempo", async () => withPage(1280, async page => {
      await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => new Promise(resolve => { window.__finishCopy = resolve; }) } }));
      await page.getByRole("button", { name: "Copia collegamento di Invito di prova", exact: true }).click();
      await page.getByRole("button", { name: "Azioni per Invito di prova", exact: true }).click();
      await page.getByRole("button", { name: "Rigenera collegamento", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Rigenera collegamento", exact: true });
      await dialog.getByRole("button", { name: "Rigenera collegamento", exact: true }).click();
      await dialog.waitFor({ state: "detached" });
      await page.evaluate(() => window.__finishCopy());
      await page.getByRole("alert").waitFor();
      assert.match(await page.getByRole("alert").innerText(), /riferimento è cambiato/);
    }, [{ id: "one", title: "Invito di prova", recipientIds: ["p0"] }]));

    await t.test("omonimi distinguibili dal gruppo anche dopo esclusione e generazione", async () => withPage(390, async page => {
      await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
      const dialog = page.getByRole("dialog");
      const first = "Ada D’Angelo · Famiglia A · omonimo 1";
      const second = "Ada D’Angelo · Nucleo B · omonimo 2";
      await dialog.getByRole("searchbox").fill("D'Angelo");
      await dialog.getByRole("checkbox", { name: `Seleziona ${first}` }).check();
      await dialog.getByRole("checkbox", { name: `Seleziona ${second}` }).check();
      await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
      await dialog.getByRole("button", { name: `Escludi ${first}` }).click();
      assert.ok(await dialog.getByRole("button", { name: `Escludi ${second}` }).isVisible());
      await dialog.getByRole("button", { name: "Crea invito", exact: true }).click();
      await dialog.getByText(second, { exact: true }).waitFor();
      await finishCreation(page);
      await page.getByRole("searchbox").fill("D'Angelo");
      await page.getByRole("button", { name: /^Destinatari di/ }).click();
      await dialog.getByText(second, { exact: true }).waitFor();
      assert.equal(await dialog.getByText(first, { exact: true }).count(), 0);
    }, [], "/inviti", guests.slice(0, 2).map(guest => ({ ...guest, firstName: "Ada", lastName: "D’Angelo" }))));

    await t.test("inviti omonimi distinguibili e trasferimento della sola persona confermata", async () => withPage(390, async page => {
      await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
      await selection(dialog, 0).check(); await selection(dialog, 1).check();
      await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
      assert.match(await dialog.innerText(), /Già in: Omonimo · invito 1/);
      assert.match(await dialog.innerText(), /Già in: Omonimo · invito 2/);
      await dialog.getByRole("button", { name: `Trasferisci ${guestName(0)}`, exact: true }).click();
      await dialog.getByRole("button", { name: `Escludi ${guestName(1)}`, exact: true }).click();
      await dialog.getByRole("checkbox", { name: /Confermo il trasferimento/ }).check();
      await dialog.getByRole("button", { name: "Crea invito", exact: true }).click();
      await finishCreation(page);
      const first = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Omonimo · invito 1", exact: true }) });
      const second = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Omonimo · invito 2", exact: true }) });
      assert.match(await first.innerText(), /0 destinatari.*Inattivo/s);
      assert.match(await second.innerText(), /1 destinatario.*Individuale/s);
    }, [{ id: "old-a", title: "Omonimo", recipientIds: ["p0"] }, { id: "old-b", title: "Omonimo", recipientIds: ["p1"] }]));

    await t.test("paginazione elenco, ricerca per destinatario e invito individuale senza titolo obbligatorio", async () => withPage(390, async page => {
      assert.equal(await page.locator(".admin-invitation-card").count(), 20);
      await page.getByRole("navigation", { name: "Pagine degli inviti" }).getByRole("button", { name: "Successiva" }).click();
      assert.equal(await page.locator(".admin-invitation-card").count(), 4);
      await page.waitForFunction(() => document.activeElement === document.querySelector(".admin-list-summary"));
      assert.ok((await page.locator(".admin-list-summary").boundingBox()).y >= 0);
      await page.getByRole("searchbox", { name: "Cerca inviti o destinatari" }).fill("Ospite 10");
      assert.equal(await page.locator(".admin-invitation-card").count(), 1);
      await page.getByRole("searchbox").fill("nessun risultato");
      assert.ok(await page.getByText("Nessun invito trovato", { exact: true }).isVisible());
      await page.getByRole("searchbox").fill("");
      await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
      await selection(dialog, 0).check();
      await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
      assert.match(await dialog.locator("footer").innerText(), /1 destinatario · Individuale/);
      await dialog.getByRole("button", { name: "Crea invito", exact: true }).click();
      await finishCreation(page);
      await page.getByRole("searchbox").fill("Invito 25");
      assert.match(await page.locator(".admin-invitation-card").innerText(), /Individuale/);
      await page.getByRole("button", { name: "Nuovo invito", exact: true }).click();
      await page.evaluate(() => window.location.hash = "/gruppi");
      await page.getByRole("heading", { name: "Gruppi", level: 1 }).waitFor();
      assert.equal(await page.getByRole("dialog").count(), 0);
      assert.equal(await page.evaluate(() => window.scrollY), 0);
    }, Array.from({ length: 24 }, (_, i) => ({ id: `invitation${i}`, title: `Esempio ${i}`, recipientIds: [`p${i + 10}`] }))));
  } finally {
    await browser?.close();
    await server.close();
  }
});
