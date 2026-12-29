import {
  readFileSync,
  writeFileSync,
  cpSync,
  rmSync,
  mkdirSync,
  readdirSync,
  statSync,
} from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { PNG } from "pngjs";
const icon = "ios/Assets.xcassets/AppIcon.appiconset";
mkdirSync(icon, { recursive: true });
const canvas = createCanvas(1024, 1024);
const ctx = canvas.getContext("2d");
ctx.fillStyle = "#295df6";
ctx.fillRect(0, 0, 1024, 1024);
const logo = readFileSync("public/icon.svg", "utf8").replace(
  'width="64" height="64"',
  'width="1024" height="1024"',
);
ctx.drawImage(await loadImage(Buffer.from(logo)), 18, 18, 988, 988);
writeFileSync(
  icon + "/AppIcon.png",
  PNG.sync.write(PNG.sync.read(canvas.toBuffer("image/png")), { colorType: 2 }),
);
const info = { author: "xcode", version: 1 };
writeFileSync("ios/Assets.xcassets/Contents.json", JSON.stringify({ info }));
writeFileSync(
  icon + "/Contents.json",
  JSON.stringify({
    info,
    images: [
      {
        filename: "AppIcon.png",
        idiom: "universal",
        platform: "ios",
        size: "1024x1024",
      },
    ],
  }),
);
const web = "ios/Web";
rmSync(web, { recursive: true, force: true });
mkdirSync(web, { recursive: true });
const items = readdirSync("dist", { recursive: true })
  .map((f) => f.replaceAll("\\", "/"))
  .filter(
    (f) =>
      statSync("dist/" + f).isFile() && f !== "sw.js" && !f.startsWith("maps-"),
  );
for (const file of items) cpSync("dist/" + file, web + "/" + file);
writeFileSync(web + "/inventory", items.join("\n"));
console.log(items.length, "local iPhone resources");
