/* global document, window, navigator, getComputedStyle */
import assert from "node:assert/strict";
import test from "node:test";
import process from "node:process";
import { createRequire } from "node:module";
import { createServer, preview } from "vite";

// Reuse installed tools. No downloads or visual/report artifacts.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WEDDING_PLAYWRIGHT_MODULE || "playwright");
const reference = "rsvp-demo-individual";

test("individual and collective public RSVP on desktop and emulated smartphone", { timeout: 180000 }, async t => {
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
        if (options.keyboard) {
          await page.keyboard.press("Tab");
          assert.ok(await page.locator(".envelope-trigger").evaluate(node => node === document.activeElement));
          await page.keyboard.press("Enter");
        } else {
          await page.locator(".envelope-trigger").click();
        }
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
        await page.locator("#inizio[data-show-photo]").waitFor();
        assert.equal(await page.locator(".countdown-units dd").count(), 4);
        assert.equal(await page.locator(".venue-section time").count(), 2);
        assert.equal(await page.locator(".venue-section a[href^='https://']").count(), 2);
        assert.equal(await page.locator(".copy-iban").count(), 0);
        assert.ok(await page.locator(".hero-nav a").evaluateAll(links => links.length > 0 && links.every(link => document.getElementById(link.hash.slice(1)))));
        if (width < 500) await page.waitForFunction(() => getComputedStyle(document.querySelector(".wedding-countdown"), "::before").height === "0px");
        await openForm(page);
        const submit = page.getByRole("button", { name: "Simula invio risposta", exact: true });
        await submit.click();
        await page.getByRole("alert").waitFor();
        await page.waitForFunction(() => document.activeElement === document.querySelector('#rsvp input[type="radio"]'));
        assert.ok(await page.getByText("Scegli se parteciperai o se sarai assente.", { exact: true }).isVisible());
        await page.getByRole("radio", { name: "Parteciperò", exact: true }).check();
        await submit.click();
        await page.locator("#rsvp-age-error").waitFor({ state: "visible" });
        await page.waitForFunction(() => document.activeElement === document.querySelector('#rsvp input[inputmode="numeric"]'));
        await page.getByRole("textbox", { name: "Età al giorno del matrimonio" }).fill("-1");
        await submit.click();
        await page.locator("#rsvp-age-error").waitFor({ state: "visible" });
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

      for (const [query, message] of [["", /collegamento personale ricevuto/], ["?invito=unknown", /collegamento non è valido/], ["?invito=demo-1", /collegamento non è valido/], ["?invito=rsvp-demo-inactive", /invito non è più attivo/], ["?invito=rsvp-demo-expired", /termine per rispondere è trascorso/], ["?invito=rsvp-demo-answered", /già stata inviata/], [`?invito=${reference}&invito=other`, /collegamento non è valido/]]) {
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

      await t.test(`collective: any pending person, partial reply, next person and completion at ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: /Rispondi all.invito/ }).click();
        const people = page.getByRole("list", { name: "Destinatari dell’invito", exact: true });
        await people.waitFor();
        assert.equal(await people.getByRole("listitem").count(), 3);
        assert.equal(await people.getByText("In attesa di risposta", { exact: true }).count(), 2);
        assert.equal(await people.getByText("Ha già risposto", { exact: true }).count(), 1);
        assert.equal(await people.getByRole("button", { name: "Rispondi per Sara Esempio RSVP", exact: true }).count(), 0);
        assert.equal(await page.getByText("Andrea Esempio RSVP", { exact: true }).count(), 0);
        assert.equal(await page.locator("#rsvp-form").count(), 0);
        const choose = name => people.getByRole("button", { name: `Rispondi per ${name} Esempio RSVP`, exact: true });
        if (width < 500) await choose("Luca").tap(); else await choose("Luca").click();
        await page.waitForFunction(() => document.activeElement === document.getElementById("rsvp-person"));
        assert.equal(await page.locator("#rsvp-person").innerText(), "Luca Esempio RSVP");
        await page.waitForFunction(() => {
          const choices = document.querySelector(".rsvp-attendance");
          return document.getElementById("rsvp-person").getBoundingClientRect().top >= 0 &&
            choices.getBoundingClientRect().bottom <= window.innerHeight;
        });
        assert.equal(await page.getByText(/^Dimostrazione con dati fittizi/).count(), 1);
        assert.equal(await page.getByRole("radio", { name: "Parteciperò", exact: true }).isChecked(), false);
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.getByText("Scegli se parteciperai o se sarai assente.", { exact: true }).waitFor();
        await page.getByRole("radio", { name: "Parteciperò", exact: true }).check();
        await page.getByRole("textbox", { name: "Età al giorno del matrimonio" }).fill("0");
        await page.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("Dettaglio riservato da non mostrare agli altri");
        await layout(page);
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.getByRole("heading", { name: "Risposta simulata", exact: true }).waitFor();
        assert.match(await page.locator(".rsvp-result").innerText(), /La risposta per Luca Esempio RSVP è stata simulata/);
        assert.equal(await people.getByText("Ha già risposto", { exact: true }).count(), 2);
        assert.equal(await people.getByText("In attesa di risposta", { exact: true }).count(), 1);
        assert.equal(await choose("Luca").count(), 0);
        assert.equal(await page.locator("#rsvp-form").count(), 0);
        // A partial response is already complete in itself; nothing forces the other submission.
        await page.locator("#regali").scrollIntoViewIfNeeded();
        await choose("Giulia").click();
        await page.waitForFunction(() => document.activeElement === document.getElementById("rsvp-person"));
        assert.equal(await page.locator("#rsvp-person").innerText(), "Giulia Esempio RSVP");
        assert.equal(await page.getByRole("radio", { name: "Parteciperò", exact: true }).isChecked(), false);
        assert.equal(await page.locator("#rsvp textarea, #rsvp input[type=text]").count(), 0);
        assert.equal((await page.locator("#rsvp").innerText()).includes("Dettaglio riservato da non mostrare agli altri"), false);
        await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.getByText("Tutte le persone di questo invito hanno già risposto.", { exact: true }).waitFor();
        assert.equal(await page.getByText(/Scegli una persona per rispondere/).count(), 0);
        assert.equal(await people.getByText("Ha già risposto", { exact: true }).count(), 3);
        assert.equal(await people.getByRole("button").count(), 0);
        assert.equal(await page.locator("#rsvp-form").count(), 0);
      }, "?invito=rsvp-demo-collective"));

      await t.test(`collective draft switches without carrying private fields or errors at ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: /Rispondi all.invito/ }).click();
        const choose = name => page.getByRole("button", { name: `Rispondi per ${name} Esempio RSVP`, exact: true });
        await choose("Giulia").click();
        await page.getByRole("radio", { name: "Parteciperò", exact: true }).check();
        await page.getByRole("textbox", { name: /Allergie, intolleranze/ }).fill("Bozza privata");
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.locator("#rsvp-age-error").waitFor();
        await choose("Luca").click();
        assert.equal(await page.getByRole("radio", { name: "Parteciperò", exact: true }).isChecked(), false);
        assert.equal(await page.getByRole("alert").count(), 0);
        await choose("Giulia").click();
        await page.getByRole("radio", { name: "Parteciperò", exact: true }).check();
        assert.equal(await page.getByRole("textbox", { name: /Allergie, intolleranze/ }).inputValue(), "");
        assert.equal(await page.getByText("In attesa di risposta", { exact: true }).count(), 2);
      }, "?invito=rsvp-demo-collective"));

      await t.test(`already completed collective is readable without a form at ${width}px`, async () => withPage(width, async page => {
        await page.getByText("Tutte le persone di questo invito hanno già risposto.", { exact: true }).waitFor();
        const people = page.getByRole("list", { name: "Destinatari dell’invito", exact: true });
        assert.equal(await people.getByRole("listitem").count(), 2);
        assert.equal(await people.getByText("Ha già risposto", { exact: true }).count(), 2);
        assert.equal(await people.getByRole("button").count(), 0);
        assert.equal(await page.locator("#rsvp-form").count(), 0);
        assert.equal(await page.locator("#rsvp table").count(), 0);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
      }, "?invito=rsvp-demo-completed"));

      await t.test(`collective expiration hides all identities at ${width}px`, async () => withPage(width, async page => {
        await page.getByRole("button", { name: /Rispondi all.invito/ }).click();
        await page.getByRole("button", { name: "Rispondi per Giulia Esempio RSVP", exact: true }).click();
        await page.clock.setFixedTime(new Date("2027-08-01T00:00:01Z"));
        await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
        await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
        await page.getByText(/termine per rispondere è trascorso/).waitFor();
        assert.equal(await page.getByRole("list", { name: "Destinatari dell’invito", exact: true }).count(), 0);
        assert.equal((await page.locator("#rsvp").innerText()).includes("Esempio RSVP"), false);
      }, "?invito=rsvp-demo-collective"));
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
  return {mode:'demo',resolve:async()=>{if(resolves++<2)throw Error('offline');return {kind:'ready',recipients:[{id:'one',firstName:'Andrea',lastName:'Esempio RSVP',responseStatus:'pending'}]};},
  submit:async()=>{await new Promise(r=>setTimeout(r,300));if(submits++===0)throw Error('offline');return {kind:'simulated'};}};
}` }));
    } }));

    await t.test("a stale collective response stays locked while another recipient can submit; switching is disabled in flight", async () => withPage(390, async page => {
      await page.getByRole("button", { name: /Rispondi all.invito/ }).click();
      await page.getByRole("button", { name: "Rispondi per Giulia Esempio RSVP", exact: true }).click();
      await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
      await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
      await page.getByText("Questa persona ha già risposto. Puoi scegliere un altro destinatario.", { exact: true }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Rispondi per Giulia Esempio RSVP", exact: true }).count(), 0);
      await page.getByRole("button", { name: "Rispondi per Luca Esempio RSVP", exact: true }).click();
      await page.getByRole("radio", { name: "Non potrò esserci", exact: true }).check();
      await page.getByRole("button", { name: "Simula invio risposta", exact: true }).click();
      assert.equal(await page.getByRole("button", { name: "Rispondi per Luca Esempio RSVP", exact: true }).isDisabled(), true);
      assert.equal(await page.getByRole("button", { name: "Invio in corso…", exact: true }).isDisabled(), true);
      await page.getByText("Tutte le persone di questo invito hanno già risposto.", { exact: true }).waitFor();
    }, "?invito=rsvp-demo-collective", { setup: async page => {
      await page.route("**/src/infrastructure/rsvp/demoRsvpGateway.ts*", route => route.fulfill({ contentType: "text/javascript", body: `
