/* global document, window, getComputedStyle */
import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const guests = [
  { id: "a", firstName: "Ada", lastName: "Esempio", groupId: "g", status: "pending" },
  { id: "b", firstName: "Lia", lastName: "Esempio", groupId: "g", status: "attending", response: { age: 0, dietary: "Senza latte. Evitare contaminazioni durante la preparazione del pasto.", source: "invitation", recordedAt: "2026-12-20T10:00:00Z" } },
  { id: "c", firstName: "Neri", lastName: "Esempio", groupId: null, status: "declined" },
  { id: "d", firstName: "Zoe", lastName: "Esempio", groupId: null, status: "attending" },
  ...Array.from({ length: 22 }, (_, i) => ({ id: `f${i}`, firstName: "Marco", lastName: "Zeta", groupId: null, status: "pending" })),
];

// Functional/responsive checks only: no screenshots, recordings, traces or reports.
test("Invitati mobile: sheets, contacts, actions and bottom navigation", { timeout: 120000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen(); let browser;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    async function withPage(width, height, run) {
      const context = await browser.newContext({ viewport: { width, height }, ...(width < 900 ? { isMobile: true, hasTouch: true } : {}) });
      try {
        const page = await context.newPage(); page.setDefaultTimeout(8000);
        const errors = []; page.on("pageerror", error => errors.push(String(error)));
        await page.route("**/src/composition/admin.ts*", route => {
          if (route.request().url().includes("mobile-original")) return route.continue();
          return route.fulfill({ contentType: "text/javascript", body: `
import {adminIdentity,organizationDependencies as defaults} from '/src/composition/admin.ts?mobile-original';
export {adminIdentity};
export const organizationDependencies={...defaults,createInitialGuests:()=>${JSON.stringify(guests)},createInitialGroups:()=>[{id:'g',name:'Famiglia demo',parentGroupId:null}],createInitialInvitations:()=>[]};` });
        });
        await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/admin/#/invitati`);
        await page.getByRole("heading", { name: "Invitati", exact: true }).waitFor();
        await run(page); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    const row = (page, id) => page.locator(`[data-guest-id="${id}"]`);
    async function fits(page) { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)); }
    async function sheetFits(page, dialog) {
      const box = await dialog.boundingBox(); const viewport = page.viewportSize();
      assert.ok(box.x >= 0 && box.y > 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1);
      assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    }
    for (const [width, height] of [[320, 740], [390, 844], [844, 390]]) {
      await t.test(`search, compact controls, active filters, cancellation and shared ordering at ${width}px`, async () => withPage(width, height, async page => {
        const search = page.getByRole("searchbox", { name: "Cerca per nome o cognome", exact: true });
        assert.equal(await search.evaluate(node => getComputedStyle(node).fontSize), "16px");
        assert.equal(await page.locator("#guest-status").isVisible(), false);
        assert.equal(await page.locator(".admin-guest-controls").getByRole("button").count(), 2);
        assert.equal(await row(page, "b").locator(".admin-guest-contact-avatar").innerText(), "LE");
        assert.ok(await row(page, "b").getByText("Famiglia demo", { exact: true }).isVisible());
        assert.ok(await row(page, "b").getByText("Presente", { exact: true }).isVisible());
        assert.ok(await row(page, "b").locator(".admin-dietary-mobile-icon").isVisible());
        assert.match(await row(page, "b").locator(".admin-dietary-preview").innerText(), /^Senza latte/);
        assert.equal(await row(page, "b").getByText("Esigenze alimentari", { exact: true }).count(), 0);
        assert.equal(await row(page, "b").getByRole("button", { name: "Modifica Lia Esempio", exact: true }).count(), 0);
        await search.focus(); await page.keyboard.press("Tab");
        assert.equal(await page.getByRole("button", { name: "Filtri", exact: true }).evaluate(node => node === document.activeElement), true);
        await page.keyboard.press("Space");
        let dialog = page.getByRole("dialog", { name: "Filtri", exact: true });
        await dialog.waitFor(); await sheetFits(page, dialog);
        await dialog.getByRole("combobox", { name: /^Partecipazione/ }).selectOption("attending");
        await dialog.getByRole("checkbox", { name: "Con esigenze alimentari", exact: true }).check();
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        assert.equal(await page.locator(".admin-guest-filter-count").count(), 0);
        await page.getByRole("button", { name: "Filtri", exact: true }).tap();
        dialog = page.getByRole("dialog", { name: "Filtri", exact: true });
        assert.equal(await dialog.getByRole("combobox").inputValue(), "all");
        await dialog.getByRole("combobox").selectOption("attending");
        await dialog.getByRole("checkbox", { name: "Con esigenze alimentari", exact: true }).check();
        await dialog.getByRole("button", { name: "Applica filtri", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
        assert.equal(await page.locator(".admin-guest-filter-count").innerText(), "2");
        assert.deepEqual(await page.locator("tbody [data-guest-id]").evaluateAll(nodes => nodes.map(node => node.getAttribute("data-guest-id"))), ["b"]);
        assert.ok(await page.locator(".admin-guest-active-filters").getByText("Presenti", { exact: true }).isVisible());
        await page.getByRole("button", { name: "Ordina", exact: true }).click();
        dialog = page.getByRole("dialog", { name: "Ordina", exact: true });
        assert.equal(await dialog.getByRole("radio").count(), 8);
        await dialog.locator('input[value="firstName:desc"]').check();
        await dialog.getByRole("button", { name: "Applica ordine", exact: true }).click();
        await page.setViewportSize({ width: 1280, height: 900 });
        assert.equal(await page.locator("#guest-status").inputValue(), "attending");
        assert.equal(await page.getByRole("columnheader", { name: "Invitato", exact: true }).getAttribute("aria-sort"), "descending");
        await page.setViewportSize({ width, height });
        await page.getByRole("button", { name: "Ordina", exact: true }).click();
        dialog = page.getByRole("dialog", { name: "Ordina", exact: true });
        assert.equal(await dialog.locator('input[value="firstName:desc"]').isChecked(), true);
        await page.keyboard.press("Escape");
        await page.locator(".admin-guest-active-filters").getByRole("button", { name: "Azzera filtri", exact: true }).click();
        assert.equal(await page.locator(".admin-guest-filter-count").count(), 0);
        assert.equal(await page.locator("tbody [data-guest-id]").count(), 20); await fits(page);
      }));

      await t.test(`context actions, unified edit and confirmed delete at ${width}px`, async () => withPage(width, height, async page => {
        const trigger = row(page, "b").getByRole("button", { name: "Azioni per Lia Esempio", exact: true });
        await trigger.tap();
        let menu = page.getByRole("dialog", { name: "Lia Esempio", exact: true });
        await menu.waitFor(); await sheetFits(page, menu);
        await page.keyboard.press("Escape"); assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
        await trigger.click(); await menu.getByRole("button", { name: "Modifica", exact: true }).click();
        let dialog = page.getByRole("dialog", { name: "Modifica invitato", exact: true });
        await dialog.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("Senza frutta secca");
        await dialog.getByRole("button", { name: "Salva modifiche", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
        assert.equal(await row(page, "b").locator(".admin-dietary-preview").innerText(), "Senza frutta secca");
        await row(page, "c").getByRole("button", { name: "Azioni per Neri Esempio", exact: true }).tap();
        menu = page.getByRole("dialog", { name: "Neri Esempio", exact: true });
        await menu.getByRole("button", { name: "Elimina", exact: true }).click();
        dialog = page.getByRole("dialog", { name: "Elimina invitato", exact: true });
        await dialog.getByRole("button", { name: "Annulla", exact: true }).click();
        assert.equal(await row(page, "c").count(), 1);
        await row(page, "c").getByRole("button", { name: "Azioni per Neri Esempio", exact: true }).click();
        await menu.getByRole("button", { name: "Elimina", exact: true }).click();
        await dialog.getByRole("button", { name: "Elimina invitato", exact: true }).click();
        await dialog.waitFor({ state: "detached" });
        assert.equal(await row(page, "c").count(), 0); await fits(page);
      }));

      await t.test(`last row and pagination clear navigation with additional inset at ${width}px`, async () => withPage(width, height, async page => {
        await page.getByRole("button", { name: "Successiva", exact: true }).click();
        await page.getByText("Pagina 2 di 2", { exact: true }).waitFor();
        // Stress the shared reserve by an additional 34px, analogous to a bottom safe inset.
        await page.addStyleTag({ content: ".admin-app { --admin-bottom-bar-offset: calc(.625rem + 34px); }" });
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const nav = await page.getByRole("navigation", { name: "Navigazione amministrativa mobile", exact: true }).boundingBox();
        const last = page.locator("tbody [data-guest-id]").last();
        const box = await last.boundingBox();
        const next = await page.getByRole("button", { name: "Successiva", exact: true }).boundingBox();
        assert.ok(box.y + box.height < nav.y);
        assert.ok(next.y + next.height < nav.y);
        await last.getByRole("button", { name: /^Azioni per/ }).tap();
        const menu = page.getByRole("dialog", { name: "Marco Zeta", exact: true });
        await menu.waitFor(); await sheetFits(page, menu);
        await page.keyboard.press("Escape"); await fits(page);
      }));
    }

    for (const width of [390, 1280]) {
      await t.test(`Dashboard shortcuts, guest focus and history at ${width}px`, async () => withPage(width, 844, async page => {
        const nav = page.locator("nav:visible").filter({ has: page.locator('a[href="#/"]') });
        await nav.locator('a[href="#/"]').click();
        await page.getByRole("button", { name: "Con esigenze alimentari 1" }).click();
        await row(page, "b").waitFor();
        assert.equal(await page.locator("tbody tr").count(), 1);
        const open = page.getByRole("button", { name: /Apri scheda di Lia Esempio/ });
        await open.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog", { name: "Modifica invitato" });
        await dialog.waitFor();
        await page.keyboard.press("Escape");
        assert.ok(await open.evaluate(node => node === document.activeElement));
        await nav.locator('a[href="#/"]').click();
        await page.getByRole("button", { name: "In attesa 23" }).click();
        await page.getByRole("searchbox").fill("Marco");
        await page.evaluate(() => window.scrollTo(0, 360));
        await nav.locator('a[href="#/inviti"]').click();
        await page.getByRole("heading", { name: "Inviti", exact: true }).waitFor();
        await page.goBack();
        await page.getByText("1–20 di 22 invitati").waitFor();
        assert.equal(await page.evaluate(() => window.scrollY), 360);
        await nav.locator('a[href="#/invitati"]').click();
        assert.equal(await page.evaluate(() => window.scrollY), 0);
        await page.getByRole("button", { name: "Successiva" }).click();
        await page.getByText("21–22 di 22 invitati").waitFor();
        await nav.locator('a[href="#/inviti"]').click();
        await page.getByRole("heading", { name: "Inviti", exact: true }).waitFor();
        await page.goBack();
        await page.getByText("21–22 di 22 invitati").waitFor();
        assert.equal(await page.getByRole("searchbox").inputValue(), "Marco");
        assert.equal(await page.locator("#guest-status").inputValue(), "pending");
        await fits(page);
      }));
    }

    await t.test("desktop retains its controls, table, sorting and direct edit actions", async () => withPage(1280, 900, async page => {
      assert.ok(await page.locator("#guest-status").isVisible());
      assert.equal(await page.locator(".admin-guest-mobile-toolbar").isVisible(), false);
      assert.equal(await row(page, "b").locator(".admin-guest-contact-avatar").isVisible(), false);
      assert.equal(await row(page, "b").locator(".admin-dietary-mobile-icon").isVisible(), false);
      assert.equal(await row(page, "b").getByRole("button", { name: /^Azioni per/ }).count(), 0);
      assert.equal(await page.getByRole("columnheader").count(), 4);
      await page.getByRole("columnheader", { name: "Invitato", exact: true }).getByRole("button").click();
      assert.equal(await page.getByRole("columnheader", { name: "Invitato", exact: true }).getAttribute("aria-sort"), "descending");
      await page.locator("#guest-status").selectOption("attending");
      await page.getByRole("checkbox", { name: "Con esigenze alimentari", exact: true }).check();
      assert.equal(await page.locator("tbody [data-guest-id]").count(), 1);
      await row(page, "b").getByRole("button", { name: "Modifica Lia Esempio", exact: true }).click();
      await page.getByRole("dialog", { name: "Modifica invitato", exact: true }).waitFor();
      await fits(page);
    }));
  } finally { await browser?.close(); await server.close(); }
});
