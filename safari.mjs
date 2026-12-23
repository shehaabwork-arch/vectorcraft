// The real Rana page on the live site in the Safari engine, with its service worker in charge, each program opened in turn
// (as a person does: the earlier ones stay open), then once more after a reload.
import { webkit } from "playwright";
import fs from "node:fs";
const apps = process.env.APPS.split(" "), out = []; fs.mkdirSync("out", { recursive: true });
for (const way of ["first-visit", "worker", "worker-stay"]) {
  const c = await webkit.launchPersistentContext("/tmp/prof-" + way, { viewport: { width: 1366, height: 820 } }), p = await c.newPage(), said = [];
  p.on("console", (m) => { if (/error|warning/.test(m.type())) said.push(m.text().slice(0, 260)); }); p.on("crash", () => said.push("PAGE CRASHED"));
  p.on("requestfailed", (r) => { if (/\/apps\//.test(r.url())) said.push("REQ FAILED " + r.url().slice(-70) + " " + r.failure()?.errorText); });
  p.on("response", (r) => { if (/\/apps\/.*(wasm|html)/.test(r.url())) said.push(`RES ${r.status()} sw=${r.fromServiceWorker()} ${r.url().slice(-60)}`); });
  await p.goto("https://glareadv.com/rana", { timeout: 90000 }).catch((e) => said.push("GOTO " + e)); await p.waitForTimeout(6000);
  if (way !== "first-visit") { await p.evaluate(() => navigator.serviceWorker?.ready).catch(() => {}); await p.reload().catch(() => {}); await p.waitForTimeout(6000); }
  const sw = await p.evaluate(() => !!navigator.serviceWorker?.controller).catch(() => null);
  for (const round of way === "worker" ? [1, 2] : [1]) for (const app of apps) {
    said.length = 0; const t = Date.now(); let r = { way, sw, round, app };
    try {
      r.log = await p.evaluate(({ app, keep }) => new Promise((done) => {
        if (!keep) document.querySelectorAll("iframe.zz").forEach((x) => x.remove());
        const f = document.createElement("iframe"), log = []; f.className = "zz"; f.setAttribute("sandbox", "allow-scripts"); f.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:99999999;background:#fff";
        addEventListener("message", (e) => { if (e.source !== f.contentWindow) return; const d = e.data || {}; log.push(d.type + (d.error ? ": " + d.error : "")); if (/^(ready|failed)$/.test(d.type)) setTimeout(() => done([...new Set(log)]), 1500); });
        f.src = `/apps/${app}/index.html`; document.body.append(f); setTimeout(() => done(["TIMEOUT", ...new Set(log)]), 60000);
      }), { app, keep: way === "worker-stay" });
      await p.screenshot({ path: `out/${way}-${round}-${app}.jpg`, type: "jpeg", quality: 50, timeout: 20000 }).catch(() => {});
    } catch (e) { r.error = String(e).slice(0, 300); }
    r.sec = Math.round((Date.now() - t) / 1000); r.said = [...new Set(said)].slice(0, 8); out.push(r); console.log(JSON.stringify(r));
  }
  await c.close().catch(() => {});
}
fs.writeFileSync("out/result.json", JSON.stringify(out, null, 1));
