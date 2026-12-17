import { Match, Switch } from "solid-js";
import { siteContent } from "~/content/site-content";

export default function Icon(props: {
  name: string;
  height: number;
  width: number;
  class?: string;
}) {
  return (
    <Switch>
      <Match when={props.name === "github"}>
        <a
          href={siteContent.github}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View Mike Angelo's GitHub profile (opens in a new tab)"
          class={`inline-flex min-h-11 min-w-11 items-center justify-center transition-colors duration-200 hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:hover:bg-white dark:hover:text-black ${props.class ?? ""}`}
        >
          <svg
            aria-hidden="true"
            class="octicon octicon-mark-github inline-block shrink-0"
            viewBox="0 0 24 24"
            width={props.width}
            height={props.height}
            fill="currentColor"
          >
            <path d="M12 1C5.923 1 1 5.923 1 12c0 4.867 3.149 8.979 7.521 10.436.55.096.756-.233.756-.522 0-.262-.013-1.128-.013-2.049-2.764.509-3.479-.674-3.699-1.292-.124-.317-.66-1.293-1.127-1.554-.385-.207-.936-.715-.014-.729.866-.014 1.485.797 1.691 1.128.99 1.663 2.571 1.196 3.204.907.096-.715.385-1.196.701-1.471-2.448-.275-5.005-1.224-5.005-5.432 0-1.196.426-2.186 1.128-2.956-.111-.275-.496-1.402.11-2.915 0 0 .921-.288 3.024 1.128a10.193 10.193 0 0 1 2.75-.371c.936 0 1.871.123 2.75.371 2.104-1.43 3.025-1.128 3.025-1.128.605 1.513.221 2.64.111 2.915.701.77 1.127 1.747 1.127 2.956 0 4.222-2.571 5.157-5.019 5.432.399.344.743 1.004.743 2.035 0 1.471-.014 2.654-.014 3.025 0 .289.206.632.756.522C19.851 20.979 23 16.854 23 12c0-6.077-4.922-11-11-11Z" />
          </svg>
        </a>
      </Match>
      <Match when={props.name === "linkedin"}>
        <a
          href={siteContent.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View Mike Angelo's LinkedIn profile (opens in a new tab)"
          class={`inline-flex min-h-11 min-w-11 items-center justify-center transition-colors duration-200 hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:hover:bg-white dark:hover:text-black ${props.class ?? ""}`}
        >
          <svg
            aria-hidden="true"
            class="inline-block shrink-0"
            viewBox="-1.5 -1.5 27 27"
            width={props.width}
            height={props.height}
            fill="currentColor"
          >
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
          </svg>
        </a>
      </Match>
      <Match when={props.name === "terminal"}>
        <svg
          aria-hidden="true"
          width={props.width}
          height={props.height}
          viewBox={`0 0 ${props.width} ${props.height}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M5 2L10 25"
            stroke="currentColor"
            stroke-width="5"
            stroke-linecap="square"
          />
          <path
            d="M15 2L20 25"
            stroke="currentColor"
            stroke-width="5"
            stroke-linecap="square"
          />
        </svg>
      </Match>
      <Match when={props.name === "close"}>
        <svg
          aria-hidden="true"
          width={props.width}
          height={props.height}
          viewBox={`0 0 ${props.width} ${props.height}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M6 6L18 18M18 6L6 18"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </Match>
      <Match when={props.name === "external"}>
        <svg
          aria-hidden="true"
          width={props.width}
          height={props.height}
          viewBox={`0 0 ${props.width} ${props.height}`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M7 17L17 7M17 7H7M17 7V17"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </Match>
    </Switch>
  );
}
