/**
 * Modular, zero-dependency, SSR-safe studio metrics foundation.
 *
 * Fans out clean events to:
 *  - GTM / GA4 / Google Ads via `window.dataLayer` (served first-party via Cloudflare GTG `/metrics`)
 *  - PostHog via `window.posthog?.capture(...)` (automatically when PostHog is active)
 *  - Microsoft Clarity via `window.clarity?.("event" | "set", ...)` (automatically when Clarity is active)
 */

/** @public */
export type MetricValue = string | number | boolean | null | undefined;

/** @public */
export type MetricParams = Record<string, MetricValue>;

interface MetricsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  posthog?: {
    capture?: (event: string, properties?: Record<string, unknown>) => void;
    identify?: (distinctId: string, properties?: Record<string, unknown>) => void;
  };
  clarity?: (...args: unknown[]) => void;
}

const VALID_EVENT_NAME_RE = /^[a-z][a-z0-9_]{0,39}$/;

function sanitizeParams(params?: MetricParams): Record<string, string | number | boolean> {
  if (!params) return {};
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return clean;
}

function getMetricsWindow(): MetricsWindow | undefined {
  if (typeof window === "undefined") return undefined;
  return window as MetricsWindow;
}

/**
 * Pushes a standardized custom event to GTM `dataLayer`, PostHog (if loaded), and Clarity (if loaded).
 * @public
 */
export function trackEvent(event: string, params?: MetricParams): void {
  const win = getMetricsWindow();
  if (!win || !VALID_EVENT_NAME_RE.test(event)) return;

  const clean = sanitizeParams(params);

  win.dataLayer = win.dataLayer || [];
  win.dataLayer.push({ event, ...clean });

  try {
    win.posthog?.capture?.(event, clean);
  } catch {
    // Non-fatal: never interrupt user flows if a third-party runtime throws.
  }

  try {
    win.clarity?.("event", event);
  } catch {
    // Non-fatal.
  }
}

/**
 * Attaches a session-level tag in Microsoft Clarity (if loaded) for filtering heatmaps/replays.
 * @public
 */
export function tagSession(key: string, value: string): void {
  const win = getMetricsWindow();
  if (!win || !key || !value) return;
  try {
    win.clarity?.("set", key, value);
  } catch {
    // Non-fatal.
  }
}

/**
 * Standard lead/inquiry conversion event. Call ONLY after confirmed server/API delivery.
 * @public
 */
export function trackLead(
  formName: string,
  params?: MetricParams,
  options?: { eventName?: string },
): void {
  const eventName = options?.eventName ?? "generate_lead";
  trackEvent(eventName, { form_name: formName, ...params });
  tagSession("lead_form", formName);
}

/**
 * Standard form error diagnostic event (client validation or upstream API failure).
 * @public
 */
export function trackFormError(
  formName: string,
  errorType: "validation" | "network_or_api",
  params?: MetricParams,
): void {
  trackEvent("form_error", { form_name: formName, error_type: errorType, ...params });
}

/**
 * Standard collapsible section / accordion expand event.
 * @public
 */
export function trackSectionExpand(sectionId: string, sectionTitle?: string): void {
  trackEvent("section_expand", { section_id: sectionId, section_title: sectionTitle });
}

/**
 * Standard media/video start event (call once per user-initiated play).
 * @public
 */
export function trackMediaStart(videoTitle: string, params?: MetricParams): void {
  trackEvent("video_start", { video_title: videoTitle, ...params });
}

/**
 * Multi-page SPA virtual pageview emitter.
 * Fires `virtual_page_view` (mapped in GTM to GA4 `page_view`) when `pathname` changes,
 * ignoring query-only filter updates and skipping the initial SSR page load.
 * @public
 */
export function createSpaPageTracker(delayMs = 150): (pathname: string) => void {
  let previousPath = "";
  let timer: ReturnType<typeof setTimeout> | undefined;

  return (pathname: string) => {
    const win = getMetricsWindow();
    if (!win) return;
    if (!previousPath) {
      previousPath = pathname;
      return;
    }
    if (pathname === previousPath) return;
    previousPath = pathname;

    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      trackEvent("virtual_page_view", {
        page_path: pathname,
        page_location: win.location.href,
        page_title: document.title,
      });
    }, delayMs);
  };
}
