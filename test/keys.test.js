import test from "node:test";
import assert from "node:assert/strict";
import { problems } from "../scripts/check-keys.mjs";
const good = { CLOUDFLARE_API_TOKEN: "a".repeat(40), CLOUDFLARE_ACCOUNT_ID: "0f".repeat(16), APP_PASSCODE: "three little words", SHOPIFY_CLIENT_ID: "b".repeat(32), SHOPIFY_CLIENT_SECRET: "shpss_" + "c".repeat(32) };
test("good keys pass, stray line ends are fine", () => assert.deepEqual(problems({ ...good, CLOUDFLARE_API_TOKEN: good.CLOUDFLARE_API_TOKEN + "\n" }), []));
test("bad keys are named but never shown", () => { const secret = "curl x \\\n -H y"; const p = problems({ ...good, CLOUDFLARE_API_TOKEN: secret, CLOUDFLARE_ACCOUNT_ID: "dash/abc", APP_PASSCODE: "" });
  assert.equal(p.length, 3); assert.ok(!p.join().includes("curl") && !p.join().includes("dash/abc")); });
