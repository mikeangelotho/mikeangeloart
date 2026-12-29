import { NoHydration } from "solid-js";
import { HydrationScript, type JSX } from "@solidjs/web";

const THEME_INIT_SCRIPT = `(function () {
  var saved;
  try { saved = localStorage.getItem('portfolio-theme'); } catch (_) {}
  var dark = saved !== 'light';
  document.documentElement.classList.toggle('dark', dark);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#000000' : '#fafafa');
})();`;

export default function Document(props: { children?: JSX.Element }) {
  return (
    <html lang="en" class="dark">
      <head>
        <NoHydration>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="color-scheme" content="dark light" />
          <meta name="theme-color" content="#000000" />
          <meta name="apple-mobile-web-app-title" content="Mike Angelo" />
          <title>Mike Angelo | Creative Technologist &amp; Art Director</title>
          <link rel="manifest" href="/site.webmanifest" />
          <link rel="describedby" href="/llms.txt" type="text/plain" />
          <link
            rel="preconnect"
            href="https://cdn.mikeangelo.art"
            crossorigin="anonymous"
          />
          <link rel="dns-prefetch" href="https://video.gumlet.io" />
          <link
            rel="preload"
            href="/fonts/GeistPixel-Square.woff2"
            as="font"
            type="font/woff2"
            crossorigin="anonymous"
          />
          <link
            rel="preload"
            href="/fonts/GeistMono-Variable.woff2"
            as="font"
            type="font/woff2"
            crossorigin="anonymous"
          />
          <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
          <link
            rel="icon"
            href="/favicon-32x32.png"
            sizes="32x32"
            type="image/png"
          />
          <link rel="icon" href="/favicon.ico" sizes="any" />
          <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
          <script innerHTML={THEME_INIT_SCRIPT} />
          <HydrationScript />
        </NoHydration>
      </head>
      <body>
        <div id="app">{props.children}</div>
      </body>
    </html>
  );
}
