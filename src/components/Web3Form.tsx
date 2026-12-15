import { createSignal, createUniqueId, onCleanup } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import { siteContent } from "~/content/site-content";

export const Web3Form = () => {
  const fieldId = createUniqueId();
  const [result, setResult] = createSignal("");
  const [isSubmitting, setIsSubmitting] = createSignal(false);
  const [hasError, setHasError] = createSignal(false);
  let request: AbortController | undefined;
  let disposed = false;

  onCleanup(() => {
    disposed = true;
    request?.abort();
  });

  const onSubmit = async (
    event: SubmitEvent & { currentTarget: HTMLFormElement },
  ) => {
    event.preventDefault();
    if (isSubmitting()) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    setIsSubmitting(true);
    setHasError(false);
    setResult("Sending your message…");
    request = new AbortController();
    const formData = new FormData(form);
    formData.append("access_key", "33167a9e-992e-4a3e-af3b-96ab4976a6b3");

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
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

  const fieldRowClass =
    "border-l-2 border-l-transparent transition-colors duration-150 hover:bg-black/[0.03] focus-within:border-l-black focus-within:bg-black/[0.02] dark:hover:bg-white/[0.04] dark:focus-within:border-l-white dark:focus-within:bg-white/[0.03]";

  const fieldLabelClass =
    "block px-4 pt-3 font-mono text-[0.8125rem] tracking-[0.12em] uppercase text-black/55 dark:text-white/55 sm:px-5";

  const fieldInputClass =
    "w-full bg-transparent px-4 pt-1 pb-3 font-sans text-base text-black placeholder-black/55 focus:outline-none dark:text-white dark:placeholder-white/50 sm:px-5";

  return (
    <form
      onSubmit={onSubmit}
      aria-label="Contact Mike Angelo"
      aria-busy={isSubmitting()}
      class="w-full"
    >
      <div class="w-full border border-black/15 bg-white/85 backdrop-blur-md transition-colors duration-200 hover:border-black/30 dark:border-white/15 dark:bg-black/80 dark:hover:border-white/30">
        {/* Window-style header bar matching AboutWindow & site architectural chrome */}
        <div class="flex items-center justify-between gap-3 border-b border-black/15 px-4 py-2.5 dark:border-white/15 sm:px-5">
          <span class="inline-flex items-center gap-2 font-mono text-[0.8125rem] tracking-[0.12em] uppercase text-black/70 dark:text-white/70">
            <span aria-hidden="true" class="inline-block h-1.5 w-1.5 bg-current opacity-70" />
            Direct Message
          </span>
          <span class="font-mono text-[0.8125rem] tracking-[0.12em] uppercase text-black/50 dark:text-white/50">
            NYC · NJ · Remote
          </span>
        </div>

        {/* Hairline-divided form fields */}
        <div class="flex flex-col divide-y divide-black/15 dark:divide-white/15">
          <div class={fieldRowClass}>
            <label for={`${fieldId}-email`} class={fieldLabelClass}>
              01 / Email
            </label>
            <input
              id={`${fieldId}-email`}
              name="email"
              type="email"
              placeholder="you@company.com"
              autocomplete="email"
              required
              class={`min-h-11 ${fieldInputClass}`}
            />
          </div>

          <div class={fieldRowClass}>
            <label for={`${fieldId}-message`} class={fieldLabelClass}>
              02 / Message
            </label>
            <textarea
              id={`${fieldId}-message`}
              name="message"
              placeholder="Role, project, or idea…"
              required
              rows="4"
              class={`block min-h-28 resize-none ${fieldInputClass}`}
            />
          </div>
        </div>

        {/* Action footer: direct email link + crisp inverted send button */}
        <div class="flex flex-wrap items-stretch justify-between border-t border-black/15 dark:border-white/15">
          <a
            href={`mailto:${siteContent.email}`}
            class="group inline-flex min-h-11 min-w-0 flex-1 items-center px-4 text-base text-black/70 transition-colors hover:text-black focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-black dark:text-white/70 dark:hover:text-white dark:focus-visible:outline-white sm:px-5"
          >
            <span class="eq-link truncate">{siteContent.email}</span>
          </a>

          <button
            type="submit"
            disabled={isSubmitting()}
            class="group inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 border-l border-black/15 bg-black px-5 text-base font-medium tracking-[0.1em] uppercase text-white transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white dark:border-white/15 dark:bg-white dark:text-black dark:focus-visible:outline-black sm:px-6"
          >
            <span>{isSubmitting() ? "Sending…" : "Send"}</span>
            <ActionIcon
              name="send"
              size={16}
              class="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </button>
        </div>
      </div>

      <p
        role={hasError() ? "alert" : "status"}
        aria-live={hasError() ? "assertive" : "polite"}
        aria-atomic="true"
        class="mt-3 text-center text-sm text-black/75 dark:text-white/75 empty:hidden"
      >
        {result()}
      </p>
    </form>
  );
};

export default Web3Form;
