import fs from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import QRCode from "qrcode";
const out = "public/vendor/";
fs.mkdirSync(out, { recursive: true });
function copy(from, to) {
  fs.cpSync("node_modules/" + from, out + to, { recursive: true });
}
copy("tesseract.js/dist/worker.min.js", "worker.min.js");
copy(
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract-core-lstm.wasm.js",
);
copy(
  "@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz",
  "rus.traineddata.gz",
);
copy("zxing-wasm/dist/reader/zxing_reader.wasm", "zxing_reader.wasm");
copy("pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs");
for (const d of ["standard_fonts", "wasm", "cmaps", "iccs"])
  copy("pdfjs-dist/" + d, d);
for (const [size, name] of [
  [192, "192"],
  [512, "512"],
  [180, "touch"],
  [512, "mask"],
]) {
  const c = createCanvas(size, size),
    ctx = c.getContext("2d");
  if (name === "mask") {
    ctx.fillStyle = "#295df6";
    ctx.fillRect(0, 0, size, size);
    ctx.translate(64, 64);
    ctx.scale(0.75, 0.75);
  }
  const logo = fs
    .readFileSync("public/icon.svg", "utf8")
    .replace(
      'width="64" height="64"',
      'width="' + size + '" height="' + size + '"',
    );
  ctx.drawImage(await loadImage(Buffer.from(logo)), 0, 0, size, size);
  fs.writeFileSync(out + name + ".png", c.toBuffer("image/png"));
}
await QRCode.toFile(out + "demo.png", "DEMO ONLY / OFFDAY / NOT VALID", {
  width: 480,
  margin: 4,
});
if (fs.existsSync("THIRD_PARTY.txt"))
  fs.copyFileSync("THIRD_PARTY.txt", out + "notices.txt");
