import { defineConfig } from "vite";

// Radix ships this directive for React Server Components. Every module
// in the Electron renderer already runs on the client.
const clientDirectiveLine = /^(?:"use client"|'use client');[ \t]*(?=\r?\n|$)/;
const reactPackages = new Set(["react", "react-dom", "scheduler"]);
const arcoDeps = new Set([
  "lodash",
  "dayjs",
  "resize-observer-polyfill",
  "react-transition-group",
  "react-focus-lock",
  "focus-lock",
]);

function packageNameOf(id: string): string {
  const match = id.match(/.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//);
  return match ? match[1] : "";
}

export default defineConfig({
  plugins: [{
    name: "strip-client-directive",
    apply: "build",
    applyToEnvironment: environment => environment.config.consumer === "client",
    transform: {
      filter: {
        id: /\/node_modules\/@radix-ui\/[^/]+\/dist\/.*\.(?:js|mjs)$/,
        code: clientDirectiveLine,
      },
      handler(code) {
        return { code: code.replace(clientDirectiveLine, ""), map: null };
      },
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          const pkg = packageNameOf(id);
          if (reactPackages.has(pkg)) return "react-vendor";
          if (id.includes("@arco-design/web-react/icon")) return "arco-icons";
          if (id.includes("@arco-design/web-react/es/locale")) return "arco-locale";
          if (pkg === "@arco-design/web-react") return "arco-vendor";
          if (arcoDeps.has(pkg)) return "arco-deps";
          if (pkg === "react-markdown" || pkg === "remark-gfm") {
            return "markdown-vendor";
          }
          if (pkg === "lucide-react") return "icons-vendor";
          return undefined;
        },
      },
    },
  },
});
