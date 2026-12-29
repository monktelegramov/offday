import { sensitive, type Card } from "./vault";
const dir = new URL("./vendor/", location.href).href;
export const isPdf = (data: string) => data.startsWith("data:application/pdf");
export async function download(blob: Blob, name: string) {
  if (
    import.meta.env.VITE_ANDROID === "1" ||
    import.meta.env.VITE_IOS === "1"
  ) {
    const send = (op: string, payload: string) => {
      if (window.prompt("offday:" + op, payload) !== "ok")
        throw Error("Не удалось передать файл системе.");
    };
    send("begin", String(blob.size));
    for (let i = 0; i < blob.size; i += 49152) {
      const bytes = new Uint8Array(
        await blob.slice(i, i + 49152).arrayBuffer(),
      );
      let text = "";
      for (let j = 0; j < bytes.length; j += 4096)
        text += String.fromCharCode(...bytes.subarray(j, j + 4096));
      send("part", btoa(text));
    }
    send("save", name);
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}
export async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  if (!image.width || image.width * image.height > 40000000)
    throw Error("Слишком большое изображение");
  return image;
}
export async function render(data: string, page = 1, check = false) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  if (isPdf(data)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = dir + "pdf.worker.min.mjs";
    const task = pdf.getDocument({
      data: new Uint8Array(await (await fetch(data)).arrayBuffer()),
      useSystemFonts: false,
      standardFontDataUrl: dir + "standard_fonts/",
      cMapUrl: dir + "cmaps/",
      cMapPacked: true,
      wasmUrl: dir + "wasm/",
      iccUrl: dir + "iccs/",
      stopAtErrors: true,
      maxImageSize: 40000000,
    });
    task.onPassword = () => {
      void task.destroy();
    };
    try {
      const doc = await task.promise;
      if (doc.numPages > 100) throw Error("Более 100 страниц");
      const p = await doc.getPage(page);
      const v = p.getViewport({ scale: 1 });
      const viewport = p.getViewport({
        scale: Math.min(3, (check ? 640 : 2300) / Math.max(v.width, v.height)),
      });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await p.render({ canvas, viewport }).promise;
      return { canvas, pages: doc.numPages };
    } finally {
      await task.destroy();
    }
  }
  const img = await picture(data);
  const scale = Math.min(1, 2800 / Math.max(img.width, img.height));
  canvas.width = img.width * scale;
  canvas.height = img.height * scale;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, pages: 1 };
}
export async function loadFile(f: File) {
  if (f.size > 12000000 || !f.size)
    throw Error("Выберите непустой файл до 12 МБ.");
  if (f.type === "text/plain" || /\.txt$/i.test(f.name)) {
    const note = await f.text();
    if (note.length > 30000 || note.includes("\0") || sensitive(note))
      throw Error("Проверьте текст. До 30 000 знаков, без секретных данных.");
    return { note, cat: "Заметка" as const, file: undefined };
  }
  if (
    !["application/pdf", "image/jpeg", "image/webp", "image/png"].includes(
      f.type,
    )
  )
    throw Error("Поддерживаются PDF, PNG, JPG, WebP и TXT.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(f);
  });
  try {
    await render(data, 1, true);
  } catch {
    throw Error(
      "Не удалось открыть файл. Он повреждён, слишком большой или защищён паролем.",
    );
  }
  return { file: { name: f.name, data } };
}
export async function recognize(data: string, page: number, qr: boolean) {
  const { canvas } = await render(data, page);
  let result = "";
  if (qr) {
    const { prepareZXingModule, readBarcodes } =
      await import("zxing-wasm/reader");
    prepareZXingModule({
      overrides: { locateFile: () => dir + "zxing_reader.wasm" },
    });
    const codes = await readBarcodes(
      canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height),
      { tryHarder: true },
    );
    result = codes.map((code) => code.text).join("\n");
  } else {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("rus", 1, {
      workerPath: dir + "worker.min.js",
      corePath: dir + "tesseract-core-lstm.wasm.js",
      langPath: dir.slice(0, -1),
      cacheMethod: "none",
      workerBlobURL: false,
    });
    try {
      result = (await worker.recognize(canvas)).data.text;
    } finally {
      await worker.terminate();
    }
  }
  if (!result.trim())
    throw Error(
      "Ничего не распознано. Выберите более чёткий снимок или введите текст вручную.",
    );
  if (sensitive(result))
    throw Error("Возможны секретные данные. Не сохраняйте этот материал.");
  return result.trim();
}
export async function invalidFiles(cards: Card[]) {
  const invalid = new Set<string>();
  for (const c of cards)
    if (c.file) {
      try {
        await render(c.file.data, 1, true);
      } catch {
        invalid.add(c.id);
      }
    }
  return invalid;
}
