/* global document */
import assert from "node:assert/strict";
import { applyGuestFilters } from "./guest-controls.mjs";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const guests = [
  { id: "a", firstName: "Zoe", lastName: "Prova Alfa", status: "pending", groupId: null },
  { id: "b", firstName: "Ada", lastName: "Prova Beta", status: "attending", groupId: "g", response: { age: null, dietary: "Senza latte", source: "invitation", recordedAt: "2026-12-20T10:00:00Z" } },
  { id: "c", firstName: "Ada", lastName: "Prova Alfa", status: "declined", groupId: null },
  { id: "d", firstName: "Lia", lastName: "Prova Beta", status: "attending", groupId: null },
  { id: "e", firstName: "Ada", lastName: "Prova Beta", status: "pending", groupId: null },
  ...Array.from({ length: 20 }, (_, i) => ({ id: `f${i}`, firstName: "Marco", lastName: "Zeta", status: "pending", groupId: null })),
  { id: "outside", firstName: "Zzara", lastName: "Zeta", status: "pending", groupId: null },
];
const expected = {
  "lastName:asc": ["c", "a", "b", "e", "d"], "lastName:desc": ["b", "e", "d", "c", "a"],
  "firstName:asc": ["c", "b", "e", "d", "a"], "firstName:desc": ["a", "d", "c", "b", "e"],
  "status:asc": ["b", "d", "c", "a", "e"], "status:desc": ["a", "e", "c", "b", "d"],
  "dietary:asc": ["b", "c", "a", "e", "d"], "dietary:desc": ["c", "a", "e", "d", "b"],
};

