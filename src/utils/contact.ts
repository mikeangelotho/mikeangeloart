import { query } from "@solidjs/router";

const WEB3FORMS_UUID_RE =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

/** Web3Forms access keys are public form routing UUIDs supplied via Worker runtime bindings. */
export function web3formsKey(value: string | undefined): string | undefined {
  const key = value?.trim();
  return key && WEB3FORMS_UUID_RE.test(key) ? key : undefined;
}

export const fetchContactAccessKey = query(async (): Promise<string | null> => {
  "use server";
  const { currentWorkerEnv } = await import("~/server/worker-env");
  const bound = currentWorkerEnv()?.WEB3FORMS_ACCESS_KEY;
  if (bound !== undefined) {
    return web3formsKey(bound) ?? null;
  }
  if (!import.meta.env.PROD && typeof process !== "undefined") {
    return web3formsKey(process.env.WEB3FORMS_ACCESS_KEY) ?? null;
  }
  return null;
}, "contact-access-key");
