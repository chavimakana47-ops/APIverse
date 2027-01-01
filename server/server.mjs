// Starts local development or serves the built app with a local or in-memory database.
import { createApp } from "./api.mjs";
import { fileURLToPath } from "node:url";
const testing = process.argv.includes("--test-db");
const app = createApp(testing ? ":memory:" : "apify.sqlite");
if (process.argv.includes("--prod")) {
  await app.register((await import("@fastify/static")).default, {
    root: fileURLToPath(new URL("../dist/", import.meta.url)),
  });
}
console.log(
  await app.listen({ host: "127.0.0.1", port: testing ? 4178 : 3030 }),
);
if (!process.argv.includes("--prod")) {
  const server = await (await import("vite")).createServer();
  await server.listen();
  server.printUrls();
}
