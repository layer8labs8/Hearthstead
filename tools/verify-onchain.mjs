// Checks that the deployed realm is the code in this repo.
// Downloads every file of the deployed package over public RPC and compares it
// byte for byte with r/hearthstead. Only the module path in gnomod.toml may differ.
//
//   node tools/verify-onchain.mjs            # mainnet (gnoland-1)
//   node tools/verify-onchain.mjs --onyx     # v4 on the Onyx testnet (matches the onyx-v4 tag)
//   node tools/verify-onchain.mjs <pkgpath> <rpc>
import { readFile, readdir } from "node:fs/promises";

const ADDR = "g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge";
const NETS = {
  "--mainnet": [`gno.land/r/${ADDR}/hearthstead`, "https://rpc.gno.land"],
  "--onyx": [`gno.land/r/${ADDR}/v4/hearthstead`, "https://rpc.onyx.testnets.gno.land"],
};
const [PKG, RPC] = NETS[process.argv[2] || "--mainnet"] || [process.argv[2], process.argv[3] || "https://rpc.gno.land"];
const DIR = new URL("../r/hearthstead/", import.meta.url);

async function query(qpath, data) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: qpath, data: Buffer.from(data).toString("base64") } }),
  });
  const base = (await res.json()).result.response.ResponseBase;
  if (base.Error) throw new Error(`${data}: ${JSON.stringify(base.Error)}`);
  return Buffer.from(base.Data || "", "base64").toString();
}
const qfile = (path) => query("vm/qfile", path);

const norm = (s) => s.replace(/\r/g, "");
let listing;
try {
  listing = await qfile(PKG);
} catch (e) {
  // Mainnet parks new packages until a Gno.land package approver enables them.
  // A parked package has no files to read yet, so there is nothing to compare.
  const parked = await query("vm/qinertpaths", "").then((t) => t.split("\n").includes(PKG), () => false);
  if (!parked) throw e;
  console.log(`${PKG} is submitted and awaiting approval by a Gno.land package approver; it can be compared once it is live.`);
}
if (listing !== undefined) {
const chainFiles = listing.split("\n").filter(Boolean).sort();
const repoFiles = (await readdir(DIR)).filter((f) => /\.(gno|toml)$/.test(f)).sort();

let bad = 0;
for (const f of chainFiles) {
  if (f === "gnomod.toml") { console.log(`  skip  ${f} (module path differs)`); continue; }
  let local;
  try { local = norm(await readFile(new URL(f, DIR), "utf8")); } catch { console.log(`  MISSING in repo  ${f}`); bad++; continue; }
  if (local === norm(await qfile(`${PKG}/${f}`))) console.log(`  same  ${f}`);
  else { console.log(`  DIFFERENT  ${f}`); bad++; }
}
for (const f of repoFiles) if (!chainFiles.includes(f)) { console.log(`  MISSING on chain  ${f}`); bad++; }

console.log(bad ? `\n${bad} file(s) differ from ${PKG}` : `\nAll ${chainFiles.length - 1} files match ${PKG}`);
process.exitCode = bad ? 1 : 0;
}
