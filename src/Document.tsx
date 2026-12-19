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

const GTAG_INIT_SCRIPT = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-WH1W29P097');`;

const GTM_INIT_SCRIPT = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-NXLD3RCS');`;

const GTM_NOSCRIPT_HTML = `<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-NXLD3RCS" height="0" width="0" style="display:none;visibility:hidden"></iframe>`;

export default function Document(props: { children?: JSX.Element }) {
  return (
    <html lang="en" class="dark">
      <head>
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
        <NoHydration>
          <script innerHTML={THEME_INIT_SCRIPT} />
          <script
            async
            src="https://www.googletagmanager.com/gtag/js?id=G-WH1W29P097"
          />
          <script innerHTML={GTAG_INIT_SCRIPT} />
          <script innerHTML={GTM_INIT_SCRIPT} />
        </NoHydration>
        <HydrationScript />
      </head>
      <body>
        <NoHydration>
          <noscript innerHTML={GTM_NOSCRIPT_HTML} />
        </NoHydration>
        <div id="app">{props.children}</div>
      </body>
    </html>
  );
}
