import { createSignal, onSettled } from "solid-js";
import ActionIcon from "~/components/ActionIcon";

export default function ThemeToggle(props: {
  onClick?: () => void;
  showLabel?: boolean;
  class?: string;
}) {
  const [darkMode, setDarkMode] = createSignal(true);

  onSettled(() => {
    const root = document.documentElement;
    const syncThemeColor = (dark: boolean) => {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", dark ? "#000000" : "#fafafa");
    };
    const syncTheme = () => {
      const dark = root.classList.contains("dark");
      setDarkMode(dark);
      syncThemeColor(dark);
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "portfolio-theme" && (event.newValue === "light" || event.newValue === "dark")) {
        root.classList.toggle("dark", event.newValue === "dark");
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", handleStorage);
    };
  });

  const clickHandler = () => {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    setDarkMode(nextDark);
    try {
      localStorage.setItem("portfolio-theme", nextDark ? "dark" : "light");
    } catch {
      // The selected theme still works when browser storage is unavailable.
    }
    props.onClick?.();
  };

  return (
    <button
      type="button"
      class={`cursor-pointer select-none bg-transparent min-h-11 min-w-11 inline-flex items-center justify-center gap-2.5 text-black transition-colors duration-200 hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white dark:hover:bg-white dark:hover:text-black ${
        props.class ? props.class : "border-none"
      }`}
      onClick={clickHandler}
      aria-label={`Switch to ${darkMode() ? "light" : "dark"} mode`}
      aria-pressed={darkMode() ? "true" : "false"}
    >
      <ActionIcon name={darkMode() ? "sun" : "moon"} size={props.showLabel ? 18 : 20} />
      {props.showLabel && (
        <span class="type-label leading-none">
          {darkMode() ? "Light" : "Dark"}
        </span>
      )}
    </button>
  );
}
