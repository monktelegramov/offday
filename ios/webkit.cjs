// Exercise the Simulator JavaScript in WebKit with an in-memory substitute for the Swift vault.
const { webkit, devices } = require("@playwright/test");
const fs = require("node:fs"),
  crypto = require("node:crypto"),
  assert = require("node:assert/strict");
const js = fs
  .readFileSync("ios/SimulatorProbe.swift", "utf8")
  .split('#"""')[1]
  .split('"""#')[0];
const files = new Set(
  fs.readFileSync("ios/Web/inventory", "utf8").trim().split("\n"),
);
for (const name of files) assert(fs.statSync("ios/Web/" + name).size > 0);
(async () => {
  let saved,
    rev = "",
    parts = [],
    cursor = 0,
    attempts = [];
  const b = await webkit.launch();
  try {
    for (const stage of ["import", "unlock"]) {
      const ctx = await b.newContext({
        ...devices["iPhone 14"],
        locale: "ru-RU",
        serviceWorkers: "block",
      });
      const p = await ctx.newPage();
      const origin =
        "http://127.0.0.1:" +
        (stage === "import" ? 51122 : 53433) +
        "/" +
        crypto.randomUUID() +
        "/";
      await p.route("**/*", (r) => {
        const url = r.request().url();
        const name =
          decodeURIComponent(url.slice(origin.length).split("?")[0]) ||
          "index.html";
        if (!url.startsWith(origin) || !files.has(name)) {
          attempts.push(url);
          return r.abort();
        }
        return r.fulfill({ path: "ios/Web/" + name });
      });
      await p.exposeFunction("storage", ({ op, value }) => {
        switch (op) {
          case "read":
            cursor = 0;
            return saved ? rev + ":" + saved.length : "";
          case "next": {
            let data = saved.subarray(cursor, cursor + 192 * 1024);
            cursor += data.length;
            return data.toString("base64");
          }
          case "start":
            parts = [];
            break;
          case "append":
            parts.push(Buffer.from(value, "base64"));
            break;
          case "commit":
            assert.equal(value, rev);
            saved = Buffer.concat(parts);
            return (rev = crypto.randomUUID());
        }
        return "";
      });
      await p.addInitScript(() => {
        window.webkit = {
          messageHandlers: { vault: { postMessage: (x) => window.storage(x) } },
        };
      });
      p.on("dialog", (d) => d.accept(files.size + ",0"));
      p.on("pageerror", (e) => console.error(e.message));
      await p.goto(origin + "index.html");
      const result = await p.evaluate(
        "(async stage=>{" + js + "})(" + JSON.stringify(stage) + ")",
      );
      console.log(result);
      assert(result.startsWith("PASS"));
      assert(!saved.includes("OfflineTicket.png"));
      await ctx.close();
    }
    assert.deepEqual(attempts, []);
    console.log("No external requests. Ciphertext bytes", saved.length);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
