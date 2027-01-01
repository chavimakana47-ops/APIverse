// Starts the built app with an in-memory database for browser tests.
export default {
  testDir: "./tests",
  webServer: {
    command: "node server/server.mjs --prod --test-db",
    url: "http://127.0.0.1:4178",
    timeout: 10000,
  },
};
