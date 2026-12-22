/* global document, window */
import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer, preview } from "vite";

// Reuse installed tools. No downloads or visual/report artifacts.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const reference = "rsvp-demo-individual";

test("individual public RSVP on desktop and emulated smartphone", { timeout: 180000 }, async t => {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  let browser;
  let production;
  try {
    browser = await chromium.launch({ headless: true, env: { ...process.env, CHROME_LOG_FILE: process.platform === "win32" ? "NUL" : "/dev/null" },
      ...(process.env.WEDDING_BROWSER_PATH ? { executablePath: process.env.WEDDING_BROWSER_PATH } : {}) });
    const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
    async function withPage(width, run, query = `?invito=${reference}`, options = {}) {
      const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, reducedMotion: options.animation ? "no-preference" : "reduce",
        ...(width < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}) });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      try {
        await page.clock.setFixedTime(new Date(options.date || "2027-06-01T12:00:00Z"));
        if (options.setup) await options.setup(page);
        await page.goto(`${options.base || base}${query}`);
        await page.locator(".envelope-trigger").click();
        await page.locator(".invitation-gate").waitFor({ state: "detached" });
        await page.waitForFunction(() => document.activeElement === document.querySelector("#inizio h1"));
        await page.locator("#rsvp").scrollIntoViewIfNeeded();
        await run(page, context);
        assert.deepEqual(errors, []);
        assert.deepEqual(await page.evaluate(() => [window.localStorage.length, window.sessionStorage.length]), [0, 0]);
      } finally { await context.close(); }
    }
    async function openForm(page) {
      await page.getByRole("button", { name: /Rispondi all.invito/ }).click();
      await page.getByRole("heading", { name: "Andrea Esempio RSVP", exact: true }).waitFor();
      await page.waitForFunction(() => document.activeElement === document.getElementById("rsvp-person"));
      assert.equal(await page.locator("#rsvp-person").evaluate(node => node === document.activeElement), true);
      assert.equal(await page.getByRole("radio", { name: "Parteciperò", exact: true }).isChecked(), false);
      assert.equal(await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).isChecked(), false);
      assert.equal(await page.locator("#rsvp input[type=email], #rsvp input[type=tel], #rsvp input[type=password]").count(), 0);
    }
    async function layout(page) {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      const form = await page.locator("#rsvp-form").boundingBox();
      assert.ok(form.x >= 0 && form.x + form.width <= page.viewportSize().width + 1);
      assert.equal(await page.locator("#rsvp input[type=text]").evaluate(node => window.getComputedStyle(node).fontSize), "16px");
      assert.equal(await page.locator("#rsvp button[type=submit]").evaluate(node => window.getComputedStyle(node).backgroundImage), "none");
    }
    for (const width of [1280, 390]) {
      await t.test(`attendance, validation, newborn, dietary and simulation at ${width}px`, async () => withPage(width, async page => {
        await openForm(page);
        const submit = page.getByRole("button", { name: "Simula invio risposta", exact: true });
        await submit.click();
        await page.getByRole("alert").waitFor();
        assert.ok(await page.getByText("Scegli se parteciperai o se sarai assente.", { exact: true }).isVisible());
        await page.getByRole("radio", { name: "Parteciperò", exact: true }).check();
        await submit.click();
        assert.ok(await page.locator("#rsvp-age-error").isVisible());
        await page.getByRole("textbox", { name: "Età al giorno del matrimonio" }).fill("-1");
        await submit.click(); assert.ok(await page.locator("#rsvp-age-error").isVisible());
        await page.getByRole("textbox", { name: "Età al giorno del matrimonio" }).fill("0");
        await page.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("Senza latte");
        await layout(page);
        await submit.click();
        await page.getByRole("heading", { name: "Risposta simulata", exact: true }).waitFor();
        assert.match(await page.locator(".rsvp-result").innerText(), /Nessuna risposta è stata registrata o comunicata agli sposi/);
        assert.equal(await page.locator("#rsvp-form").count(), 0);
        await page.reload();
        await page.locator(".envelope-trigger").click();
        await page.locator(".invitation-gate").waitFor({ state: "detached" });
        await page.waitForFunction(() => document.activeElement === document.querySelector("#inizio h1"));
        await openForm(page);
      }, undefined, { animation: width === 1280 }));

      await t.test(`absence removes age and dietary at ${width}px`, async () => withPage(width, async page => {
        await openForm(page);
        await page.getByRole("radio", { name: "Parteciperò", exact: true }).check();
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.locator("#rsvp-age-error").waitFor();
        await page.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("Dato da scartare");
        await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
        assert.equal(await page.locator("#rsvp input[type=text], #rsvp textarea").count(), 0);
        assert.equal(await page.getByRole("alert").count(), 0);
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.getByRole("heading", { name: "Risposta simulata", exact: true }).waitFor();
        assert.equal(await page.getByText("Dato da scartare", { exact: true }).count(), 0);
      }));

      for (const [query, message] of [["", /collegamento personale ricevuto/], ["?invito=unknown", /collegamento non è valido/], ["?invito=demo-1", /collegamento non è valido/], ["?invito=rsvp-demo-inactive", /invito non è più attivo/], ["?invito=rsvp-demo-expired", /termine per rispondere è trascorso/], ["?invito=rsvp-demo-answered", /già stata inviata/], ["?invito=rsvp-demo-collective", /inviti collettivi/], [`?invito=${reference}&invito=other`, /collegamento non è valido/]]) {
        await t.test(`blocked ${query || "missing"} at ${width}px`, async () => withPage(width, async page => {
          await page.getByText(message).waitFor();
          assert.equal(await page.getByRole("button", { name: /Rispondi all.invito/ }).isDisabled(), true);
          assert.equal(await page.getByText("Andrea Esempio RSVP", { exact: true }).count(), 0);
          assert.equal(await page.locator("#rsvp-form").count(), 0);
        }, query));
      }
      await t.test(`configured deadline enforced at ${width}px`, async () => withPage(width, async page => {
        await page.getByText(/termine per rispondere è trascorso/).waitFor();
        assert.equal(await page.getByText("Andrea Esempio RSVP", { exact: true }).count(), 0);
      }, undefined, { date: "2027-08-01T00:00:00Z" }));
    }

    await t.test("resolution and submission errors allow retry; in-flight submit is disabled", async () => withPage(390, async page => {
      await page.getByText("Il modulo non è al momento disponibile. Riprova più tardi.", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Riprova", exact: true }).click();
      await openForm(page);
      await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
      const submit = page.getByRole("button", { name: "Simula invio risposta", exact: true });
      await submit.click();
      await page.getByText("Non è stato possibile inviare la risposta. Riprova tra poco.", { exact: true }).waitFor();
      await submit.click();
      assert.equal(await page.getByRole("button", { name: "Invio in corso…", exact: true }).isDisabled(), true);
      await page.getByRole("heading", { name: "Risposta simulata", exact: true }).waitFor();
    }, undefined, { setup: async page => {
      await page.route("**/src/infrastructure/rsvp/demoRsvpGateway.ts*", route => route.fulfill({ contentType: "text/javascript", body: `
export function createDemoRsvpGateway() {
  let resolves=0, submits=0;
  return {mode:'demo',resolve:async()=>{if(resolves++<2)throw Error('offline');return {kind:'ready',guest:{id:'one',firstName:'Andrea',lastName:'Esempio RSVP'}};},
  submit:async()=>{await new Promise(r=>setTimeout(r,300));if(submits++===0)throw Error('offline');return {kind:'simulated'};}};
}` }));
    } }));

    await t.test("a form open across the configured deadline loses identity and submission", async () => withPage(390, async page => {
      await openForm(page);
      await page.clock.setFixedTime(new Date("2027-08-01T00:00:01Z"));
      await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
      await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
      await page.getByText(/termine per rispondere è trascorso/).waitFor();
      assert.equal(await page.getByText("Andrea Esempio RSVP", { exact: true }).count(), 0);
    }));

    production = await preview({ preview: { host: "127.0.0.1", port: 0 } });
    const productionBase = `http://127.0.0.1:${production.httpServer.address().port}/`;
    await t.test("production never resolves development identities", async () => withPage(390, async page => {
      await page.getByText("Il modulo non è al momento disponibile. Riprova più tardi.", { exact: true }).waitFor();
      assert.equal(await page.getByText("Andrea Esempio RSVP", { exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /Rispondi all.invito/ }).isDisabled(), true);
    }, undefined, { base: productionBase }));
  } finally {
    await browser?.close();
    await server.close();
    if (production) await new Promise(resolve => production.httpServer.close(resolve));
  }
});
