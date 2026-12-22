import assert from "node:assert/strict";
import test from "node:test";
import { buildInvitationUrl, buildWhatsAppMessage, buildWhatsAppUrl } from "./sharing.ts";

test("builds shareable query links at root or a deployment subdirectory, without administrative or personal data", () => {
  assert.equal(buildInvitationUrl("https://example.test/", "demo-1"), "https://example.test/?invito=demo-1");
  assert.equal(buildInvitationUrl("https://example.test/nozze/?old=yes#rsvp", "demo-12"), "https://example.test/nozze/?invito=demo-12");
  assert.equal(buildInvitationUrl("http://192.168.1.5:5173/", "demo-3"), "http://192.168.1.5:5173/?invito=demo-3");
  assert.throws(() => buildInvitationUrl("javascript:alert(1)", "demo-1"));
  assert.throws(() => buildInvitationUrl("https://example.test/", "guest-name"));
});

test("custom WhatsApp messages always include configured couple names and the appropriate link without a phone number", () => {
  const config = { publicBaseUrl: "https://example.test/", coupleNames: "Ada e Lia", initialIntroduction: "Ciao!" };
  const url = buildInvitationUrl(config.publicBaseUrl, "demo-5");
  const message = buildWhatsAppMessage(config, "  Vi aspettiamo! ♥\nUn abbraccio & a presto.  ", url);
  assert.equal(message, `Vi aspettiamo! ♥\nUn abbraccio & a presto.\n\nAda e Lia\n\n${url}`);
  const whatsapp = new URL(buildWhatsAppUrl(message));
  assert.equal(whatsapp.origin, "https://wa.me");
  assert.deepEqual([...whatsapp.searchParams], [["text", message]]);
  assert.equal(whatsapp.pathname, "/");
  assert.equal(buildWhatsAppMessage(config, "", url), `Ada e Lia\n\n${url}`);
});
