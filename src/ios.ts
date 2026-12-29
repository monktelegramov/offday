// Transfer ciphertext only. Keep messages small enough for constrained WebKit processes.
type Change = { revision?: string; blob?: Blob };
type RecordData = { revision: string; blob: Blob };
type Bridge = {
  postMessage: (body: { op: string; value: string }) => Promise<string>;
};
export async function saveAppearance(dark: boolean, large: boolean) {
  const { vault } = (
    window as unknown as { webkit: { messageHandlers: { vault: Bridge } } }
  ).webkit.messageHandlers;
  await vault.postMessage({
    op: "appearance",
    value: [Number(dark), Number(large)].join(""),
  });
}
let queue = Promise.resolve();
export function iosStorage(change?: Change): Promise<RecordData | undefined> {
  const request = queue.then(async () => {
    const { vault } = (
      window as unknown as { webkit: { messageHandlers: { vault: Bridge } } }
    ).webkit.messageHandlers;
    const send = (op: string, value = "") => vault.postMessage({ op, value });
    const chunk = 192 * 1024;
    if (!change) {
      const header = await send("read");
      if (!header) return undefined;
      const [revision, size] = header.split(":");
      const parts: BlobPart[] = [];
      try {
        for (let offset = 0; offset < Number(size); offset += chunk) {
          const part = atob(await send("next"));
          parts.push(Uint8Array.from(part, (c) => c.charCodeAt(0)));
        }
      } finally {
        await send("close");
      }
      const blob = new Blob(parts);
      if (blob.size !== Number(size))
        throw Error("Не удалось прочитать хранилище целиком.");
      return { revision, blob };
    }
    if (!change.blob) {
      await send("erase", change.revision);
      return undefined;
    }
    await send("start", String(change.blob.size));
    try {
      for (let offset = 0; offset < change.blob.size; offset += chunk) {
        const bytes = new Uint8Array(
          await change.blob.slice(offset, offset + chunk).arrayBuffer(),
        );
        let str = "";
        for (let i = 0; i < bytes.length; i += 8192)
          str += String.fromCharCode(...bytes.subarray(i, i + 8192));
        await send("append", btoa(str));
      }
      const revision = await send("commit", change.revision);
      return { revision, blob: change.blob };
    } finally {
      await send("close");
    }
  });
  queue = request.then(
    () => {},
    () => {},
  );
  return request;
}
