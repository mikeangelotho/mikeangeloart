import test from "node:test";
import assert from "node:assert/strict";
import {
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_MESSAGE_MAX_LENGTH,
  isWeb3FormsSuccessPayload,
  validateContactSubmission,
  web3formsKey,
} from "../src/utils/contact-validation.ts";

test("web3formsKey accepts only strict UUID routing tokens", () => {
  assert.equal(
    web3formsKey("  123e4567-e89b-12d3-a456-426614174000  "),
    "123e4567-e89b-12d3-a456-426614174000",
  );
  assert.equal(web3formsKey("not-a-uuid"), undefined);
  assert.equal(web3formsKey("123e4567-e89b-12d3-a456-426614174000\n"), "123e4567-e89b-12d3-a456-426614174000");
  assert.equal(web3formsKey("sk_live_secret_token"), undefined);
  assert.equal(web3formsKey(undefined), undefined);
});

test("validateContactSubmission rejects tripped honeypot without leaking errors", () => {
  const result = validateContactSubmission({
    email: "bot@example.com",
    message: "Buy cheap links now",
    botcheck: true,
  });
  assert.deepEqual(result, { ok: false, reason: "honeypot" });
});

test("validateContactSubmission rejects malformed emails, control characters, and oversize values", () => {
  const badEmails = [
    "",
    "   ",
    "not-an-email",
    "user@localhost",
    "user@example.com\r\nBcc:victim@example.com",
    "user\u0000@example.com",
    `${"a".repeat(CONTACT_EMAIL_MAX_LENGTH)}@example.com`,
  ];
  for (const email of badEmails) {
    const result = validateContactSubmission({
      email,
      message: "Hello Mike, interested in working together.",
      botcheck: false,
    });
    assert.equal(result.ok, false, `expected invalid email: ${JSON.stringify(email)}`);
    if (!result.ok) assert.equal(result.reason, "email");
  }
});

test("validateContactSubmission rejects blank, NUL-injected, and oversize messages while trimming valid submissions", () => {
  assert.equal(
    validateContactSubmission({
      email: "jane@studio.com",
      message: "     ",
      botcheck: false,
    }).ok,
    false,
  );
  assert.equal(
    validateContactSubmission({
      email: "jane@studio.com",
      message: "Hello\u0000world",
      botcheck: false,
    }).ok,
    false,
  );
  assert.equal(
    validateContactSubmission({
      email: "jane@studio.com",
      message: "x".repeat(CONTACT_MESSAGE_MAX_LENGTH + 1),
      botcheck: false,
    }).ok,
    false,
  );

  const ok = validateContactSubmission({
    email: "  jane@studio.com  ",
    message: "  Hi Mike,\n\nWould love to chat about a role.  ",
    botcheck: false,
  });
  assert.deepEqual(ok, {
    ok: true,
    email: "jane@studio.com",
    message: "Hi Mike,\n\nWould love to chat about a role.",
  });
});

test("isWeb3FormsSuccessPayload requires an explicit boolean true success field", () => {
  assert.equal(isWeb3FormsSuccessPayload({ success: true }), true);
  assert.equal(isWeb3FormsSuccessPayload({ success: "true" }), false);
  assert.equal(isWeb3FormsSuccessPayload({ success: false }), false);
  assert.equal(isWeb3FormsSuccessPayload(null), false);
  assert.equal(isWeb3FormsSuccessPayload("ok"), false);
});
