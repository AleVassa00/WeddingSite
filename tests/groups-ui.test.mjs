/* global document, window, getComputedStyle */
import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer } from "vite";

// Optional browser suite: uses an existing Playwright installation, never
// downloads browsers or adds Playwright to the public application bundle.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const groups = [
  { id: "a", name: "Famiglia A", parentGroupId: null },
  { id: "c", name: "Nucleo C", parentGroupId: "a" },
  { id: "d", name: "Ramo D", parentGroupId: "c" },
  { id: "b", name: "Amici B", parentGroupId: null },
  { id: "empty", name: "Gruppo vuoto", parentGroupId: null },
];
function fixture(count = 120, depth = 0, crowded = false) {
  const tree = [...groups];
  for (let i = 0; i < depth; i++) tree.push({ id: `deep${i}`, name: `Livello ${i}`, parentGroupId: i ? `deep${i - 1}` : "d" });
  const guests = Array.from({ length: count }, (_, i) => ({
    id: `p${i}`, firstName: `Ospite ${String(i).padStart(4, "0")}`, lastName: "Esempio",
    status: ["pending", "attending", "declined"][i % 3], groupId: crowded ? (i < count - 2 ? "a" : i === count - 2 ? "c" : null) : i < 10 ? "c" : null,
  }));
  return `import {weddingConfig} from "/src/config/wedding.config.ts";
export const adminIdentity={couple:weddingConfig.couple,date:weddingConfig.date};
export const organizationDependencies={createResponseTimestamp:()=>new Date().toISOString(),createInitialGroups:()=>${JSON.stringify(tree)},createInitialGuests:()=>${JSON.stringify(guests)},createGuestId:()=>crypto.randomUUID(),createGroupId:()=>crypto.randomUUID(),createInitialInvitations:()=>[],createInvitationId:()=>crypto.randomUUID()};`;
}
const group = (page, id) => page.locator(`[data-group-id="${id}"]`).first();
const gap = (page, id) => page.locator(`[data-drop-id="${id}"]`).first();
async function begin(page, handle) {
  await handle.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" }));
  await handle.click({ trial: true });
  const r = await handle.boundingBox();
  await page.mouse.move(r.x + 22, r.y + 22); await page.mouse.down();
  await page.mouse.move(r.x + 30, r.y + 30, { steps: 4 });
  await page.locator("[data-drag-preview]").waitFor();
}
async function over(page, node, fraction = .5, settle = 80) {
  await node.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" }));
  const r = await node.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height * fraction, { steps: 10 });
  await page.waitForTimeout(settle);
  assert.equal(await node.getAttribute("data-over"), "true", await node.getAttribute("data-drop-id"));
}
async function release(page) { await page.mouse.up(); await page.waitForTimeout(140); }
async function undo(page) {
  await page.getByRole("button", { name: "Annulla spostamento", exact: true }).click();
  await page.waitForTimeout(80);
}
async function rootParent(page, id) {
  return group(page, id).evaluate(n => n.parentElement.closest("[data-group-id]")?.dataset.groupId ?? null);
}