export function createDemoRsvpGateway() {
  let resolves=0;
  return {mode:'demo',resolve:async()=>{resolves++;return {kind:'ready',recipients:[
    {id:'giulia',firstName:'Giulia',lastName:'Esempio RSVP',responseStatus:resolves>2?'answered':'pending'},
    {id:'luca',firstName:'Luca',lastName:'Esempio RSVP',responseStatus:'pending'}]};},
    submit:async()=>{await new Promise(r=>setTimeout(r,300));return {kind:'simulated'};}};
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

    await t.test("with unavailable photos the card, countdown, maps and RSVP remain accessible", async () => withPage(320, async page => {
      await page.waitForFunction(() => !document.querySelector(".venue-photo"));
      assert.equal(await page.locator("#inizio[data-show-photo]").count(), 0);
      assert.ok(await page.locator("#inizio h1").isVisible());
      assert.equal(await page.getByRole("link", { name: /Indicazioni stradali/ }).count(), 2);
      const cue = page.getByRole("link", { name: /Scopri l.invito/ });
      await cue.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => Math.abs(document.getElementById("giorno").getBoundingClientRect().top) < 2);
      await openForm(page);
    }, undefined, { keyboard: true, setup: page => page.route("**/photos/**", route => route.abort()) }));

    await t.test("a failed demo module cannot block the envelope or other sections", async () => withPage(390, async page => {
      await page.getByRole("button", { name: "Riprova", exact: true }).waitFor();
      assert.equal(await page.locator("#rsvp-form").count(), 0);
      assert.ok(await page.locator("#regali").isVisible());
    }, undefined, { setup: page => page.route("**/src/infrastructure/rsvp/demoRsvpGateway.ts*", route => route.abort()) }));

    await t.test("configured IBAN supports one copy at a time and manual recovery", async () => withPage(390, async page => {
      const copy = page.getByRole("button", { name: "Copia IBAN" });
      await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
        writeText: value => new Promise(resolve => { window.finishCopy = resolve; window.iban = value; }),
      } }));
      await copy.click();
      assert.ok(await copy.isDisabled());
      assert.equal(await page.evaluate(() => window.iban), "IT60X0542811101000000123456");
      await page.evaluate(() => window.finishCopy());
      await page.getByText("IBAN copiato.", { exact: true }).waitFor();
      await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
      await copy.click();
      await page.getByText(/Seleziona l’IBAN/).waitFor();
      assert.ok(await page.locator(".gift-iban").isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    }, "", { setup: page => page.route("**/src/config/wedding.config.ts*", route => {
      if (route.request().url().endsWith("?original")) return route.continue();
      return route.fulfill({ contentType: "text/javascript", body: `
        import { weddingConfig as original } from "/src/config/wedding.config.ts?original";
        export const weddingConfig = { ...original, gifts: { ...original.gifts, beneficiary: "Esempio", iban: "IT60X0542811101000000123456" } };
      ` });
    }) }));

    production = await preview({ preview: { host: "127.0.0.1", port: 0 } });
    const productionBase = `http://127.0.0.1:${production.httpServer.address().port}/`;
    await t.test("production never resolves development identities", async () => withPage(390, async page => {
      await page.getByText("Il modulo non è al momento disponibile. Riprova più tardi.", { exact: true }).waitFor();
      assert.equal(await page.getByText("Andrea Esempio RSVP", { exact: true }).count(), 0);
      assert.equal(await page.getByRole("button", { name: /Rispondi all.invito/ }).isDisabled(), true);
    }, undefined, { base: productionBase }));
    await t.test("production never resolves collective development identities", async () => withPage(390, async page => {
      await page.getByText("Il modulo non è al momento disponibile. Riprova più tardi.", { exact: true }).waitFor();
      assert.equal(await page.getByRole("list", { name: "Destinatari dell’invito", exact: true }).count(), 0);
      assert.equal((await page.locator("#rsvp").innerText()).includes("Esempio RSVP"), false);
    }, "?invito=rsvp-demo-collective", { base: productionBase }));
  } finally {
    await browser?.close();
    await server.close();
    if (production) await new Promise(resolve => production.httpServer.close(resolve));
  }
});
