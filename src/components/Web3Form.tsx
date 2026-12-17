import { createSignal, createUniqueId, onSettled, Show } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import { siteContent } from "~/content/site-content";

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
  const accessKey = () => props.accessKey?.trim() || undefined;
  let request: AbortController | undefined;
  let disposed = false;

  onSettled(() => () => {
    disposed = true;
    request?.abort();
  });

  const onSubmit = async (
    event: SubmitEvent & { currentTarget: HTMLFormElement },
  ) => {
    event.preventDefault();
    const key = accessKey();
    if (!key || isSubmitting()) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    setIsSubmitting(true);
    setHasError(false);
    setResult("Sending your message…");
    request = new AbortController();
    const formData = new FormData(form);
    formData.set("access_key", key);

    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: "POST",
        credentials: "omit",
        headers: { Accept: "application/json" },
        body: formData,
        signal: request.signal,
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error("Submission failed");
      if (disposed) return;
      setResult("Thanks — your message has been sent.");
      form.reset();
    } catch {
      if (disposed) return;
      setHasError(true);
      setResult(
        `Your message could not be sent. Please try again, or email ${siteContent.email}.`,
      );
    } finally {
      if (!disposed) setIsSubmitting(false);
    }
  };

  const labelClass =
    "type-label text-black/65 dark:text-white/65";

  const inputClass =
    "w-full border border-black/15 bg-black/[0.02] px-4 py-3 font-sans text-base text-black placeholder-black/45 transition-colors duration-150 hover:border-black/35 focus:border-black focus:bg-white focus:outline-none dark:border-white/15 dark:bg-white/[0.03] dark:text-white dark:placeholder-white/45 dark:hover:border-white/35 dark:focus:border-white dark:focus:bg-transparent";

  return (
    <form
      action={WEB3FORMS_ENDPOINT}
      method="post"
      onSubmit={onSubmit}
      aria-label="Contact Mike Angelo"
      aria-busy={isSubmitting() ? "true" : "false"}
      class="flex w-full flex-col gap-5"
    >
      <Show when={accessKey()}>
        {(key) => <input type="hidden" name="access_key" value={key()} />}
      </Show>

      <input
        type="checkbox"
        name="botcheck"
        class="hidden"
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
          class="group inline-flex min-h-11 cursor-pointer items-center justify-center gap-2.5 border border-black bg-transparent px-7 text-base font-medium uppercase tracking-[0.08em] text-black transition-colors duration-200 hover:bg-black hover:text-white disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-black"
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
