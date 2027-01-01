import { defineConfig } from "vite";
import { studio } from "./server/studio.ts";

export default defineConfig({ plugins: [studio()], server: { port: 5180, strictPort: true }, clearScreen: false });
