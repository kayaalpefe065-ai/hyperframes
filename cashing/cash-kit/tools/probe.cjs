const { chromium } = require("playwright");
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const root = require("path").resolve(process.argv[2]);
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
  if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, d) => {
    if (e) {
      r.writeHead(404);
      r.end();
      return;
    }
    r.writeHead(200, {
      "Content-Type": f.endsWith(".js")
        ? "text/javascript"
        : f.endsWith(".html")
          ? "text/html"
          : "application/octet-stream",
    });
    r.end(d);
  });
});
srv.listen(0, async () => {
  const b = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto(`http://localhost:${srv.address().port}/index.html${process.env.QS || ""}`);
  await p.waitForFunction(() => window.__renderAt, null, { timeout: 120000 });
  console.log(await p.evaluate(process.argv[3]));
  await b.close();
  srv.close();
});
