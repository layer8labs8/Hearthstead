// Builds tools/deploy.local.html: a one-page deployer that publishes the
// realm to the Onyx testnet from your Adena wallet, at
// gno.land/r/<your address>/hearthstead (no username needed).
//
//   node tools/deploy-adena.mjs [version]   e.g. v2 -> gno.land/r/<address>/v2/hearthstead
//   node tools/serve.mjs   then open http://127.0.0.1:5175/tools/deploy.local.html
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = (process.argv[2] || "").replace(/[^a-z0-9]/g, "");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "r/hearthstead");
const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".gno")).sort()
  .map((name) => ({ name, body: fs.readFileSync(path.join(DIR, name), "utf8").replace(/\r\n/g, "\n") }));
const bytes = files.reduce((n, f) => n + Buffer.byteLength(f.body), 0);

const page = `<!doctype html>
<meta charset="utf-8">
<title>Deploy Hearthstead</title>
<style>
  body { font: 14px ui-monospace, Consolas, monospace; background: #1d1610; color: #f4ecd8; padding: 24px; max-width: 760px; margin: auto; }
  button { font: inherit; padding: 8px 14px; margin: 4px 6px 4px 0; background: #4a3520; color: #f4ecd8; border: 2px solid #8a6a3a; border-radius: 4px; cursor: pointer; }
  button[disabled] { opacity: .4; cursor: default; }
  pre { white-space: pre-wrap; background: #2a1f14; padding: 10px; border-radius: 4px; }
  a { color: #ffe082; }
</style>
<h1>🏡 Deploy Hearthstead</h1>
<p>Network: <b>Onyx testnet (onyx-1)</b>. Package: ${files.length} files, ${Math.round(bytes / 1024)} KB.<br>
It costs about 1 GNOT in fees and ~38 GNOT locked as storage deposit, so have ~45 GNOT in the wallet.</p>
<button id="connect">1. Connect Adena</button><button id="deploy" disabled>2. Deploy</button>
<pre id="log"></pre>
<script>
const FILES = ${JSON.stringify(files)};
const SUB = ${JSON.stringify(VERSION ? "/" + VERSION : "")};
const NET = { chainId: "onyx-1", name: "Onyx testnet", rpc: "https://rpc.onyx.testnets.gno.land:443", web: "https://onyx.testnets.gno.land" };
const log = (s) => { document.querySelector("#log").textContent += s + "\\n"; };
let addr = null;
document.querySelector("#connect").onclick = async () => {
  try {
    for (let i = 0; i < 30 && !window.adena; i++) await new Promise((r) => setTimeout(r, 100));
    if (!window.adena) { log("Adena is not installed in this browser."); return; }
    await window.adena.AddEstablish("Hearthstead deploy");
    let acc = await window.adena.GetAccount();
    if (acc.data && acc.data.chainId !== NET.chainId) {
      const sw = await window.adena.SwitchNetwork(NET.chainId);
      if (sw.status !== "success") { await window.adena.AddNetwork({ chainId: NET.chainId, chainName: NET.name, rpcUrl: NET.rpc }); await window.adena.SwitchNetwork(NET.chainId); }
      acc = await window.adena.GetAccount();
    }
    addr = acc.data.address;
    const gnot = Number(String(acc.data.coins || "0").replace(/ugnot$/, "")) / 1e6;
    log("Wallet: " + addr + " on " + acc.data.chainId + ", balance " + gnot + " GNOT");
    log("Realm path: gno.land/r/" + addr + SUB + "/hearthstead");
    if (gnot < 45) log("⚠ Less than 45 GNOT: get more from https://faucet.gno.land (Onyx) first.");
    document.querySelector("#deploy").disabled = false;
  } catch (e) { log("Error: " + (e.message || JSON.stringify(e))); }
};
document.querySelector("#deploy").onclick = async () => {
  const pkgPath = "gno.land/r/" + addr + SUB + "/hearthstead";
  const files = [...FILES, { name: "gnomod.toml", body: 'module = "' + pkgPath + '"\\ngno = "0.9"\\n' }]
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); // the chain wants files in name order
  document.querySelector("#deploy").disabled = true;
  log("Asking Adena to deploy " + pkgPath + " … approve it in the wallet (it can take a minute).");
  try {
    const r = await window.adena.DoContract({
      messages: [{ type: "/vm.m_addpkg", value: { creator: addr, package: { name: "hearthstead", path: pkgPath, files } } }],
      gasFee: 1000000, gasWanted: 1000000000, memo: "",
    });
    if (r.status !== "success") { log("Not deployed: " + (r.message || "") + " " + JSON.stringify(r.data || {}).slice(0, 600)); document.querySelector("#deploy").disabled = false; return; }
    log("✅ Deployed at height " + (r.data && r.data.height) + ".");
    log("gnoweb: " + NET.web + "/r/" + addr + SUB + "/hearthstead");
    log("game:   ../client/?chain=onyx&realm=" + pkgPath);
  } catch (e) { log("Error: " + (e.message || JSON.stringify(e))); document.querySelector("#deploy").disabled = false; }
};
</script>
`;
fs.writeFileSync(path.join(ROOT, "tools/deploy.local.html"), page);
console.log(`wrote tools/deploy.local.html for ${VERSION || "the base path"} (${files.length} files, ${Math.round(bytes / 1024)} KB)`);
