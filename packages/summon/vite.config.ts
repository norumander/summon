import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: {
			"@": resolve(__dirname, "src"),
		},
	},
	build: {
		target: "es2022",
		rollupOptions: {
			output: {
				manualChunks: {
					pixi: ["pixi.js"],
					gsap: ["gsap"],
					react: ["react", "react-dom"],
				},
			},
		},
	},
	server: {
		cors: true,
		proxy: {
			"/api": {
				target: `http://localhost:${process.env.API_PORT ?? "3001"}`,
				changeOrigin: true,
			},
		},
	},
});
