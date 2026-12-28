import fs from "node:fs";
import { createHash } from "node:crypto";
const files = fs
  .readdirSync("dist", { recursive: true })
  .map((s) => s.replaceAll("\\", "/"))
  .filter((s) => fs.statSync("dist/" + s).isFile() && s !== "sw.js");
const hash = createHash("sha256");
for (const name of files.sort())
  hash.update(name).update(fs.readFileSync("dist/" + name));
const code = fs.readFileSync("worker.js", "utf8");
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
