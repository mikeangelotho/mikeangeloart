const WEB3FORMS_UUID_RE =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ASCII_CONTROL_RE = /[\u0000-\u001f\u007f]/;

export const CONTACT_EMAIL_MAX_LENGTH = 254;
export const CONTACT_MESSAGE_MIN_LENGTH = 2;
export const CONTACT_MESSAGE_MAX_LENGTH = 5000;
export const CONTACT_MIN_FILL_MS = 1200;
export const CONTACT_COOLDOWN_MS = 30_000;
export const CONTACT_REQUEST_TIMEOUT_MS = 15_000;

export interface ContactSubmissionInput {
  readonly email: string;
  readonly message: string;
  readonly botcheck: boolean;
}

export type ContactValidationResult =
  | {
      readonly ok: true;
      readonly email: string;
      readonly message: string;
    }
  | {
      readonly ok: false;
      readonly reason: "honeypot";
    }
  | {
      readonly ok: false;
      readonly reason: "email" | "message";
      readonly error: string;
    };

/** Web3Forms access keys are public form routing UUIDs supplied via Worker runtime bindings. */
export function web3formsKey(value: string | undefined): string | undefined {
  const key = value?.trim();
  return key && WEB3FORMS_UUID_RE.test(key) ? key : undefined;
}

export function validateContactSubmission(
  input: ContactSubmissionInput,
): ContactValidationResult {
  if (input.botcheck) {
    return { ok: false, reason: "honeypot" };
  }

  const email = input.email.trim();
  if (
    !email ||
    email.length > CONTACT_EMAIL_MAX_LENGTH ||
    ASCII_CONTROL_RE.test(email) ||
    !EMAIL_RE.test(email)
  ) {
    return {
      ok: false,
      reason: "email",
      error: "Please enter a valid email address.",
    };
  }

  const message = input.message.trim();
  if (
    message.length < CONTACT_MESSAGE_MIN_LENGTH ||
    message.includes("\u0000")
  ) {
    return {
      ok: false,
      reason: "message",
      error: "Please enter a brief message before sending.",
    };
  }

  if (message.length > CONTACT_MESSAGE_MAX_LENGTH) {
    return {
      ok: false,
      reason: "message",
      error: `Please keep your message under ${CONTACT_MESSAGE_MAX_LENGTH.toLocaleString("en-US")} characters.`,
    };
  }

  return { ok: true, email, message };
}

export function isWeb3FormsSuccessPayload(payload: unknown): boolean {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as Record<string, unknown>).success === true
  );
}
