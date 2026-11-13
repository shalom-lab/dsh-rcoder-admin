import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { copyFileSync } from "node:fs";

export default defineConfig({
  base: "/dsh-rcoder-admin/",
  plugins: [
    react(),
    {
      name: "pages-entrypoints",
      closeBundle() {
        copyFileSync("dist/index.html", "dist/404.html");
        copyFileSync("dist/index.html", "dist/admin.html");
      },
    },
  ],
});
