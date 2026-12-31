import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
    {
      // 本地开发时也让隐藏入口 /love/ 指向仓库里的表白页
      name: "serve-love-page",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = (req.url || "").split("?")[0];
          if (url === "/love" || url.startsWith("/love/")) {
            try {
              res.setHeader("Content-Type", "text/html; charset=utf-8");
              res.end(fs.readFileSync(path.resolve(__dirname, "../love/index.html"), "utf8"));
            } catch {
              next();
            }
            return;
          }
          next();
        });
      },
    },
  ],
  server: {
    host: "0.0.0.0",
    // 允许在预览域名下访问本地开发服务器
    allowedHosts: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
