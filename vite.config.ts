import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  resolve: {
    alias: {
      "~": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [
    tailwindcss(),
    solid({
      start: {
        app: "./src/app.tsx",
        document: "./src/Document.tsx",
        clientSetup: "./src/client-setup.ts",
      },
      ssr: true,
      serverFunctions: true,
    }),
    cloudflare({
      viteEnvironment: { name: "ssr" },
    }),
  ],
  server: {
    allowedHosts: [".ts.net"],
  },
});
