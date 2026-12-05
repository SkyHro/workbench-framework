import { defineConfig } from "vite";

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
  server: {
    proxy: {
      "/api": "http://127.0.0.1:4180",
    },
  },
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
