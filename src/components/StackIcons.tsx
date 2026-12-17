import { For, Show } from "solid-js";
import { BRAND_ICONS, type BrandIconSpec } from "./stack-icon-data";

function resolveBrandIcon(tech: string): BrandIconSpec | undefined {
  const key = tech.trim().toLowerCase();
  if (key.includes("solid")) return BRAND_ICONS["solid"];
  if (key === "typescript") return BRAND_ICONS["typescript"];
  if (key === "vite") return BRAND_ICONS["vite"];
  if (key.includes("workers")) return BRAND_ICONS["cloudflare-workers"];
  if (key === "d1" || key.includes("cloudflare d1")) return BRAND_ICONS["cloudflare-d1"];
  if (key === "r2" || key.includes("cloudflare r2")) return BRAND_ICONS["cloudflare-r2"];
  if (key.includes("durable")) return BRAND_ICONS["cloudflare-durable-objects"];
  if (key === "rust") return BRAND_ICONS["rust"];
  if (key === "mcp" || key.includes("model context protocol")) return BRAND_ICONS["mcp"];
  if (key.includes("hugging face") || key.includes("huggingface")) return BRAND_ICONS["huggingface"];
  if (key.includes("vulkan")) return BRAND_ICONS["vulkan"];
  if (key.includes("nvidia") || key.includes("cuda")) return BRAND_ICONS["nvidia"];
  if (key.includes("markdown")) return BRAND_ICONS["markdown"];
  if (key.includes("s3")) return BRAND_ICONS["s3"];
  if (key.includes("tailwind")) return BRAND_ICONS["tailwindcss"];
  if (key.includes("opengl")) return BRAND_ICONS["opengl"];
  if (key.includes("windows") || key.includes("wasapi")) return BRAND_ICONS["windows"];
  return undefined;
}

export default function StackIcons(props: {
  items: readonly string[];
  label?: string;
  class?: string;
}) {
  return (
    <ul
      aria-label={props.label || "Technology stack"}
      class={`flex flex-wrap items-center gap-3 ${props.class || ""}`}
    >
      <For each={props.items}>
        {(tech) => {
          const spec = () => resolveBrandIcon(tech);
          return (
            <li
              title={tech}
              class="relative inline-flex items-center text-black/65 transition-colors hover:text-black dark:text-white/65 dark:hover:text-white"
            >
              <Show
                when={spec()}
                fallback={
                  <span class="type-label leading-none text-current">
                    {tech}
                  </span>
                }
              >
                {(icon) => (
                  <>
                    <svg
                      aria-hidden="true"
                      {...{ focusable: "false" }}
                      width="17"
                      height="17"
                      viewBox={icon().viewBox}
                      fill="currentColor"
                      class="inline-block shrink-0"
                    >
                      <For each={icon().paths}>
                        {(p) => (
                          <path
                            d={p.d}
                            fill-rule={p.fillRule}
                            clip-rule={p.clipRule}
                          />
                        )}
                      </For>
                    </svg>
                    <span class="sr-only">{tech}</span>
                  </>
                )}
              </Show>
            </li>
          );
        }}
      </For>
    </ul>
  );
}
