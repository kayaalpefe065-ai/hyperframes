// usage: node shoot.js out.png "t1,t2,..." [camJSON]
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = require("path").resolve(process.env.PROJ_DIR || ".");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
};
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, d) => {
    if (e) {
      r.writeHead(404);
      r.end();
      return;
    }
    r.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
    r.end(d);
  });
});
srv.listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on("pageerror", (e) => console.log("ERR", e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE", m.text());
  });
  await p.goto(`http://localhost:${port}/index.html${process.env.QS || ""}`);
  await p.waitForFunction(() => window.__renderAt, null, { timeout: 120000 });
  if (process.env.NOOV === "1") await p.addStyleTag({ content: ".ov{display:none !important}" });
  const times = process.argv[3].split(",").map(Number);
  const cam = process.argv[4] ? JSON.parse(process.argv[4]) : null;
  const outs = [];
  for (let i = 0; i < times.length; i++) {
    const t0 = Date.now();
    await p.evaluate(
      ([t, cam]) => {
        if (cam) {
          const T = window.__THREE;
          window.__camOverride = () => ({
            pos: new T.Vector3(...cam.pos),
            look: new T.Vector3(...cam.look),
            fov: cam.fov || 35,
          });
        } else window.__camOverride = null;
        window.__renderAt(t);
      },
      [times[i], cam],
    );
    const ms = Date.now() - t0;
    const o = process.argv[2].replace(".png", `_${i}.png`);
    await p.screenshot({ path: o });
    outs.push(o);
    console.log(o, times[i], ms + "ms");
  }
  await b.close();
  srv.close();
});
