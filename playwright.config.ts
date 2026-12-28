import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 65000,
  expect: { timeout: 12000 },
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:4218",
    locale: "ru-RU",
    viewport: { width: 1280, height: 940 },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4218 --strictPort",
    url: "http://127.0.0.1:4218",
    reuseExistingServer: !process.env.CI,
  },
});
