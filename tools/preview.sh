#!/bin/sh
# Builds preview.html from the PREVIEW lines printed by TestPrintPreview.
cd "$(dirname "$0")/.." || exit 1
# Needs gno on PATH (or $GNO), and GNOROOT set if gno cannot find its standard library.
"${GNO:-gno}" test -v -run TestPrintPreview ./r/hearthstead 2>&1 | grep '^PREVIEW|' > tools/.preview.txt
node -e '
const fs=require("fs");const lines=fs.readFileSync("tools/.preview.txt","utf8").trim().split("\n");
let h="<!doctype html><meta charset=utf-8><title>Hearthstead preview</title><body style=\"background:#1d1f24;color:#eee;font-family:sans-serif;margin:16px\"><h1>Hearthstead map preview</h1>";
for(const l of lines){const [_,title,...svg]=l.split("|");const s=svg.join("|");h+="<h3>"+title+" <small style=\"color:#999\">("+s.length+" bytes)</small></h3><img src=\"data:image/svg+xml;base64,"+Buffer.from(s).toString("base64")+"\">"}
fs.writeFileSync("preview.html",h+"</body>")'
echo "wrote preview.html with $(wc -l < tools/.preview.txt) images"