test("Invitati: shared desktop/mobile sorting", { timeout: 90000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen(); let browser;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    async function withPage(width, run) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, ...(width < 500 ? { isMobile: true, hasTouch: true } : {}) });
      try {
        const page = await context.newPage(); page.setDefaultTimeout(8000);
        const errors = []; page.on("pageerror", error => errors.push(String(error)));
        await page.route("**/src/composition/admin.ts*", route => route.fulfill({ contentType: "text/javascript", body: `
import {weddingConfig} from '/src/config/wedding.config.ts';
export const adminIdentity={couple:weddingConfig.couple,date:weddingConfig.date};
export const organizationDependencies={createInitialGuests:()=>${JSON.stringify(guests)},createInitialGroups:()=>[{id:'g',name:'Famiglia demo',parentGroupId:null}],createInitialInvitations:()=>[],createGuestId:()=>crypto.randomUUID(),createGroupId:()=>crypto.randomUUID(),createInvitationId:()=>crypto.randomUUID(),createResponseTimestamp:()=>new Date().toISOString()};` }));
        await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/admin/#/invitati`);
        await page.getByRole("heading", { name: "Invitati", exact: true }).waitFor();
        await run(page); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    const ids = page => page.locator("tbody [data-guest-id]").evaluateAll(rows => rows.map(row => row.getAttribute("data-guest-id")));
    const header = (page, name) => page.getByRole("columnheader", { name, exact: true });
    const button = (page, name) => header(page, name).getByRole("button", { name, exact: true });
    async function fits(page) { assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)); }

    async function chooseOrder(page, value) {
      await page.getByRole("button", { name: "Ordina", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Ordina" });
      await dialog.locator(`input[value="${value}"]`).check();
      await dialog.getByRole("button", { name: "Applica ordine" }).click();
    }

    await t.test("desktop unified guest column, surname toggle, keyboard and other grouping", async () => withPage(1280, async page => {
      assert.equal(await page.getByRole("button", { name: "Ordina", exact: true }).isVisible(), false);
      assert.equal(await header(page, "Invitato").getAttribute("aria-sort"), "ascending");
      assert.equal(await page.getByRole("columnheader").count(), 4);
      assert.equal(await page.getByRole("columnheader", { name: /^(Nome|Cognome)$/ }).count(), 0);
      assert.deepEqual((await ids(page)).slice(0, 5), expected["lastName:asc"]);
      assert.ok(await page.locator('[data-guest-id="b"] .admin-guest-group-label').isVisible());
      assert.match(await page.locator('[data-guest-id="b"] .admin-guest-contact-identity').innerText(), /^Ada Prova Beta/);
      await page.locator("#guest-search").fill("Prova");
      await button(page, "Invitato").click(); assert.deepEqual(await ids(page), expected["lastName:desc"]);
      assert.equal(await page.locator("thead th[aria-sort]").count(), 1);
      assert.equal(await header(page, "Invitato").getAttribute("aria-sort"), "descending");
      await button(page, "Invitato").focus(); await page.keyboard.press("Space");
      assert.deepEqual(await ids(page), expected["lastName:asc"]);
      await page.keyboard.press("Enter"); assert.deepEqual(await ids(page), expected["lastName:desc"]);
      for (const [name, key] of [["Partecipazione", "status"], ["Esigenze alimentari", "dietary"]]) {
        await button(page, name).click(); assert.deepEqual(await ids(page), expected[`${key}:asc`]);
        await button(page, name).click(); assert.deepEqual(await ids(page), expected[`${key}:desc`]);
        assert.equal(await header(page, name).getAttribute("aria-sort"), "descending");
      }
      assert.equal(await page.locator(".admin-guest-sort-heading svg").count(), 3);
      await fits(page);
      await page.setViewportSize({ width: 960, height: 900 }); await fits(page);
    }));

    await t.test("mobile single control, every order, full name and synchronization on resize", async () => withPage(390, async page => {
      const select = page.getByRole("button", { name: "Ordina", exact: true });
      assert.equal(await page.locator("#admin-guest-sort-current").textContent(), "Cognome: A–Z");
      assert.equal(await page.locator(".admin-guest-sort-heading:visible").count(), 0);
      assert.match(await page.locator('[data-guest-id="b"] .admin-guest-contact-identity').innerText(), /^Ada Prova Beta/);
      assert.ok(await page.locator('[data-guest-id="b"] .admin-guest-group-label').isVisible());
      await page.locator("#guest-search").fill("Prova");
      await page.getByRole("button", { name: "Filtri", exact: true }).focus(); await page.keyboard.press("Tab");
      assert.equal(await select.evaluate(node => node === document.activeElement), true);
      for (const [value, order] of Object.entries(expected)) {
        await chooseOrder(page, value); assert.deepEqual(await ids(page), order);
      }
      await chooseOrder(page, "firstName:desc");
      await page.setViewportSize({ width: 1280, height: 900 });
      assert.equal(await select.isVisible(), false);
      assert.equal(await header(page, "Invitato").getAttribute("aria-sort"), "descending");
      assert.deepEqual(await ids(page), expected["firstName:desc"]);
      await button(page, "Invitato").click();
      await page.setViewportSize({ width: 390, height: 900 });
      assert.equal(await page.locator("#admin-guest-sort-current").textContent(), "Cognome: A–Z");
      assert.deepEqual(await ids(page), expected["lastName:asc"]); await fits(page);
    }));

    for (const width of [1280, 390]) await t.test(`sorting precedes pagination and composes with existing filters at ${width}px`, async () => withPage(width, async page => {
      await page.getByRole("button", { name: "Successiva", exact: true }).click();
      await page.getByText("Pagina 2 di 2", { exact: true }).waitFor();
      await page.waitForFunction(() => document.activeElement === document.querySelector(".admin-list-summary"));
      assert.ok((await page.locator(".admin-list-summary").boundingBox()).y >= 0);
      if (width < 500) await chooseOrder(page, "lastName:desc");
      else await button(page, "Invitato").click();
      await page.getByText("Pagina 1 di 2", { exact: true }).waitFor();
      assert.equal((await ids(page)).length, 20);
      assert.ok((await ids(page)).every(id => id.startsWith("f")));
      await page.locator("#guest-search").fill("Prova");
      await applyGuestFilters(page, { status: "attending", dietary: true });
      assert.deepEqual(await ids(page), ["b"]);
      await applyGuestFilters(page, { dietary: false });
      assert.deepEqual(await ids(page), ["b", "d"]);
      assert.equal(await page.locator("#admin-guest-sort-current").textContent(), "Cognome: Z–A"); await fits(page);
    }));
  } finally { await browser?.close(); await server.close(); }
});
