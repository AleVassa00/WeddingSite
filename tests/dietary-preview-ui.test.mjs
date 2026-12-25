/* global document, getComputedStyle */
import assert from "node:assert/strict";
import { applyGuestFilters } from "./guest-controls.mjs";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer } from "vite";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const longText = "Allergia alle arachidi e alla frutta a guscio. Evitare contaminazioni durante la preparazione.\n" + "Preferenza alimentare dimostrativa con dettagli aggiuntivi. ".repeat(12) + "\nIndicazione finale.";
const guests = [
  { id: "long", firstName: "Ada", lastName: "Esempio", groupId: null, status: "attending", response: { age: null, dietary: longText, source: "administrative", recordedAt: "2026-12-22T12:00:00Z" } },
  { id: "short", firstName: "Lia", lastName: "Esempio", groupId: null, status: "attending", response: { age: null, dietary: "Senza lattosio", source: "administrative", recordedAt: "2026-12-22T12:00:00Z" } },
  { id: "resizable", firstName: "Vera", lastName: "Esempio", groupId: null, status: "attending", response: { age: null, dietary: "Senza glutine e lattosio", source: "administrative", recordedAt: "2026-12-22T12:00:00Z" } },
  { id: "none", firstName: "Neri", lastName: "Esempio", groupId: null, status: "pending" },
];

test("dietary text preview and inline consultation", { timeout: 60000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    for (const width of [1280, 390]) await t.test(`two lines, complete text, collapse and filter at ${width}px`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 900 }, ...(width < 500 ? { isMobile: true, hasTouch: true } : {}) });
      try {
        const page = await context.newPage(); page.setDefaultTimeout(8000);
        const errors = []; page.on("pageerror", error => errors.push(String(error)));
        await page.route("**/src/composition/admin.ts*", route => route.fulfill({ contentType: "text/javascript", body: `
import {weddingConfig} from '/src/config/wedding.config.ts';
export const adminIdentity={couple:weddingConfig.couple,date:weddingConfig.date};
export const organizationDependencies={createInitialGuests:()=>${JSON.stringify(guests)},createInitialGroups:()=>[],createInitialInvitations:()=>[],createGuestId:()=>crypto.randomUUID(),createGroupId:()=>crypto.randomUUID(),createInvitationId:()=>crypto.randomUUID(),createResponseTimestamp:()=>new Date().toISOString()};` }));
        await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/admin/#/invitati`);
        const row = page.locator('[data-guest-id="long"]');
        const details = row.locator(".admin-dietary-details");
        const toggle = details.getByRole("button", { name: "Espandi le esigenze alimentari di Ada Esempio", exact: true });
        const preview = details.locator(".admin-dietary-preview");
        await preview.waitFor();
        assert.equal(await preview.textContent(), longText);
        assert.ok(await preview.evaluate(node => node.clientHeight <= 2 * parseFloat(getComputedStyle(node).lineHeight) + 1));
        assert.ok(await preview.evaluate(node => node.scrollHeight > node.clientHeight), "long content is visually clamped");
        const short = page.locator('[data-guest-id="short"] .admin-dietary-details');
        assert.equal(await short.locator(".admin-dietary-preview").innerText(), "Senza lattosio");
        assert.equal(await short.getByRole("button").count(), 0);
        assert.ok(await short.locator(".admin-dietary-preview").evaluate(node => node.scrollHeight <= node.clientHeight + 1));
        assert.equal(await page.getByText("Leggi tutto", { exact: true }).count(), 0);
        assert.equal(await page.locator('[data-guest-id="none"] .admin-guest-dietary').textContent(), "—");
        if (width < 500) await toggle.tap();
        else { await toggle.focus(); await page.keyboard.press("Enter"); }
        const collapse = details.getByRole("button", { name: "Riduci le esigenze alimentari di Ada Esempio", exact: true });
        assert.equal(await collapse.getAttribute("aria-expanded"), "true");
        assert.equal(await preview.textContent(), longText);
        assert.ok(await preview.evaluate(node => node.scrollHeight <= node.clientHeight + 1));
        assert.equal(await collapse.getAttribute("aria-controls"), await preview.getAttribute("id"));
        assert.equal(await page.locator("dialog[open]").count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
        await collapse.focus(); await page.keyboard.press("Space");
        assert.equal(await toggle.getAttribute("aria-expanded"), "false");
        assert.ok(await preview.isVisible());
        const resizable = page.locator('[data-guest-id="resizable"] .admin-dietary-details');
        assert.equal(await resizable.getByRole("button").count(), 0);
        await resizable.evaluate(node => { node.style.maxWidth = "80px"; });
        await resizable.getByRole("button", { name: /Espandi/ }).waitFor();
        await resizable.getByRole("button").click();
        await resizable.evaluate(node => { node.style.maxWidth = ""; });
        await resizable.getByRole("button").waitFor({ state: "detached" });
        assert.ok(await resizable.locator(".admin-dietary-preview").evaluate(node => node.scrollHeight <= node.clientHeight + 1));
        await applyGuestFilters(page, { dietary: true });
        assert.equal(await page.locator("[data-guest-id]").count(), 3);
        await applyGuestFilters(page, { status: "pending" });
        await page.getByRole("heading", { name: "Nessun invitato trovato", exact: true }).waitFor();
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    });
  } finally { await browser?.close(); await server.close(); }
});
