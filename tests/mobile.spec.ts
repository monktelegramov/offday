import { test, devices, expect, chromium, webkit } from "@playwright/test";
for (const [engine, device] of [
  [chromium, "Pixel 7"],
  [webkit, "iPhone 14"],
] as const) {
  test("mobile profile " + device + " offline unlock", async () => {
    const b = await engine.launch();
    try {
      const context = await b.newContext({
        ...devices[device],
        locale: "ru-RU",
      });
      const p = await context.newPage();
      p.on("pageerror", (e) => console.log(e.message.slice(0, 200)));
      await p.goto("http://127.0.0.1:4218/");
      const click = async (name: string) =>
        p.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
      await click("Открыть билет");
      await expect(p.locator(".preview img")).toBeVisible();
      await click("Закрыть");
      await p.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
        null,
        { timeout: 15000 },
      );
      await click("Добавить");
      const pass = "mock mobile passphrase";
      await p.locator("[name=pass]").fill(pass);
      await p.locator("[name=again]").fill(pass);
      await click("Создать хранилище");
      await expect(p.locator("input[type=file]")).toHaveCount(1);
      await p
        .locator("input[type=file]")
        .setInputFiles("public/vendor/demo.png");
      await p.locator(".preview img").waitFor({ timeout: 8000 });
      await p.getByText("Проверил содержимое", { exact: false }).check();
      await click("Сохранить");
      await expect(p.getByText("Сохранено на устройстве")).toBeVisible();
      await context.setOffline(true);
      await p.reload();
      await click("Открыть хранилище");
      await p.locator("[name=pass]").fill(pass);
      await click("Разблокировать");
      await p.locator(".eventOpen").click({ timeout: 8000 });
      await expect(p.locator(".preview img")).toBeVisible();
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
        devices[device].viewport.width,
      );
    } finally {
      await b.close();
    }
  });
}
