// electron.vite.config.ts
import { resolve } from "path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
var electron_vite_config_default = defineConfig({
  main: {},
  preload: {},
  renderer: {
    resolve: {
      alias: {
        "@renderer": resolve("src/renderer/src")
      }
    },
    css: {
      // PostCSS config at desktop/postcss.config.js is picked up automatically.
      // tailwindcss + autoprefixer are configured there.
      postcss: resolve("postcss.config.js")
    },
    plugins: [react()]
  }
});
export {
  electron_vite_config_default as default
};
