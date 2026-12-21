import { query } from "@solidjs/router";
import { web3formsKey } from "./contact-validation";

export { web3formsKey };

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
