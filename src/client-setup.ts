const PRELOAD_RETRY_KEY = "ma:preload-retry";

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    try {
      const target = window.location.pathname + window.location.search;
      if (sessionStorage.getItem(PRELOAD_RETRY_KEY) === target) return;
      sessionStorage.setItem(PRELOAD_RETRY_KEY, target);
      event.preventDefault();
      window.location.reload();
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
  });

  window.addEventListener(
    "load",
    () => {
      try {
        sessionStorage.removeItem(PRELOAD_RETRY_KEY);
      } catch {
        // Ignore storage errors.
      }
    },
    { once: true },
  );
}
