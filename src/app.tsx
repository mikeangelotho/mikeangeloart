import { useLocation } from "@solidjs/router";
import { createEffect, Errored, Loading, Show, onSettled } from "solid-js";
import { Title } from "@solidjs/meta";
import type { JSX } from "@solidjs/web";
import "./app.css";
import { Router } from "./router";
import Navbar from "./layout/Navbar";
import Footer from "./layout/Footer";
import LenisProvider from "./components/LenisProvider";
import PageError from "./components/PageError";
import { attachEqLinkLight } from "./utils/eq-link-light";
import { createSpaPageTracker } from "./foundation/metrics";

function AppShell(props: { children?: JSX.Element }) {
  const location = useLocation();
  const trackPage = createSpaPageTracker(200);

  createEffect(
    () => location.pathname,
    (pathname) => {
      trackPage(pathname);
    },
  );

  return (
    <LenisProvider>
      <a href="#main-content" class="skip-link">
        Skip to main content
      </a>
      <Navbar />
      <div
        class={[
          "relative min-h-dvh",
          { "has-global-footer": location.pathname !== "/about" },
        ]}
      >
        <Errored fallback={(_, reset) => <PageError reset={reset} />}>
          <Loading
            fallback={
              <main
                id="main-content"
                class="min-h-[70vh] px-6 pt-36 text-black dark:text-white"
                aria-busy="true"
              >
                <p role="status">Loading…</p>
              </main>
            }
          >
            {props.children}
          </Loading>
        </Errored>
        <Show when={location.pathname !== "/about"}>
          <Footer />
        </Show>
      </div>
    </LenisProvider>
  );
}

export default function App() {
  onSettled(() => attachEqLinkLight());

  return (
    <>
      <Title>Mike Angelo | Creative Technologist &amp; Art Director</Title>
      <Router>{(props) => <AppShell>{props.children}</AppShell>}</Router>
    </>
  );
}