test("Gruppi: regressioni browser della fase 1.4.3", { timeout: 180000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  const address = `http://127.0.0.1:${server.httpServer.address().port}/admin/#/gruppi`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
  } catch (error) {
    await server.close();
    throw error;
  }
  async function withPage(width, run, options = {}) {
    const { guestCount = 120, depth = 0, crowded = false, ...contextOptions } = options;
    const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, ...contextOptions });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(String(e)));
    await page.route("**/src/composition/admin.ts*", route => route.fulfill({ contentType: "text/javascript", body: fixture(guestCount, depth, crowded) }));
    try {
      await page.goto(address); await page.locator(".admin-folder").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await run(page, context);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
  try {
    await t.test("estrazione verso entrambi i bordi, area finale ampia, nessun salto o perdita", async () => {
      for (const width of [390, 1280]) await withPage(width, async page => {
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        await page.waitForTimeout(170);
        const layout = () => page.locator(".admin-folder").evaluateAll(nodes => nodes.map(n => {
          let y = 0; for (let node = n; node; node = node.offsetParent) y += node.offsetTop;
          return [n.dataset.groupId, y];
        }));
        for (const target of ["drop:gap:root:end", "drop:gap:root:before:a"]) {
          const before = await layout();
          await begin(page, group(page, "c").locator("> header .admin-drag-handle"));
          assert.deepEqual(await layout(), before);
          const zone = gap(page, target);
          const hitHeight = await zone.evaluate(n => {
            const style = getComputedStyle(n, "::before");
            return n.getBoundingClientRect().height - parseFloat(style.top) - parseFloat(style.bottom);
          });
          assert.ok(hitHeight >= 44);
          // Near the far edge: does not require aiming at the centre line.
          await over(page, zone, target.endsWith(":end") ? 1 + 8 / (await zone.boundingBox()).height : -.3);
          await release(page);
          assert.equal(await rootParent(page, "c"), null);
          assert.match(await group(page, "c").innerText(), /10 invitati/);
          await undo(page);
          assert.equal(await rootParent(page, "c"), "a");
        }
      });
    });
    await t.test("inside distinto da sibling, discendenti invalidi, fuori area annullato", async () => {
      await withPage(1280, async page => {
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        await group(page, "c").locator("> header .admin-folder-toggle").click();
        await begin(page, group(page, "c").locator("> header .admin-drag-handle"));
        await over(page, gap(page, "drop:group:d"));
        assert.equal(await gap(page, "drop:group:d").getAttribute("data-drop-state"), "invalid");
        await release(page); assert.equal(await rootParent(page, "c"), "a");
        await begin(page, group(page, "c").locator("> header .admin-drag-handle"));
        await over(page, group(page, "empty").locator("> header").locator(".."));
        await release(page);
        await group(page, "empty").locator("> header .admin-folder-toggle").click();
        assert.equal(await rootParent(page, "c"), "empty"); await undo(page);
        await begin(page, group(page, "d").locator("> header .admin-drag-handle"));
        await over(page, gap(page, "drop:gap:group:a:end"));
        await release(page); assert.equal(await rootParent(page, "d"), "a"); await undo(page);
        await begin(page, group(page, "c").locator("> header .admin-drag-handle"));
        await page.mouse.move(2, 2); await release(page);
        assert.match(await page.getByRole("region", { name: "Esito dell'operazione", exact: true }).innerText(), /annullato/);
        assert.equal(await rootParent(page, "c"), "a");
      });
    });
    await t.test("tastiera: feedback, RSVP conservato, focus e annullamento", async () => {
      await withPage(390, async page => {
        await page.locator('[data-guest-id="p10"] .admin-drag-handle').focus();
        await page.keyboard.press("Space"); await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(120);
        assert.equal(await gap(page, "drop:group:a").getAttribute("data-over"), "true");
        await page.keyboard.press("Space"); await page.waitForTimeout(160);
        assert.ok(await page.getByRole("heading", { name: "Gruppi", exact: true }).evaluate(node => node === document.activeElement));
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        assert.match(await group(page, "a").locator('[data-guest-id="p10"]').innerText(), /Presente/);
        await undo(page);
        assert.ok(await page.getByRole("heading", { name: "Gruppi", exact: true }).evaluate(node => node === document.activeElement));
        assert.ok(await page.locator('.admin-members-panel [data-guest-id="p10"]').count());
      });
    });
    await t.test("desktop: scroll interno da tastiera, autoscroll DnD e reset pagina", async () => {
      await withPage(1280, async page => {
        const list = page.locator(".admin-members-list");
        await list.scrollIntoViewIfNeeded(); await list.focus();
        await page.keyboard.press("ArrowDown"); await page.waitForTimeout(220);
        assert.ok(await list.evaluate(n => n.scrollTop) > 0);
        await list.evaluate(n => n.scrollTop = 0);
        await begin(page, page.locator('[data-guest-id="p10"] .admin-drag-handle'));
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const r = await list.boundingBox();
        await page.mouse.move(r.x + r.width / 2, Math.min(r.y + r.height - 20, 850), { steps: 10 });
        await page.waitForTimeout(500);
        assert.ok(await list.evaluate(n => n.scrollTop) > 0);
        await page.keyboard.press("Escape"); await page.waitForTimeout(130);
        await page.getByRole("button", { name: "Successiva", exact: true }).click();
        assert.equal(await list.evaluate(n => n.scrollTop), 0);
      });
    });
    await t.test("1000 invitati: selezioni tra pagine e ricerca, conferma atomica", async () => {
      await withPage(390, async page => {
        await page.getByRole("button", { name: "Organizza", exact: true }).click();
        const dialog = page.getByRole("dialog");
        assert.equal(await dialog.getByRole("checkbox").count(), 30);
        await dialog.locator('input[value="p10"]').check();
        const confirm = dialog.getByRole("button", { name: "Conferma", exact: true });
        assert.equal(await confirm.isDisabled(), true);
        await dialog.getByLabel("Gruppo di destinazione").selectOption("b");
        assert.equal(await confirm.isEnabled(), true);
        await dialog.getByRole("button", { name: "Successiva", exact: true }).click();
        await dialog.locator('input[value="p30"]').check();
        await dialog.getByRole("searchbox").fill("0999");
        await dialog.locator('input[value="p999"]').check();
        assert.match(await dialog.locator("legend").innerText(), /3 selezionate/);
        await dialog.getByRole("button", { name: "Conferma", exact: true }).click();
        await group(page, "b").locator("> header .admin-folder-toggle").click();
        for (const id of ["p10", "p30", "p999"]) assert.equal(await group(page, "b").locator(`[data-guest-id="${id}"]`).count(), 1);
      }, { guestCount: 1000 });
    });
    await t.test("nove viewport: menu, aree touch, focus, overflow e movimento ridotto", async () => {
      for (const width of [320,375,390,430,768,1024,1280,1440,1920]) await withPage(width, async page => {
        for (const id of ["a", "c", "d"]) await group(page, id).locator("> header .admin-folder-toggle").click();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
        const trigger = group(page, "a").locator("> header .admin-context-trigger");
        await trigger.click();
        const dialog = page.getByRole("dialog");
        const r = await dialog.boundingBox();
        assert.ok(r.x >= 0 && r.x + r.width <= width + 1);
        assert.equal(await dialog.getByRole("button", { name: "Nuovo sottogruppo", exact: true }).count(), 1);
        const areas = await dialog.getByRole("button").evaluateAll(ns => ns.map(n => n.getBoundingClientRect().height));
        assert.ok(areas.every(height => height >= 44));
        assert.equal(await dialog.evaluate(n => getComputedStyle(n).animationName), "none");
        await page.keyboard.press("Escape");
        assert.equal(await trigger.evaluate(n => document.activeElement === n), true);
      }, { reducedMotion: "reduce", depth: 3 });
    });
    await t.test("touch: scroll distinto da long press, estrazione verso il basso", async () => {
      await withPage(390, async (page, context) => {
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        const handle = group(page, "c").locator("> header .admin-drag-handle");
        await handle.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" })); const r = await handle.boundingBox();
        const client = await context.newCDPSession(page);
        const point = { x: r.x + 22, y: r.y + 22 };
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: point.x, y: point.y - 60 }] });
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await page.waitForTimeout(330);
        assert.equal(await page.locator("[data-drag-preview]").count(), 0);
        await handle.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" }));
        const fresh = await handle.boundingBox(); point.x = fresh.x + 22; point.y = fresh.y + 22;
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
        await page.waitForTimeout(330); await page.locator("[data-drag-preview]").waitFor();
        const target = gap(page, "drop:gap:root:end");
        await target.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" })); const end = await target.boundingBox();
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: end.x + end.width / 2, y: end.y + end.height * .8 }] });
        await page.waitForTimeout(130);
        assert.equal(await target.getAttribute("data-over"), "true");
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(150);
        assert.equal(await rootParent(page, "c"), null);
        assert.equal(await page.locator(".admin-bottom-navigation").evaluate(n => getComputedStyle(n).visibility), "visible");
      }, { hasTouch: true, isMobile: true });
    });
    await t.test("gerarchia profonda: navigazione senza limite e alternativa al drag", async () => {
      await withPage(390, async page => {
        for (const id of ["a","c","d",...Array.from({ length: 40 }, (_, i) => `deep${i}`)]) {
          await group(page, id).locator("> header .admin-context-trigger").click();
          await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        }
        assert.equal(await page.locator("[data-context-title]").innerText(), "Livello 39");
        await page.getByRole("button", { name: "Tutti i gruppi", exact: true }).click();
        await group(page, "a").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Sposta", exact: true }).click();
        await page.getByLabel("Sposta in", { exact: true }).selectOption("b");
        await page.getByRole("button", { name: "Conferma spostamento" }).click();
        await group(page, "b").locator("> header .admin-folder-toggle").click();
        assert.equal(await rootParent(page, "a"), "b");
      }, { depth: 40 });
    });
    await t.test("ordine manuale: anteprima dinamica, conferma, cancel, undo e navigazione", async () => {
      for (const width of [390,1280]) await withPage(width, async page => {
        const list = page.locator('[data-order-kind="group"][data-order-container="root"]');
        const order = () => list.locator(":scope > [data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry));
        const original = ["a","b","empty"];
        assert.deepEqual(await order(), original);
        for (const destination of ["drop:gap:root:before:a", "drop:gap:root:end"]) {
          await begin(page, group(page, "b").locator("> header .admin-drag-handle"));
          await over(page, gap(page, destination));
          assert.equal(await list.locator(":scope > [data-order-placeholder]").count(), 1);
          const preview = await order();
          assert.notDeepEqual(preview, original);
          assert.equal(await page.getByRole("button", { name: "Annulla spostamento", exact: true }).count(), 0);
          await release(page);
          assert.deepEqual(await order(), preview);
          await page.evaluate(() => window.location.hash = "/");
          await page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
          await page.evaluate(() => window.location.hash = "/gruppi");
          await page.getByRole("heading", { name: "Gruppi", exact: true }).waitFor();
          assert.deepEqual(await order(), preview);
          await undo(page); assert.deepEqual(await order(), original);
        }
        await begin(page, group(page, "b").locator("> header .admin-drag-handle"));
        await over(page, gap(page, "drop:gap:root:before:a"));
        await page.keyboard.press("Escape"); await page.waitForTimeout(170);
        assert.deepEqual(await order(), original);
        assert.equal(await list.locator("[data-order-placeholder]").count(), 0);
      });
    });
    await t.test("invitati: ordine del gruppo distinto dall'elenco alfabetico e preview esatta", async () => {
      for (const width of [390,1280]) await withPage(width, async page => {
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        await group(page, "c").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        const list = page.locator('.admin-members-panel [data-order-kind="guest"]');
        const order = () => list.locator(":scope > [data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry));
        const original = await order();
        await begin(page, page.locator('.admin-members-panel [data-guest-id="p0"] .admin-drag-handle'));
        await over(page, gap(page, "drop:guest-gap:c:before:p3"));
        const preview = await order();
        assert.deepEqual(preview.slice(0,4), ["p1","p2","p0","p3"]);
        await release(page); assert.deepEqual(await order(), preview);
        assert.match(await page.locator('.admin-members-panel [data-guest-id="p0"]').innerText(), /In attesa/);
        await page.evaluate(() => window.location.hash = "/invitati");
        await page.getByRole("heading", { name: "Invitati", exact: true }).waitFor();
        assert.deepEqual((await page.locator("tbody tr").evaluateAll(ns => ns.map(n => n.dataset.guestId))).slice(0,4), ["p0","p1","p2","p3"]);
        await page.evaluate(() => window.location.hash = "/gruppi");
        await page.getByRole("heading", { name: "Gruppi", exact: true }).waitFor();
        await undo(page);
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        await group(page, "c").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        assert.deepEqual(await order(), original);
      });
    });
    await t.test("riordinamento accessibile via menu e tastiera senza Drag & Drop", async () => {
      await withPage(390, async page => {
        await group(page, "b").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Sposta", exact: true }).click();
        const position = page.getByRole("dialog").getByRole("combobox").nth(1);
        assert.equal(await position.inputValue(), "empty");
        assert.ok(await page.getByRole("button", { name: "Conferma spostamento" }).isDisabled());
        await position.selectOption("a");
        await page.getByRole("button", { name: "Conferma spostamento" }).focus();
        await page.keyboard.press("Enter");
        const list = page.locator('[data-order-kind="group"][data-order-container="root"]');
        assert.deepEqual(await list.locator(":scope > [data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry)), ["b","a","empty"]);
        await undo(page);
        await group(page, "b").locator("> header .admin-drag-handle").focus();
        await page.keyboard.press("Space");
        // The keyboard sensor attaches its listeners after activation. Wait for
        // the active preview before sending the first navigation key.
        await page.locator("[data-drag-preview]").waitFor();
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(120);
        assert.deepEqual(await list.locator(":scope > [data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry)), ["b","a","empty"]);
        await page.keyboard.press("Space"); await page.waitForTimeout(170);
        assert.deepEqual(await list.locator(":scope > [data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry)), ["b","a","empty"]);
        assert.equal(await group(page, "b").locator("> header .admin-drag-handle").evaluate(n => document.activeElement === n), true);
      });
    });
    await t.test("998 persone nello stesso gruppo: confine pagina, risultato visibile e undo", async () => {
      for (const width of [390,1280]) await withPage(width, async page => {
        await group(page, "a").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        await group(page, "c").locator("> header .admin-folder-toggle").click();
        await begin(page, group(page, "c").locator('[data-guest-id="p998"] .admin-drag-handle'));
        // The inner scroller must reach its new lower limit after the foreign
        // placeholder adds one row. The interim preview can select a neighbour.
        await over(page, gap(page, "drop:guest-gap:a:end"), .5, 800);
        await release(page);
        const panel = page.locator(".admin-members-panel");
        assert.match(await panel.locator(".admin-pagination").innerText(), /2 \/ 50/);
        assert.deepEqual((await panel.locator("[data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry))).slice(0,3), ["p998","p20","p21"]);
        const rect = await panel.locator('[data-guest-id="p998"]').boundingBox();
        assert.ok(rect.y >= 0 && rect.y + rect.height <= 844);
        await undo(page);
        assert.equal(await panel.locator('[data-guest-id="p998"]').count(), 0);
        assert.equal(await group(page, "c").locator('[data-guest-id="p998"]').count(), 1);
      }, { guestCount: 1000, crowded: true });
    });
    await t.test("navigazione focalizzata compatta, percorso, azioni e ritorno", async () => {
      for (const width of [320,390,768,1280]) await withPage(width, async page => {
        if (width === 320) await page.setViewportSize({ width, height: 568 });
        await group(page, "a").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        assert.equal(await page.getByRole("heading", { name: "Famiglia A", level: 1, exact: true }).count(), 1);
        assert.equal(await page.locator(".admin-groups-heading, .admin-groups-overview").count(), 0);
        assert.match(await page.locator(".admin-group-summary").innerText(), /10 invitati complessivi · 5 sottogruppi/);
        assert.equal(await page.locator(".admin-group-breadcrumb").count(), 0);
        assert.equal(await page.getByRole("button", { name: "Aggiungi persone al gruppo", exact: true }).isVisible(), true);
        await page.getByRole("button", { name: "+ Nuovo sottogruppo", exact: true }).click();
        assert.match(await page.getByRole("dialog").innerText(), /Verrà creato in Famiglia A/);
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Aggiungi persone al gruppo", exact: true }).click();
        assert.equal(await page.getByRole("dialog").getByLabel("Gruppo di destinazione").inputValue(), "a");
        await page.keyboard.press("Escape");
        await group(page, "c").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        assert.equal(await page.getByRole("button", { name: "Torna a Famiglia A", exact: true }).count(), 1);
        await group(page, "d").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Apri gruppo", exact: true }).click();
        assert.equal(await page.getByRole("heading", { name: "Ramo D", level: 1, exact: true }).count(), 1);
        const path = page.getByRole("navigation", { name: "Percorso dei gruppi", exact: true });
        assert.equal(await path.locator("details").getAttribute("open"), null);
        assert.equal((await path.innerText()).includes("Ramo D"), false);
        await page.getByRole("button", { name: "Torna a Nucleo C", exact: true }).click();
        assert.equal(await page.getByRole("heading", { name: "Nucleo C", level: 1, exact: true }).count(), 1);
        if (width === 390 || width === 1280) {
          const title = page.locator("[data-context-title]");
          const top = await title.evaluate(n => Math.round(n.getBoundingClientRect().top + window.scrollY));
          await begin(page, group(page, "d").locator("> header .admin-drag-handle"));
          assert.equal(await title.evaluate(n => Math.round(n.getBoundingClientRect().top + window.scrollY)), top);
          await over(page, gap(page, "drop:up"));
          await release(page);
          assert.equal(await group(page, "d").count(), 0);
          assert.match(await page.getByRole("region", { name: "Esito dell'operazione", exact: true }).innerText(), /Gruppo spostato/);
          await undo(page);
          assert.equal(await group(page, "d").count(), 1);
        }
        await page.getByRole("button", { name: "Tutti i gruppi", exact: true }).click();
        assert.equal(await page.getByRole("heading", { name: "Gruppi", level: 1, exact: true }).count(), 1);
        assert.equal(await page.locator(".admin-groups-overview").count(), 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
        await group(page, "b").locator("> header .admin-context-trigger").click();
        await page.getByRole("dialog").getByRole("button", { name: "Sposta", exact: true }).click();
        await page.getByRole("dialog").getByRole("combobox").nth(1).selectOption("a");
        await page.getByRole("button", { name: "Conferma spostamento" }).click();
        const toast = page.getByRole("region", { name: "Esito dell'operazione", exact: true });
        const bounds = await toast.boundingBox();
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
        const bottomBar = await page.locator(".admin-bottom-navigation").boundingBox();
        if (bottomBar) assert.ok(bounds.y + bounds.height < bottomBar.y);
        if (width === 320) assert.equal(await toast.evaluate(n => getComputedStyle(n).transitionDuration), "0s");
      }, { depth: 3, reducedMotion: width === 320 ? "reduce" : "no-preference" });
    });
    await t.test("snackbar fissa, ultimo undo, durata accessibile e conferme consecutive", async () => {
      await withPage(390, async page => {
        const list = page.locator('[data-order-kind="group"][data-order-root="true"]');
        const order = () => list.locator(":scope > [data-order-entry]").evaluateAll(ns => ns.map(n => n.dataset.orderEntry));
        const geometry = () => page.locator(".admin-groups-heading,.admin-groups-overview,.admin-group-context-heading").evaluateAll(ns => ns.map(n => Math.round(n.getBoundingClientRect().top + window.scrollY)));
        const before = await geometry();
        await begin(page, group(page, "b").locator("> header .admin-drag-handle"));
        await over(page, gap(page, "drop:gap:root:before:a")); await release(page);
        const snackbar = page.getByRole("region", { name: "Esito dell'operazione", exact: true });
        assert.match(await snackbar.innerText(), /Ordine aggiornato/);
        assert.deepEqual(await geometry(), before);
        assert.equal(await page.locator(".admin-group-feedback-row").count(), 0);
        assert.equal(await snackbar.evaluate(n => n.contains(document.activeElement)), false);
        const box = await snackbar.boundingBox(); const bar = await page.locator(".admin-bottom-navigation").boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height < bar.y);
        await page.waitForTimeout(5400);
        assert.equal(await page.getByRole("button", { name: "Annulla spostamento", exact: true }).isVisible(), true);
        await begin(page, group(page, "empty").locator("> header .admin-drag-handle"));
        assert.equal(await page.locator(".admin-group-snackbar").getAttribute("aria-hidden"), "true");
        assert.equal(await page.getByRole("button", { name: "Annulla spostamento", exact: true }).count(), 0);
        await over(page, gap(page, "drop:gap:root:before:a")); await release(page);
        assert.deepEqual(await order(), ["b","empty","a"]);
        assert.equal(await page.getByRole("button", { name: "Annulla spostamento", exact: true }).count(), 1);
        await undo(page);
        assert.deepEqual(await order(), ["b","a","empty"]);
        assert.match(await snackbar.innerText(), /Spostamento annullato/);
        const focus = await page.evaluate(() => document.activeElement.tagName);
        await page.waitForTimeout(5400);
        assert.equal(await page.locator(".admin-group-snackbar").getAttribute("aria-hidden"), "true");
        assert.equal(await page.evaluate(() => document.activeElement.tagName), focus);
      });
    });
    await t.test("autoscroll touch vicino ai bordi, progressivo e arrestabile", async () => {
      await withPage(390, async (page, context) => {
        const handle = page.locator('.admin-members-panel [data-guest-id="p20"] .admin-drag-handle');
        await handle.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" }));
        await handle.click({ trial: true }); const r = await handle.boundingBox();
        const client = await context.newCDPSession(page);
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x + 22, y: r.y + 22 }] });
        await page.waitForTimeout(330); await page.locator("[data-drag-preview]").waitFor();
        const initialPreview = await page.locator("[data-drag-preview]").boundingBox();
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: r.x + 42, y: r.y + 52 }] });
        await page.waitForTimeout(35);
        const followingPreview = await page.locator("[data-drag-preview]").boundingBox();
        assert.ok(Math.abs(followingPreview.x - initialPreview.x - 20) <= 2);
        assert.ok(Math.abs(followingPreview.y - initialPreview.y - 30) <= 2);
        const samples = [];
        for (const distance of [130,90,60,12,422]) {
          await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 180, y: 844 - distance }] });
          await page.waitForTimeout(45);
          const start = await page.evaluate(() => window.scrollY); await page.waitForTimeout(300);
          samples.push((await page.evaluate(() => window.scrollY)) - start);
        }
        assert.ok(Math.abs(samples[0]) <= 2 && Math.abs(samples[1]) <= 2);
        assert.ok(samples[2] > 0 && samples[3] > samples[2] && samples[3] < 130);
        assert.ok(Math.abs(samples[4]) <= 2);
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 180, y: 12 }] });
        await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 8000 });
        const destination = await group(page, "a").locator("> header").boundingBox();
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: destination.x + destination.width / 2, y: destination.y + destination.height / 2 }] });
        await page.waitForTimeout(100);
        assert.equal(await gap(page, "drop:group:a").getAttribute("data-over"), "true");
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await page.waitForTimeout(150);
        await group(page, "a").locator("> header .admin-folder-toggle").click();
        assert.equal(await group(page, "a").locator('[data-guest-id="p20"]').count(), 1);
        assert.match(await group(page, "a").locator('[data-guest-id="p20"]').innerText(), /Assente/);
      }, { hasTouch: true, isMobile: true });
    });
    await t.test("cambio vista durante il drag: nessun salto al rilascio o alla cancellazione", async () => {
      await withPage(390, async page => {
        for (const id of ["a","c","d"]) await group(page, id).locator("> header .admin-folder-toggle").click();
        await begin(page, group(page, "b").locator("> header .admin-drag-handle"));
        const explorer = gap(page, "drop:explore:d");
        await explorer.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" }));
        const rect = await explorer.boundingBox();
        await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 10 });
        await page.waitForFunction(() => document.querySelector("[data-context-title]")?.textContent === "Ramo D");
        await page.waitForTimeout(100);
        const top = await page.evaluate(() => window.scrollY);
        await page.keyboard.press("Escape"); await page.waitForTimeout(140);
        assert.ok(Math.abs((await page.evaluate(() => window.scrollY)) - top) <= 2);
        await page.getByRole("button", { name: "Tutti i gruppi", exact: true }).click();
        assert.deepEqual(await page.locator('[data-order-kind="group"][data-order-root="true"] > [data-order-entry]').evaluateAll(ns => ns.map(n => n.dataset.orderEntry)), ["a","b","empty"]);
      }, { depth: 3 });
    });
  } finally { await browser.close(); await server.close(); }
});
