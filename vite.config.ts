import path from "path";
import { access, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import viteCompression from "vite-plugin-compression";

const copyHtaccessPlugin = () => {
  let projectRoot = process.cwd();
  let buildOutput = resolve(projectRoot, "dist");

  return {
    name: "copy-root-htaccess",
    apply: "build" as const,
    configResolved(config: { root: string; build: { outDir: string } }) {
      projectRoot = config.root;
      buildOutput = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const src = resolve(projectRoot, ".htaccess");
      try {
        await access(src);
        await copyFile(src, resolve(buildOutput, ".htaccess"));
      } catch {
        // Skip silently if .htaccess is not present in project root
      }
    },
  };
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiUrl = env.VITE_PUBLIC_REACT_APP_BASE_URL_API;

  return {
    plugins: [
      react(),
      tailwindcss(),
      copyHtaccessPlugin(),
      viteCompression({ algorithm: "brotliCompress" }),
      viteCompression({ algorithm: "gzip" }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      // Increase chunk size warning limit
      chunkSizeWarningLimit: 1000,
      // Better chunk splitting strategy
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ["react", "react-dom", "react-router-dom"],
            query: ["@tanstack/react-query"],
            ui: ["lucide-react", "sonner", "framer-motion"],
            forms: ["formik", "yup", "react-hook-form"],
            charts: ["recharts"],
          },
        },
      },
      // Prevent memory issues during build
      minify: "esbuild",
    },
    // Optimize dependencies
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-router-dom",
        "@tanstack/react-query",
      ],
    },
    server: {
      proxy: apiUrl
        ? {
            "/api": {
              target: apiUrl,
              changeOrigin: true,
              secure: false,
              cookieDomainRewrite: "",
            },
            "/storage": {
              target: apiUrl,
              changeOrigin: true,
              secure: false,
            },
          }
        : undefined,
    },
  };
});
