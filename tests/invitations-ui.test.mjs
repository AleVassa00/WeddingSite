/* global document, window */
import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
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
async function count(dialog, expected) {
  assert.match(await dialog.locator(".admin-invitation-footer > p").innerText(), new RegExp(`^${expected} destinatari?`));
}
async function layout(page, dialog) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "nessun overflow orizzontale");
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1, JSON.stringify(box));
  assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1), "contenuto contenuto nel dialogo");
  const footer = await dialog.locator(".admin-invitation-footer").boundingBox();
  assert.ok(footer.y + footer.height <= viewport.height, "conferma sempre visibile");
}

test("Inviti: flussi mirati della fase 1.5.3", { timeout: 180000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    const address = `http://127.0.0.1:${server.httpServer.address().port}/admin/`;
    async function withPage(width, run, invitations = [], route = "/inviti") {
      const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, ...(width < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}) });
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.route("**/src/composition/admin.ts*", request => request.fulfill({ contentType: "text/javascript", body: `import {weddingConfig} from "/src/config/wedding.config.ts";
export const adminIdentity={couple:weddingConfig.couple,date:weddingConfig.date};
export const organizationDependencies={createInitialGroups:()=>${JSON.stringify(groups)},createInitialGuests:()=>${JSON.stringify(guests)},createInitialInvitations:()=>${JSON.stringify(invitations)},createGuestId:()=>crypto.randomUUID(),createGroupId:()=>crypto.randomUUID(),createInvitationId:()=>crypto.randomUUID()};` }));
      try {
        await page.goto(`${address}#${route}`);
        await page.getByRole("heading", { level: 1, name: route === "/inviti" ? "Inviti" : "Gruppi", exact: true }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        await run(page, context);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const width of [1280, 390]) {
      await t.test(`selezione mista, gerarchia, ricerca, pagine e riepilogo a ${width}px`, async () => withPage(width, async page => {
        assert.ok(await page.getByText("Ogni invito comincia dalle persone", { exact: true }).isVisible());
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
        await dialog.waitFor({ state: "detached" });
        await page.getByRole("heading", { name: "Le nostre famiglie", exact: true }).waitFor();
        assert.match(await page.locator(".admin-invitation-card").innerText(), /3 destinatari.*Collettivo/s);
        assert.match(await page.getByLabel("Riepilogo inviti").innerText(), /3 invitati associati/);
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
        await page.getByRole("button", { name: `Elimina ${guestName(24)}`, exact: true }).click();
        await page.getByRole("button", { name: "Elimina invitato", exact: true }).click();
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
        await dialog.getByRole("button", { name: `Escludi ${guestName(1)}`, exact: true }).click();
        await count(dialog, 2);
        assert.equal(await dialog.getByRole("button", { name: "Crea invito", exact: true }).isEnabled(), true);
        await dialog.getByRole("button", { name: "Crea invito", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
        assert.equal(await page.locator(".admin-invitation-card").count(), 2);
        await page.getByRole("button", { name: "Destinatari di Primo invito", exact: true }).click();
        assert.equal(await page.getByRole("dialog").locator("li").count(), 1);
        assert.match(await page.getByRole("dialog").innerText(), /Ospite 01/);
      }, [{ id: "existing", title: "Primo invito", recipientIds: ["p1"] }]));

      await t.test(`creazione e annullamento dal menu Gruppi a ${width}px`, async () => withPage(width, async page => {
        const menu = page.locator('[data-group-id="a"] > header').getByRole("button", { name: "Azioni per Famiglia A", exact: true });
        if (width < 500) await menu.tap(); else await menu.click();
        await page.getByRole("button", { name: "Crea invito", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Nuovo invito", exact: true });
        await count(dialog, 3); await layout(page, dialog);
        await page.keyboard.press("Escape");
        assert.equal(await page.getByRole("heading", { name: "Gruppi", level: 1, exact: true }).isVisible(), true);
        await menu.click(); await page.getByRole("button", { name: "Crea invito", exact: true }).click();
        await selection(dialog, 0).uncheck(); await count(dialog, 2);
        await dialog.getByRole("button", { name: "Persone", exact: true }).click();
        await selection(dialog, 4).check(); await count(dialog, 3);
        await dialog.getByRole("button", { name: "Rivedi selezione" }).click();
        assert.equal(await dialog.getByRole("radio", { name: /Un invito per ciascuna persona/ }).isChecked(), true);
        assert.match(await dialog.innerText(), /Verranno creati 3 inviti individuali/);
        await dialog.getByRole("button", { name: "Crea 3 inviti", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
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
          await dialog.waitFor({ state: "detached" });
          assert.equal(await page.locator(".admin-invitation-card").count(), mode === "individuals" ? 6 : 3);
          const previous = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Famiglia precedente", exact: true }) });
          assert.match(await previous.innerText(), /0 destinatari.*Inattivo/s);
          assert.match(await page.getByLabel("Riepilogo inviti").innerText(), /4 invitati associati/);
          await page.getByRole("button", { name: "Destinatari di Famiglia precedente", exact: true }).click();
          assert.match(await page.getByRole("dialog").innerText(), /Tutti i destinatari sono stati trasferiti/);
          await page.getByRole("button", { name: "Chiudi", exact: true }).click();
          await page.evaluate(() => window.location.hash = "/invitati");
          await page.getByRole("searchbox", { name: "Cerca per nome o cognome" }).fill("Ospite 01");
          assert.match(await page.locator('[data-guest-id="p1"]').innerText(), /Presente/);
          await page.getByRole("button", { name: `Elimina ${guestName(1)}`, exact: true }).click();
          await page.getByRole("button", { name: "Elimina invitato", exact: true }).click();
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
      await dialog.waitFor({ state: "detached" });
      const first = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Omonimo · invito 1", exact: true }) });
      const second = page.locator(".admin-invitation-card").filter({ has: page.getByRole("heading", { name: "Omonimo · invito 2", exact: true }) });
      assert.match(await first.innerText(), /0 destinatari.*Inattivo/s);
      assert.match(await second.innerText(), /1 destinatario.*Individuale/s);
    }, [{ id: "old-a", title: "Omonimo", recipientIds: ["p0"] }, { id: "old-b", title: "Omonimo", recipientIds: ["p1"] }]));

    await t.test("paginazione elenco, ricerca per destinatario e invito individuale senza titolo obbligatorio", async () => withPage(390, async page => {
      assert.equal(await page.locator(".admin-invitation-card").count(), 20);
      await page.getByRole("navigation", { name: "Pagine degli inviti" }).getByRole("button", { name: "Successiva" }).click();
      assert.equal(await page.locator(".admin-invitation-card").count(), 4);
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
      await dialog.waitFor({ state: "detached" });
      await page.getByRole("searchbox").fill("Invito 25");
      assert.match(await page.locator(".admin-invitation-card").innerText(), /Individuale/);
    }, Array.from({ length: 24 }, (_, i) => ({ id: `invitation${i}`, title: `Esempio ${i}`, recipientIds: [`p${i + 10}`] }))));
  } finally {
    await browser?.close();
    await server.close();
  }
});
