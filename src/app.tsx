import { Router, useLocation } from "@solidjs/router";
import { FileRoutes } from "@solidjs/start/router";
import { ErrorBoundary, Show, Suspense, onCleanup, onMount } from "solid-js";
import { MetaProvider, Title } from "@solidjs/meta";
import "./app.css";
import Navbar from "./layout/Navbar";
import Footer from "./layout/Footer";
import LenisProvider from "./components/LenisProvider";
import PageError from "./components/PageError";
import { attachEqLinkLight } from "./utils/eq-link-light";

export default function App() {
  onMount(() => {
    const detachEqLight = attachEqLinkLight();
    onCleanup(detachEqLight);
  });

  return (
    <MetaProvider>
      <Title>Mike Angelo | Creative Technologist &amp; Art Director</Title>
      <Router
        root={(props) => {
          const location = useLocation();

          return (
            <>
              <LenisProvider>
                <a href="#main-content" class="skip-link">
                  Skip to main content
                </a>
                <Navbar />
                <div
                  class="relative min-h-dvh"
                  classList={{ "has-global-footer": location.pathname !== "/about" }}
                >
                  <ErrorBoundary fallback={(_, reset) => <PageError reset={reset} />}>
                    <Suspense fallback={<main id="main-content" class="min-h-[70vh] px-6 pt-36 text-black dark:text-white" aria-busy="true"><p role="status">Loading…</p></main>}>
                      {props.children}
                    </Suspense>
                  </ErrorBoundary>
                  <Show when={location.pathname !== "/about"}>
                    <Footer />
                  </Show>
                </div>
              </LenisProvider>

            </>
          );
        }}
      >
        <FileRoutes />
      </Router>
    </MetaProvider>
  );
}
