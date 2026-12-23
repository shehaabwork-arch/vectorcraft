// Opens each live program in the Safari engine (WebKit) on a Mac, as a laptop and as an iPad, and writes down what happened.
import { webkit, devices } from "playwright";
import fs from "node:fs";
const host = `<!doctype html><meta name=viewport content="width=device-width"><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><iframe id=f sandbox="allow-scripts allow-downloads"></iframe><script>const a=new URLSearchParams(location.search).get('a');window.log=[];addEventListener('message',e=>{const d=e.data||{};log.push(d.type+(d.error?': '+d.error:''))});f.src='/apps/'+a+'/index.html'</script>`;
const apps = process.env.APPS.split(" "), out = [];
fs.mkdirSync("out", { recursive: true });
const b = await webkit.launch();
for (const [kind, opt] of [["mac", { viewport: { width: 1366, height: 820 } }], ["ipad", { ...devices["iPad Pro 11 landscape"] }]]) for (const app of apps) {
  const c = await b.newContext(opt), p = await c.newPage(), said = [];
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") said.push(m.text().slice(0, 300)); }); p.on("pageerror", (e) => said.push("ERR " + String(e).slice(0, 400))); p.on("crash", () => said.push("PAGE CRASHED"));
  const t = Date.now(); let r = { kind, app };
  try {
    await p.route("**/rana-art-check*", (x) => x.fulfill({ contentType: "text/html", body: host }));
    await p.goto(`https://glareadv.com/rana-art-check?a=${app}`, { waitUntil: "commit", timeout: 60000 });
    let log = []; for (let i = 0; i < 90; i++) { await p.waitForTimeout(1000); log = await p.evaluate(() => window.log); if (log.some((x) => /^(ready|failed)/.test(x))) break; }
    r.sec = Math.round((Date.now() - t) / 1000); r.log = [...new Set(log)].slice(0, 12); await p.waitForTimeout(4000);
    r.gpu = await p.evaluate(() => !!navigator.gpu); r.ua = await p.evaluate(() => navigator.userAgent);
    r.page = await p.frames()[1]?.evaluate(() => document.body.innerText.slice(0, 500)).catch((e) => String(e).slice(0, 200));
    await p.screenshot({ path: `out/${kind}-${app}.jpg`, type: "jpeg", quality: 60, timeout: 30000 });
  } catch (e) { r.error = String(e).slice(0, 400); }
  r.said = [...new Set(said)].slice(0, 10); out.push(r); console.log(JSON.stringify(r)); await c.close().catch(() => {});
}
fs.writeFileSync("out/result.json", JSON.stringify(out, null, 1)); await b.close();
