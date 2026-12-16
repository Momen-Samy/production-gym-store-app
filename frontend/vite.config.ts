import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const backendUrl = process.env.BACKEND_URL || "http://localhost:3000";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    noExternal: ["@hugeicons/core-free-icons"],
  },
  server: {
    proxy: {
      "/api": { target: backendUrl, changeOrigin: false },
    },
    warmup: {
      clientFiles: [
        "./app/root.tsx",
        "./app/routes/store/layout.tsx",
        "./app/routes/store/home.tsx",
      ],
      ssrFiles: ["./app/root.tsx", "./app/routes/store/layout.tsx", "./app/routes/store/home.tsx"],
    },
  },
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react-router",
      "@hugeicons/react",
      "@hugeicons/core-free-icons",
      "class-variance-authority",
      "cn",
      "zod",
      "better-auth/react",
      "better-auth/client/plugins",
    ],
  },
});
