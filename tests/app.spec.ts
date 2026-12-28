import { test, expect, type Page } from "@playwright/test";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFileSync } from "node:fs";
const pass = "training phrase 123";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function ready(p: Page) {
  p.on("pageerror", (err) => console.error(err.message.slice(0, 200)));
  p.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text().slice(0, 160));
  });
  await p.goto("/");
  await button(p, "Проверить").waitFor();
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
}
async function create(p: Page) {
  await button(p, "Добавить").click();
  await p.locator("[name=pass]").fill(pass);
  await p.locator("[name=again]").fill(pass);
  await button(p, "Создать хранилище").click();
  await p.getByLabel("Импортировать файл").waitFor();
}
async function save(p: Page) {
  await p.getByText("Проверил содержимое", { exact: false }).check();
  await button(p, "Сохранить").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
}
async function unlock(p: Page) {
  await button(p, "Открыть хранилище").click();
  await p.locator("[name=pass]").fill(pass);
  await button(p, "Разблокировать").click();
  await button(p, "Проверить").waitFor();
}
async function pdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const name of ["TEST TRAIN TICKET", "SECOND PAGE"]) {
    const page = doc.addPage([400, 250]);
    page.drawText(name, { x: 40, y: 165, font, size: 24 });
    page.drawText("08:30    /    DEMO ONLY", { x: 40, y: 90, font, size: 16 });
  }
  return {
    name: "Ticket.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}
test("real offline reload with PDF, image, OCR and QR, no external traffic", async ({
  page: p,
  context,
}) => {
  const external: string[] = [];
  context.on("request", (req) => {
    if (
      /^https?:/.test(req.url()) &&
      (!req.url().startsWith("http://127.0.0.1:4218/") ||
        req.method() !== "GET" ||
        req.url().includes("?") ||
        /private-marker/.test(req.url()))
    )
      external.push(req.url().slice(0, 100));
  });
  await ready(p);
  await create(p);
  await p.getByLabel("Импортировать файл").setInputFiles(await pdf());
  await p.locator(".preview img").waitFor();
  await p.getByLabel("Название").fill("private-marker");
  await save(p);
  await button(p, "Добавить").click();
  const c = createCanvas(1250, 560),
    ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1250, 560);
  ctx.fillStyle = "black";
  ctx.font = "bold 80px Arial";
  ctx.fillText("МОСКВА", 70, 185);
  ctx.fillText("БИЛЕТ", 70, 300);
  ctx.drawImage(await loadImage("public/vendor/demo.png"), 680, 20, 500, 500);
  await p
    .getByLabel("Импортировать файл")
    .setInputFiles({
      name: "Photo.png",
      mimeType: "image/png",
      buffer: c.toBuffer("image/png"),
    });
  await p.locator(".preview img").waitFor();
  await save(p);
  await button(p, "Проверить").click();
  await expect(p.getByText("Ресурсы приложения доступны")).toBeVisible();
  await expect(p.getByText("Сохранено на устройстве · 2")).toBeVisible();
  await context.setOffline(true);
  await p.reload();
  expect(await p.evaluate(() => navigator.onLine)).toBe(false);
  await unlock(p);
  await button(p, "Подробнее private-marker").click();
  await expect(p.locator(".preview img")).toBeVisible();
  await button(p, "Вперёд").click();
  await expect(p.getByText("2/2")).toBeVisible();
  await expect(p.locator(".preview img")).toBeVisible();
  await button(p, "Закрыть").click();
  await button(p, "Подробнее Photo").click();
  await button(p, "Изменить").click();
  p.once("dialog", (d) => d.accept());
  await button(p, "QR и штрихкод").click();
  await expect(p.locator("textarea")).toHaveValue(/DEMO ONLY/);
  await button(p, "Текст RU").click();
  await expect(p.locator("textarea")).toHaveValue(/МОСКВА/i, {
    timeout: 25000,
  });
  await p.locator("textarea").fill("Исправлено вручную");
  await save(p);
  await p.reload();
  await unlock(p);
  await expect(p.getByText("Исправлено вручную").first()).toBeVisible();
  expect(external).toEqual([]);
  const encrypted = await p.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res) => {
      const r = indexedDB.open("offday:/");
      r.onsuccess = () => res(r.result);
    });
    const blob = await new Promise<Blob>((res) => {
      const r = db.transaction("vault").objectStore("vault").get("data");
      r.onsuccess = () => res(new Blob([r.result.bytes]));
    });
    db.close();
    return (
      !(await blob.text()).includes("private-marker") &&
      !JSON.stringify(localStorage).includes("private-marker")
    );
  });
  expect(encrypted).toBeTruthy();
});
test("invalid file, expired date, quota, password, encrypted archive, data removal", async ({
  page: p,
}) => {
  await ready(p);
  await create(p);
  await p
    .getByLabel("Импортировать файл")
    .setInputFiles({
      name: "broken.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("bad"),
    });
  await expect(p.getByRole("alert")).toContainText("повреждён");
  await p.getByLabel("Название").fill("archive-marker");
  await p.locator("textarea").fill("test content");
  await p.getByLabel("Действует по").fill("2020-05-01");
  await p.evaluate(() => {
    const orig = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = orig;
      throw new DOMException("quota", "QuotaExceededError");
    };
  });
  await p.getByText("Проверил содержимое", { exact: false }).check();
  await button(p, "Сохранить").click();
  await expect(p.getByRole("alert")).toContainText("места");
  await save(p);
  await expect(p.getByText("Срок истёк")).toHaveCount(1);
  await p.reload();
  await button(p, "Открыть хранилище").click();
  await p.locator("[name=pass]").fill("incorrect");
  await button(p, "Разблокировать").click();
  await expect(p.getByRole("alert")).toContainText("Неверная");
  await button(p, "Закрыть").click();
  await unlock(p);
  await button(p, "Действия").click();
  await button(p, "Экспорт в архив").click();
  await p.getByRole("checkbox").first().check();
  await p.locator("[name=pass]").fill(pass + "A");
  await p.locator("[name=again]").fill(pass + "A");
  const file = p.waitForEvent("download");
  await button(p, "Скачать архив").click();
  const bytes = readFileSync(await (await file).path());
  expect(bytes.includes("archive-marker")).toBe(false);
  await button(p, "Настройки").click();
  await button(p, "Удалить личное хранилище").click();
  await button(p, "Удалить безвозвратно").click();
  await expect(button(p, "Демо-режим")).toBeVisible();
  await p.reload();
  await create(p);
  await button(p, "Закрыть").click();
  await button(p, "Действия").click();
  await button(p, "Восстановить из архива").click();
  const fileinput = p.locator("input[type=file]");
  const bad = Buffer.from(bytes);
  bad[42] ^= 1;
  const archive = {
    name: "case.offday",
    mimeType: "application/octet-stream",
    buffer: bad,
  };
  await fileinput.setInputFiles(archive);
  await p.locator("[name=pass]").fill(pass + "A");
  await button(p, "Восстановить").click();
  await expect(p.getByRole("alert")).toContainText("повреждены");
  await fileinput.setInputFiles({ ...archive, buffer: bytes });
  await button(p, "Восстановить").click();
  await expect(button(p, "Подробнее archive-marker")).toBeVisible();
});
test("mobile demo, missing cache, manual checklist and dark mode", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await ready(p);
  await button(p, "Открыть билет").click();
  await expect(p.locator(".preview img")).toBeVisible();
  await button(p, "Закрыть").click();
  await p.evaluate(async () => {
    for (const key of await caches.keys())
      await (await caches.open(key)).delete("./vendor/rus.traineddata.gz");
  });
  await button(p, "Проверить").click();
  await expect(p.getByText("Загрузка не подтверждена")).toBeVisible();
  await button(p, "Загрузить с сетью").click();
  await expect(p.getByText("Ресурсы приложения доступны")).toBeVisible();
  await button(p, "Закрыть").click();
  await button(p, "Списки").click();
  await p.getByRole("checkbox").nth(1).check();
  await expect(p.getByText("Поездка · 2/3")).toBeVisible();
  await button(p, "Настройки").click();
  await button(p, "Тёмная тема").click();
  await button(p, "Крупный шрифт").click();
  await button(p, "Закрыть").click();
  await button(p, "Обзор").click();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("private print selection, inactivity and origin data clearing", async ({
  page: p,
  context,
}) => {
  await ready(p);
  await create(p);
  await p.getByLabel("Название").fill("Дом");
  await p.locator("textarea").fill("Улица для печати");
  await p.getByLabel("Категория").selectOption({ label: "Адрес" });
  await save(p);
  await button(p, "Действия").click();
  await button(p, "Печатный лист").click();
  await expect(p.locator("#paper p")).toHaveCount(0);
  await p.getByText("Дом", { exact: true }).last().check();
  await expect(p.locator("#paper")).not.toContainText("Улица для печати");
  await p.getByText("Включить текст выбранных адресов").check();
  await p.emulateMedia({ media: "print" });
  await expect(p.locator("#paper")).toBeVisible();
  await expect(p.locator("#paper")).toContainText("Улица для печати");
  await expect(p.locator(".app")).toBeHidden();
  await p.emulateMedia({ media: "screen" });
  await button(p, "Закрыть").click();
  await p.evaluate(() => {
    const t = Date.now();
    Date.now = () => t + 301000;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(button(p, "Открыть хранилище")).toBeVisible();
  const client = await context.newCDPSession(p);
  await client.send("Storage.clearDataForOrigin", {
    origin: new URL(p.url()).origin,
    storageTypes: "indexeddb,cache_storage,service_workers",
  });
  await p.reload();
  await expect(button(p, "Демо-режим")).toBeVisible();
  await expect(p.getByText("Улица для печати")).toHaveCount(0);
});
