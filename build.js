// index.js から、World Code に貼り付ける短い版 world-code.js を作る。
//   準備: npm install --no-save terser   実行: node build.js
// 短いほうが貼り付けやすく、最後の行の目印で全部貼れたか確かめられる。先頭の CFG はそのまま残す。
const fs = require("fs")
const path = require("path")
const crypto = require("crypto")
const { minify } = require("terser")

const src = fs.readFileSync(path.join(__dirname, "index.js"), "utf8")
const at = src.indexOf("\n}\n", src.indexOf("const CFG = {")) + 3
const hash = crypto.createHash("sha256").update(src).digest("hex").slice(0, 12)

minify(src.slice(at), { compress: false, mangle: true, toplevel: false, ecma: 2020, format: { max_line_len: 200 } }).then((r) => {
  const out = src.slice(0, at) + "// ここから下は index.js を短くしたもの (" + hash + ")。直すときは index.js を変えて node build.js を実行する\n" +
    r.code + "\n// ここが最後の行。これが見えなければ、途中で切れている\n"
  fs.writeFileSync(path.join(__dirname, "world-code.js"), out)
  console.log("world-code.js  " + out.length + " 文字  " + out.split("\n").length + " 行  (index.js は " + src.length + " 文字)")
})
