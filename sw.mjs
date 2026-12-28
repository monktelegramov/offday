import fs from "node:fs";
import { createHash } from "node:crypto";
const files = fs
  .readdirSync("dist", { recursive: true })
  .map((s) => s.replaceAll("\\", "/"))
  .filter((s) => fs.statSync("dist/" + s).isFile() && s !== "sw.js");
const hash = createHash("sha256");
for (const name of files.sort())
  hash.update(name).update(fs.readFileSync("dist/" + name));
// Fetch the small PDF character maps together to avoid hundreds of network round trips.
const maps = files.filter((path) => path.startsWith("vendor/cmaps/"));
const segments = maps.map((path) => fs.readFileSync("dist/" + path));
const pack = Buffer.concat(segments);
const bundle =
  "maps-" +
  createHash("sha256").update(pack).digest("hex").slice(0, 16) +
  ".bin";
fs.writeFileSync("dist/" + bundle, pack);
const code =
  "const bundle=" +
  JSON.stringify(bundle) +
  ", maps=" +
  JSON.stringify(maps.map((path, i) => [path, segments[i].length])) +
  ";\n" +
  fs.readFileSync("worker.js", "utf8");
fs.writeFileSync(
  "dist/sw.js",
  "const files=" +
    JSON.stringify(files) +
    ', version="' +
    hash.update(code).digest("hex").slice(0, 16) +
    '";\n' +
    code,
);
console.log(files.length + " offline resources");
