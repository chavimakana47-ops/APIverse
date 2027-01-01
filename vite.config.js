// Configures Tailwind and forwards development API calls to the local server.
import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/*.sqlite*"],
    },
    proxy: {
      "/shared": "http://127.0.0.1:3030",
      "/api": "http://127.0.0.1:3030",
      "/editor": "http://127.0.0.1:3030",
    },
  },
};
