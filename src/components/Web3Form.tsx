import { createSignal, createUniqueId, onSettled } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import { siteContent } from "~/content/site-content";
import { trackFormError, trackLead } from "~/foundation/metrics";
import {
  CONTACT_COOLDOWN_MS,
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_MESSAGE_MIN_LENGTH,
  CONTACT_MIN_FILL_MS,
  CONTACT_REQUEST_TIMEOUT_MS,
  isWeb3FormsSuccessPayload,
  validateContactSubmission,
  web3formsKey,
} from "~/utils/contact-validation";

const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";

export interface Web3FormProps {
  /** Runtime Web3Forms routing UUID provided by the Cloudflare Worker during SSR. */
  accessKey?: string;
}

export const Web3Form = (props: Web3FormProps = {}) => {
  const fieldId = createUniqueId();
  const [result, setResult] = createSignal("");
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [hasError, setHasError] = createSignal(false);
  const accessKey = () => web3formsKey(props.accessKey);
  let request: AbortController | undefined;
  let disposed = false;
  let mountedAt = 0;
  let lastSubmittedAt = 0;

  onSettled(() => {
    if (!mountedAt) mountedAt = Date.now();
    return () => {
      disposed = true;
      request?.abort();
    };
  });

  const onSubmit = async (
    event: SubmitEvent & { currentTarget: HTMLFormElement },
  ) => {
    event.preventDefault();
    const key = accessKey();
    if (!key || isSubmitting()) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) {
      trackFormError("portfolio_contact", "validation");
      return;
    }

    const rawForm = new FormData(form);
    const validation = validateContactSubmission({
      email: String(rawForm.get("email") ?? ""),
      message: String(rawForm.get("message") ?? ""),
      botcheck: rawForm.get("botcheck") !== null,
    });

    if (!validation.ok) {
      if (validation.reason === "honeypot") {
        setHasError(false);
        setResult("Thanks, your message has been sent.");
        form.reset();
        return;
      }
      trackFormError("portfolio_contact", "validation");
      setHasError(true);
      setResult(validation.error);
      return;
    }

    const now = Date.now();
    if (mountedAt > 0 && now - mountedAt < CONTACT_MIN_FILL_MS) {
      setHasError(true);
      setResult("Please take a moment to review your message before sending.");
      return;
    }
    if (lastSubmittedAt > 0 && now - lastSubmittedAt < CONTACT_COOLDOWN_MS) {
      setHasError(true);
      setResult("Please wait a moment before sending another message.");
      return;
    }

    setIsSubmitting(true);
    setHasError(false);
    setResult("Sending your message…");
    const controller = new AbortController();
    request = controller;
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      CONTACT_REQUEST_TIMEOUT_MS,
    );

    const payload = new FormData();
    payload.set("access_key", key);
    payload.set("email", validation.email);
    payload.set("message", validation.message);

    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "strict-origin-when-cross-origin",
        headers: { Accept: "application/json" },
        body: payload,
        signal: controller.signal,
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok || !isWeb3FormsSuccessPayload(data)) {
        throw new Error("Submission failed");
      }
      if (disposed) return;
      lastSubmittedAt = Date.now();
      trackLead("portfolio_contact");
      setResult("Thanks, your message has been sent.");
      form.reset();
    } catch {
      if (disposed) return;
      trackFormError("portfolio_contact", "network_or_api");
      setHasError(true);
      setResult(
        `Your message could not be sent. Please try again, or email ${siteContent.email}.`,
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (request === controller) request = undefined;
      if (!disposed) setIsSubmitting(false);
    }
  };

  const labelClass =
    "type-label text-black/65 dark:text-white/65";

  const inputClass =
    "w-full border border-black/15 bg-black/[0.02] px-4 py-3 font-sans text-base text-black placeholder-black/45 transition-colors duration-150 hover:border-black/35 focus:border-black focus:bg-white focus:outline-none dark:border-white/15 dark:bg-white/[0.03] dark:text-white dark:placeholder-white/45 dark:hover:border-white/35 dark:focus:border-white dark:focus:bg-transparent";

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      aria-label="Contact Mike Angelo"
      aria-busy={isSubmitting() ? "true" : "false"}
      class="flex w-full flex-col gap-5"
    >
      <input
        type="checkbox"
        name="botcheck"
        class="hidden"
        style={{ display: "none" }}
        tabindex={-1}
        autocomplete="off"
        aria-hidden="true"
      />

      <div class="flex flex-col gap-2">
        <label for={`${fieldId}-email`} class={labelClass}>
          Email
        </label>
        <input
          id={`${fieldId}-email`}
          name="email"
          type="email"
          inputmode="email"
          spellcheck={false}
          maxlength={CONTACT_EMAIL_MAX_LENGTH}
          placeholder="you@company.com"
          autocomplete="email"
          required
          disabled={!accessKey()}
          class={`min-h-12 ${inputClass}`}
        />
      </div>

      <div class="flex flex-col gap-2">
        <label for={`${fieldId}-message`} class={labelClass}>
          Message
        </label>
        <textarea
          id={`${fieldId}-message`}
          name="message"
          minlength={CONTACT_MESSAGE_MIN_LENGTH}
          maxlength={CONTACT_MESSAGE_MAX_LENGTH}
          placeholder="Project, role, or idea…"
          required
          rows="5"
          disabled={!accessKey()}
          class={`block min-h-32 resize-y ${inputClass}`}
        />
      </div>

      <div class="mt-1 flex flex-wrap items-center justify-between gap-4">
        <a
          href={`mailto:${siteContent.email}`}
          class="group inline-flex min-h-11 items-center text-base text-black/75 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/75 dark:hover:text-white"
        >
          <span class="eq-link">{siteContent.email}</span>
        </a>

        <button
          type="submit"
          disabled={!accessKey() || isSubmitting()}
          class="group inline-flex min-h-11 cursor-pointer items-center justify-center gap-2.5 border border-black bg-transparent px-7 text-base font-medium uppercase tracking-[0.08em] text-black transition-colors duration-200 hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-black"
        >
          <span>{isSubmitting() ? "Sending…" : "Send"}</span>
          <ActionIcon
            name="arrow-right"
            size={16}
            class="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1"
          />
        </button>
      </div>

      <p
        role={hasError() ? "alert" : "status"}
        aria-live={hasError() ? "assertive" : "polite"}
        aria-atomic="true"
        class="text-center text-sm text-black/75 dark:text-white/75 empty:hidden"
      >
        {result() ||
          (!accessKey()
            ? `The form isn’t connected in this environment yet. Please email ${siteContent.email}.`
            : "")}
      </p>
    </form>
  );
};

export default Web3Form;
