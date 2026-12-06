import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";

type Route = { src?: string; headers?: Record<string, string> };
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as {
  services: { frontend: { routes: Route[] } };
};
const pageHeaders = vercel.services.frontend.routes.find(
  (route) => route.src === "/(.*)" && route.headers,
)?.headers;

// Em desenvolvimento, /api e /up vão para o Rails na porta 3000, como a Vercel faz em
// produção (rewrites do vercel.json).
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset({ panicThreshold: "all_errors" })] })],
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    ),
  },
  build: {
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
    rolldownOptions: { checks: { bundlerTimings: false } },
  },
  preview: { headers: pageHeaders },
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/up": "http://localhost:3000",
    },
  },
});
