import { z } from "zod";
export const cats = [
  "Билет",
  "Адрес",
  "Документ",
  "Контакт",
  "Заметка",
  "Код",
  "Ссылка",
] as const;
const file = z.object({
  name: z.string().max(512),
  data: z
    .string()
    .regex(
      /^data:(application\/pdf|image\/(png|jpeg|webp));base64,[A-Za-z0-9+/=]+$/,
    )
    .max(17000000),
});
const item = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  cat: z.enum(cats),
  note: z.string().max(30000),
  date: z.iso.date(),
  time: z.union([z.iso.time({ precision: -1 }), z.literal("")]),
  expires: z.union([z.iso.date(), z.literal("")]),
  star: z.boolean(),
  review: z.boolean(),
  file: file.optional(),
});
const check = z.object({ text: z.string().min(1).max(200), done: z.boolean() });
const list = z.object({
  name: z.string().min(1).max(80),
  items: z.array(check).max(300),
});
const group = z.object({
  name: z.string().min(1).max(80),
  cards: z.array(item).max(500),
  lists: z.array(list).max(100),
});
export const schema = z.object({ groups: z.array(group).min(1).max(50) });
export type Vault = z.infer<typeof schema>;
export type Card = z.infer<typeof item>;
export type List = z.infer<typeof list>;
export type Group = z.infer<typeof group>;
export const blank = (): Vault => ({
  groups: [{ name: "Мой день", cards: [], lists: [] }],
});
export const day = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
export const fresh = (): Card => ({
  id: crypto.randomUUID(),
  title: "",
  note: "",
  cat: "Билет",
  date: day(),
  time: "",
  expires: "",
  star: false,
  review: false,
});
export const expired = (c: Card) => !!c.expires && c.expires < day();
export const linkOnly = (c: Card) =>
  c.cat === "Ссылка" ||
  (!c.file && /^(https?:\/\/|www\.)\S+$/i.test(c.note.trim()));
export const sensitive = (s: string) =>
  /(wifi:|otpauth:|github_pat_|gh[pousr]_[a-z0-9]{25}|sk-[a-z0-9_-]{20}|bearer\s+[a-z0-9._-]{8}|tg:\/\/login|password\s*[:=]|пароль\s*[:=]|код (из смс|подтверждения|авторизации|для входа)|(?:token|secret|auth|otp|session|signature|access_key|password|code)=|BEGIN .*PRIVATE KEY|eyJ[\w-]{10,}\.eyJ)/i.test(
    s,
  );
const magic = new TextEncoder().encode("OFFDAY01");
const max = 48 * 1024 * 1024;
export type Session = { key: CryptoKey; salt: Uint8Array<ArrayBuffer> };
export async function derive(
  pass: string,
  salt = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Session> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
export async function seal(data: Vault, { key, salt }: Session) {
  const raw = new TextEncoder().encode(JSON.stringify(schema.parse(data)));
  if (raw.length > max)
    throw Error(
      "Лимит хранилища 48 МБ с учётом кодирования. Уменьшите объём файлов.",
    );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: magic },
    key,
    raw,
  );
  return new Blob([magic, salt, iv, bytes], {
    type: "application/octet-stream",
  });
}
export async function open(blob: Blob, auth: string | Session) {
  if (blob.size > max + 52 || blob.size < 54)
    throw Error("Недопустимый размер архива.");
  const b = new Uint8Array(await blob.arrayBuffer());
  if (!magic.every((n, i) => b[i] === n))
    throw Error("Файл не является архивом БезСети.");
  const session =
    typeof auth === "string" ? await derive(auth, b.slice(8, 24)) : auth;
  try {
    const result = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b.slice(24, 36), additionalData: magic },
      session.key,
      b.slice(36),
    );
    return {
      data: schema.parse(JSON.parse(new TextDecoder().decode(result))),
      session,
    };
  } catch {
    throw Error("Неверная парольная фраза или повреждены данные.");
  }
}
type RecordData = { blob: Blob; revision: string };
const database = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(
      "offday:" + new URL(".", location.href).pathname,
      1,
    );
    request.onupgradeneeded = () => request.result.createObjectStore("vault");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
// Serialize the revision check and write in the same transaction across tabs.
export async function storage(change?: { revision?: string; blob?: Blob }) {
  if (import.meta.env.VITE_IOS === "1") {
    const { iosStorage } = await import("./ios");
    return iosStorage(change);
  }
  const bytes = await change?.blob?.arrayBuffer();
  const db = await database();
  try {
    return await new Promise<RecordData | undefined>((resolve, reject) => {
      const tx = db.transaction("vault", change ? "readwrite" : "readonly");
      const store = tx.objectStore("vault");
      let value: RecordData | undefined;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () =>
        reject(
          tx.error ||
            Error(
              "Данные изменились в другой вкладке. Откройте хранилище заново.",
            ),
        );
      const get = store.get("data");
      get.onsuccess = () => {
        value = get.result
          ? {
              revision: get.result.revision,
              blob: new Blob([get.result.bytes]),
            }
          : undefined;
        if (!change) return;
        if (value?.revision !== change.revision) {
          tx.abort();
          return;
        }
        if (change.blob) {
          value = { revision: crypto.randomUUID(), blob: change.blob };
          try {
            store.put({ bytes, revision: value.revision }, "data");
          } catch (e) {
            reject(e);
            tx.abort();
          }
        } else {
          store.delete("data");
          value = undefined;
        }
      };
    });
  } finally {
    db.close();
  }
}
export async function audit(repair = false) {
  if (
    import.meta.env.VITE_ANDROID === "1" ||
    import.meta.env.VITE_IOS === "1"
  ) {
    const value = window.prompt("offday:audit", "");
    if (!value) return null;
    const [total, missing] = value.split(",").map(Number);
    return Number.isInteger(total) && Number.isInteger(missing)
      ? { total, missing }
      : null;
  }
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return null;
  return new Promise<{ total: number; missing: number } | null>((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), repair ? 90000 : 5000);
    channel.port1.onmessage = (e) => {
      clearTimeout(timer);
      resolve(e.data);
    };
    sw.postMessage(repair ? "repair" : "audit", [channel.port2]);
  });
}
