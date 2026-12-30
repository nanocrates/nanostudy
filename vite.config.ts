import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-bun";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        tailwindcss(),
        sveltekit({
            adapter: adapter(),

            compilerOptions: {
                experimental: {
                    async: true,
                },
                runes: ({ filename }) =>
                    filename.split(/[/\\]/).includes("node_modules")
                        ? undefined
                        : true,
            },

            experimental: {
                remoteFunctions: true,
            },
        }),
    ],
    ssr: {
        noExternal: ["katex"],
    },
});
