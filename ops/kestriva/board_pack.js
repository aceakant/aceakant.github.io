// Board pack: prints tab 13 (quarterly results, every headline figure) of the built page to site/static/kcc/board-pack.pdf.
//   python3 site/build.py && node ops/kestriva/board_pack.js      (then build the site again so the PDF is copied)
// Whole bank, US dollars, light theme. Run after the page checks pass, each time the data changes.
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "../../_site"), OUT = path.resolve(__dirname, "../../site/static/kcc/board-pack.pdf");
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (fs.existsSync(p + ".html")) p += ".html"; if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPE[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(r); });
(async () => { await new Promise((r) => srv.listen(0, r)); const br = await chromium.launch(), cx = await br.newContext({ viewport: { width: 1100, height: 1400 }, reducedMotion: "reduce" }), pg = await cx.newPage(), errs = [];
  pg.on("pageerror", (e) => errs.push(String(e))); await pg.addInitScript(() => { try { localStorage.setItem("kcc-params", JSON.stringify({ currency: "USD" })); } catch (e) {} });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/bank-command-centre#tab-results`); await pg.waitForFunction(() => window.K && K.packMode && !/Loading…/.test(document.querySelector("#tab-results").textContent), null, { timeout: 30000 });
  await pg.evaluate(() => { dash.resetParams(); dash.setParams({ currency: "USD" }); K.packMode(); }); await pg.waitForTimeout(2500);
  const d = await pg.evaluate(() => K.sh().months[23]); await pg.emulateMedia({ media: "print" }); await pg.waitForTimeout(800);
  await pg.pdf({ path: OUT, format: "A4", printBackground: true, margin: { top: "12mm", bottom: "14mm", left: "10mm", right: "10mm" }, displayHeaderFooter: true, headerTemplate: "<span></span>",
    footerTemplate: `<div style="font-size:7px;width:100%;padding:0 10mm;color:#555;display:flex;justify-content:space-between"><span>Kestriva Bank · board pack · data to ${d} · every figure comes from a synthetic dataset</span><span class="pageNumber"></span></div>` });
  await br.close(); srv.close(); if (errs.length) { console.log("errors:", errs.join(" | ")); process.exit(1); } console.log("board pack:", OUT, Math.round(fs.statSync(OUT).size / 1024) + " KB"); })();
