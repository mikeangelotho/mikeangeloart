import handler from "virtual:solid-ssr-handler";
import { runWithWorkerEnv, type WorkerEnv } from "./server/worker-env";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
};

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const response = await runWithWorkerEnv(env, () => handler.fetch(request));
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (!headers.has(name)) headers.set(name, value);
    }
    if (
      request.url.startsWith("https://") &&
      !headers.has("Strict-Transport-Security")
    ) {
      headers.set("Strict-Transport-Security", "max-age=31536000");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
