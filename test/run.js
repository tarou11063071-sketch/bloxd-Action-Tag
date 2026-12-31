// 検証の実行: node test/run.js
const assert = require("assert")
const { Sim, NAMES, SETS, SRC } = require("./sim")

// 乱数を固定して、毎回同じ結果にする (別の並びで試す: SEED=2 node test/run.js)
let seed = Number(process.env.SEED || 1)
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

let count = 0
const only = process.argv[2]
// 分けて同時に実行する: PART=1/3 node test/run.js (2/3 と 3/3 も実行すると全部になる)
const [part, parts] = (process.env.PART || "1/1").split("/").map(Number)
let index = 0
function test(name, fn) {
  if (only && !name.includes(only)) return
  // 最後の自動プレイは長いので、最後の組に単独で割り当てる
  if (parts > 1 && (name.startsWith("通し") ? parts : (index++ % (parts - 1)) + 1) !== part) return
  const t = Date.now()
  try { fn() } catch (e) { console.log("NG  " + name + "\n" + e.stack.split("\n").filter((l) => !/node:internal/.test(l)).slice(0, 12).join("\n")); process.exitCode = 1; return }
  count++
  console.log("OK  " + name + "  (" + (Date.now() - t) + "ms)")
}
const clean = (s) => { assert.deepStrictEqual(s.problems, []); assert.deepStrictEqual([...s.eval("errs")], []) }

// 建築済みの世界を 1 回だけ作って使い回す
// wide = ステージの倍率。能力の検証は座標を直接指定するので、広げていない 1 倍で行う
const built = {}
function world(wide) {
  if (!built[wide]) {
    const s = new Sim({ owner: "db_Owner", wide })
    const a = s.join("Owner")
    s.step(5)
    s.say(a, "!buildmap")
    s.until(() => s.eval("mapReady") === true, 90, "建築")
    clean(s)
    built[wide] = { world: s.world, lobbyDb: s.lobbyDb, placed: s.world.size, max: s.maxSetPerTick }
  }
  return { world: new Map(built[wide].world), lobbyDb: { ...built[wide].lobbyDb }, wide }
}
function lobby(n, o = {}) {
  const s = new Sim({ ...world(o.real ? undefined : 1), owner: "db_P1", ...o })
  const ids = []
  for (let i = 1; i <= n; i++) ids.push(s.join("P" + i, o.player))
  s.secs(2)
  return { s, ids }
}
// 座標を直接指定する検証はネオンタワーで行う (o.stage で変えられる)
function match(n, mode, o) {
  const { s, ids } = lobby(n, o)
  if (o && o.kit) for (const id of ids) s.eval(`P["${id}"].kits = KIT_KEYS.slice(); P["${id}"].kit = "${o.kit}"`)
  s.say(ids[0], "!start " + mode + " " + ((o && o.stage) || "tower"))
  s.until(() => s.eval("M && M.phase") === "play", 10, "開始")
  s.step(2)
  return { s, ids }
}
const st = (s, id, expr) => s.eval(`P["${id}"].${expr}`)
const role = (s, r) => Object.keys(s.players).filter((id) => st(s, id, "role") === r)
const put = (s, id, x, y, z) => { s.players[id].pos = [x, 120 + y, z]; s.players[id].vel = [0, 0, 0]; s.eval(`P["${id}"].pos = [${x}, ${120 + y}, ${z}]`) }
const near = (s, a, b) => { const p = s.players[b].pos; put(s, a, p[0] + 0.7, p[1] - 120, p[2]) }
// slot 0 = 通常能力 (アイテム型は 1 番の右クリック、常時型は空中ジャンプ)、1 = スキル
const itemKit = (s, id) => s.eval(`byItem(KITS[P["${id}"].mKit])`)
const act = (s, id, slot) => (itemKit(s, id) ? s.use(id, slot) : slot ? s.use(id, 0) : s.airJump(id))
const ALL_KITS = ["spider", "teleporter", "chrono", "engineer", "frost", "guardian", "magnet", "glider", "phantom", "thunder", "trapper", "portal", "flame", "trickster", "runner", "jumper", "ninja", "blaster", "bouncer"]
const RUN = 1.5   // CFG.runSpeed
// 全員を離れた場所に置く (近距離判定で勝手にタッチが起きないように)
const spread = (s, ids) => ids.forEach((id, i) => put(s, id, 2.5 + (i % 6) * 6.5, 0, i < 6 ? 3.5 : 36.5))
const aim = (s, id, d) => { const n = Math.hypot(...d); s.players[id].dir = d.map((v) => v / n) }

test("絵文字・名前の一覧", () => {
  assert.ok(!/\p{Extended_Pictographic}/u.test(SRC), "絵文字がある")
  const noComment = SRC.replace(/\/\/.*$/gm, "")
  for (const m of noComment.matchAll(/\bapi\.([A-Za-z]\w*)/g)) assert.ok(SETS.api.has(m[1]) || m[1] === "ownerDbId", "API " + m[1])
  for (const m of noComment.matchAll(/\bcall\("(\w+)"/g)) assert.ok(SETS.api.has(m[1]), "API " + m[1])
  for (const m of noComment.matchAll(/^(\w+) = /gm)) assert.ok(SETS.callbacks.has(m[1]), "コールバック " + m[1])
  assert.ok(!/\p{Extended_Pictographic}/u.test(require("fs").readFileSync(__dirname + "/../README.md", "utf8")), "README に絵文字")
})

test("貼り付け用の world-code.js が最新で、長すぎない", () => {
  const read = (n) => require("fs").readFileSync(__dirname + "/../" + n, "utf8")
  const out = read("world-code.js")
  const hash = require("crypto").createHash("sha256").update(read("index.js")).digest("hex").slice(0, 12)
  assert.ok(out.includes("(" + hash + ")"), "index.js を変えたら node build.js を実行する")
  assert.ok(out.length < 400000, "長すぎる " + out.length)   // World Code の上限は 512,000 文字
})

test("建築: 完成・上限・ロビー到着", () => {
  world()
  assert.ok(built[undefined].placed > 5000)
  assert.ok(built[undefined].max <= 600 && built[undefined].max >= 400, "1 tick の設置数 " + built[undefined].max)
})

test("建築: 遠いチャンクは待って読み込み、壊れた所は修復", () => {
  const s = new Sim({ owner: "db_Owner", loadRadius: 40 })
  const a = s.join("Owner")
  s.step(5)
  s.say(a, "!buildmap")
  s.until(() => s.eval("build") === null, 200, "建築")
  s.secs(2)
  clean(s)
  const w = world().world
  assert.strictEqual(s.world.size, w.size)
  for (const [k, v] of w) assert.strictEqual(s.world.get(k), v, k)
  s.world.delete("30,124,22"); s.world.set("5,121,30", "Dirt")
  s.say(a, "!buildmap")
  s.until(() => s.eval("build") === null, 200, "修復")
  assert.ok(s.said(/2 ブロックを設置/))
  assert.strictEqual(s.world.size, w.size)
})

test("建築: 前の版の建物が残らない。ほかの場所の記録では消さない", () => {
  const { world: w, lobbyDb } = world()
  const old = "6,0,120,0,42,10,9,66,5,8,43,0,33,66,5,34,30,22,34,26,12"
  const left = ["20,150,20", "87,146,20", "88,125,31", "65,142,40", "89,124,57"]   // 前の建物だけがあった所
  for (const [key, want] of [[old, 0], [old.replace("6,0,", "6,500,"), left.length], [lobbyDb.pta_map.replace("30,22,34,26,12", "38,26,40,30,16"), 4]]) {
    const s = new Sim({ world: new Map(w), lobbyDb: { ...lobbyDb, pta_map: key }, owner: "db_P1" })
    const mine = left.map((k) => { const p = k.split(","); return w.has(k) ? null : p.join(",") }).filter(Boolean)
    for (const k of mine) s.world.set(k, "White Concrete")
    s.world.set("20,165,20", "Dirt")
    const a = s.join("P1")
    s.step(5)
    s.say(a, "!buildmap")
    s.until(() => s.eval("build") === null, 200, "建築")
    const rest = mine.filter((k) => s.world.has(k)).length
    if (key === old) assert.strictEqual(rest, 0)
    else if (key.startsWith("6,500")) assert.ok(rest > 0)
    assert.strictEqual(s.world.get("20,165,20"), "Dirt")
    for (const [k, v] of w) assert.strictEqual(s.world.get(k), v, k)
    clean(s)
  }
})

test("建築: 読み込めないチャンクは飛ばして報告", () => {
  const s = new Sim({ owner: "db_Owner" })
  const real = s.loaded.bind(s)
  s.loaded = (x, y, z) => !(x < 32 && z < 32 && x >= 0 && z >= 0) && real(x, y, z)
  const a = s.join("Owner")
  s.step(5)
  s.say(a, "!buildmap")
  s.until(() => s.eval("build") === null, 200, "建築")
  assert.ok(s.said(/マスを飛ばしました/))
  assert.notStrictEqual(s.eval("mapReady"), true)
  clean(s)
})

// 内側の空気を広げても、箱の外に出ないこと
function sealed(s, start, lo, hi) {
  const seen = new Set(), q = [start.map(Math.floor)]
  while (q.length) {
    const [x, y, z] = q.pop()
    const k = x + "," + y + "," + z
    if (seen.has(k) || s.isSolid(x, y, z)) continue
    seen.add(k)
    assert.ok(x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2], "外に出られる " + k)
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.push([x + d[0], y + d[1], z + d[2]])
  }
  assert.ok(seen.size > 1000)
}
// 徒歩 + ジャンプ (高さ 1、距離 3 まで) で行ける場所
function walk(s, from) {
  const solid = (x, y, z) => s.isSolid(x, y, z)
  const stand = (x, y, z) => solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z)
  const start = from.map(Math.floor)
  const seen = new Set([start.join(",")]), q = [start]
  while (q.length) {
    const [x, y, z] = q.pop()
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const far = Math.max(Math.abs(dx), Math.abs(dz))
      if (!far || far + Math.min(Math.abs(dx), Math.abs(dz)) > 4) continue
      for (let dy = 1; dy >= -16; dy--) {
        const [a, b, c] = [x + dx, y + dy, z + dz]
        if (!stand(a, b, c)) continue
        const k = a + "," + b + "," + c
        let ok = !seen.has(k) && !solid(x, y + 2, z)
        for (let i = 1; ok && i <= far; i++) for (const h of [1, 2]) if (solid(x + Math.round((dx * i) / far), Math.max(y, b) + h - (dy === 1 ? 1 : 0), z + Math.round((dz * i) / far))) ok = false
        if (ok) { seen.add(k); q.push([a, b, c]) }
        break
      }
    }
  }
  return seen
}
// ステージ内の座標で、徒歩で行けるはずの場所
const REACH = {
  tower: { "1階": [16, 5, 16], "2階": [22, 10, 19], "3階": [20, 15, 20], "北バルコニー": [20, 6, 1], "南バルコニー": [20, 6, 38], "西バルコニー": [1, 11, 20], "東バルコニー": [38, 11, 20], "柱1": [9, 18, 9], "柱2": [30, 18, 30], "角": [2, 6, 2] },
  box: { "中央の台": [9, 5, 12], "北の通路": [4, 9, 1], "南の通路": [19, 9, 22], "西の足場": [1, 7, 11], "東の足場": [22, 7, 12], "展望台": [11, 10, 11] },
  shaft: { "輪6": [12, 7, 9], "輪11": [9, 12, 6], "頂上": [8, 23, 8], "角3": [1, 4, 1], "角8": [18, 9, 1], "角13": [18, 14, 18], "角18": [1, 19, 18] },
}

test("マップ: 3ステージの密閉・スポーン・徒歩で全部の高さに登れる", () => {
  const s = new Sim(world())
  for (const key of s.eval("STAGE_KEYS")) {
    s.eval(`stage = STAGES.${key}`)
    const g = s.eval("stage")
    const o = [...s.eval("ap(0, 0, 0)")]
    const box = [o.map((v) => v - 1), [o[0] + g.size, o[1] + g.height, o[2] + g.size]]
    const spots = [...g.spawns, ...g.lead].map((p) => p.map((v, i) => v + o[i]))
    sealed(s, spots[0], ...box)
    for (const p of spots) {
      assert.ok(s.free(p), key + " 埋まる " + p.map((v, i) => v - o[i]))
      assert.ok(s.isSolid(p[0], p[1] - 1, p[2]), key + " 床が無い " + p.map((v, i) => v - o[i]))
    }
    assert.ok(s.free(g.watch.map((v, i) => v + o[i])), key + " 観戦位置")
    // どのスポーンからでも、全部の場所へ行ける
    const wide = s.eval("CFG.wide")
    for (const from of [spots[0], spots[9]]) {
      const seen = walk(s, from)
      const miss = Object.keys(REACH[key]).filter((k) => !seen.has(REACH[key][k].map((v, i) => (i === 1 ? v : Math.floor((v + 0.5) * wide)) + o[i]).join(",")))
      assert.deepStrictEqual(miss, [], key + " で行けない場所")
      for (const p of spots) assert.ok(seen.has(p.map(Math.floor).join(",")), key + " 孤立 " + p.map((v, i) => v - o[i]))
    }
  }
})

test("マップ: 建物どうしが重ならない", () => {
  const s = new Sim(world())
  const r = JSON.parse(s.eval("JSON.stringify(STAGE_KEYS.map((k) => [at(STAGES[k].at, -1, -1, -1), STAGES[k].size + 1, STAGES[k].height + 1]).concat([[lp(-1, -1, -1), LOBBY + 1, LOBBY_H + 1], [at(ROOM.at, -1, -1, -1), ROOM.size + 1, ROOM.height + 1]]))"))
  for (const a of r) for (const b of r) {
    if (a === b) continue
    const hit = [0, 1, 2].every((i) => a[0][i] <= b[0][i] + b[i === 1 ? 2 : 1] && b[0][i] <= a[0][i] + a[i === 1 ? 2 : 1])
    assert.ok(!hit, "重なる " + JSON.stringify([a, b]))
  }
  const lo = [0, 1, 2].map((i) => Math.min(...r.map((a) => a[0][i]))), hi = [0, 1, 2].map((i) => Math.max(...r.map((a) => a[0][i] + a[i === 1 ? 2 : 1])))
  console.log("    上書き範囲:", lo.join(", "), "〜", hi.join(", "))
})

test("ロビーと練習部屋: 密閉・スポーン・案内役・足場", () => {
  const s = new Sim(world())
  const at = (...p) => [...s.eval(`lp(${p})`)]
  const L = s.eval("LOBBY"), H = s.eval("LOBBY_H")
  sealed(s, at(...s.eval("LOBBY_SPAWN")), at(-1, -1, -1), at(L, H, L))
  const seen = walk(s, at(...s.eval("LOBBY_SPAWN")))
  for (const p of [at(...s.eval("LOBBY_SPAWN")), ...s.eval("NPCS").map((n) => at(...n.p))]) {
    assert.ok(s.free(p)); assert.ok(s.isSolid(p[0], p[1] - 1, p[2]))
    assert.ok(seen.has(p.map(Math.floor).join(",")), "案内役に近づけない " + p)
  }
  assert.ok(seen.has(at(16, 4, 0).join(",")), "見晴らし台に登れない")
  const g = s.eval("ROOM"), ra = (...p) => [...s.eval(`at(ROOM.at, ${p})`)]
  sealed(s, ra(...g.spawn), ra(-1, -1, -1), ra(g.size, g.height, g.size))
  for (let i = -2; i <= 2; i++) { const p = ra(g.spawn[0] + i, g.spawn[1], g.spawn[2]); assert.ok(s.free(p) && s.isSolid(p[0], p[1] - 1, p[2])) }
  for (const d of s.eval("DUMMY_SPOTS")) for (let x = -(d.walk || 0); x <= (d.walk || 0); x += 0.5) assert.ok(s.free(ra(d.p[0] + x, d.p[1], d.p[2])), "人形が埋まる")
  assert.ok(walk(s, ra(...g.spawn)).has(ra(20, 5, 4).join(",")), "飛び石で足場へ行けない")
})

test("ロビー: 2人で20秒後に投票の多いモードが始まる", () => {
  const { s, ids } = lobby(1)
  assert.match(s.players[ids[0]].text.RightInfoText, /あと1人で開始/)
  ids.push(s.join("P2"), s.join("P3"))
  s.secs(2)
  s.cb("onPlayerBoughtShopItem", ids[0], "mode", "freeze_tag", {})
  s.say(ids[1], "!vote 3")
  s.say(ids[2], "!vote 王冠争奪戦")
  assert.match(s.players[ids[0]].shop.mode.freeze_tag.customTitle, /2票/)
  const t = s.t
  s.until(() => s.eval("M") !== null, 25, "開始")
  assert.ok(s.t - t > 15000 && s.t - t <= 21000, "待ち時間 " + (s.t - t))
  assert.strictEqual(s.eval("M.mode"), "freeze_tag")
  assert.notStrictEqual(s.eval("stage"), s.eval("STAGES.tower"), "3人なのに広いステージ")
  s.until(() => s.eval("M.phase") === "play", 6, "START")
  for (const w of [/^氷鬼$/, /^3$/, /^2$/, /^1$/, /START!/]) assert.ok(s.flew(ids[0], w), String(w))
  clean(s)
})

test("ロビー: ショップでモードとステージに投票し、その通りに始まる", () => {
  const { s, ids } = lobby(3)
  const [a, b, c] = ids
  const got = (k, id) => s.eval(`votes.${k}["${id}"]`)
  const buy = (id, k, item) => s.cb("onPlayerBoughtShopItem", id, k, item, {})
  // 案内役とホットバーから、それぞれの投票画面が開く
  s.secs(1)
  s.cb("onPlayerAltAction", a, 1, 1, 1, "Air", s.eval("npcIds.vote"))
  assert.strictEqual(s.players[a].opened, "mode")
  for (const [slot, page] of [[0, "kit"], [1, "mode"], [2, "stage"], [3, "title"]]) { s.secs(0.5); s.use(a, slot); assert.strictEqual(s.players[a].opened, page) }
  buy(a, "mode", "crown_tag"); buy(b, "stage", "shaft"); buy(c, "stage", "tower")
  assert.strictEqual(got("mode", a), "crown_tag")
  assert.ok(s.flew(a, /王冠争奪戦 に投票/))
  const n = s.chat.length
  buy(a, "mode", "crown_tag")
  assert.strictEqual(s.chat.length, n, "同じ票が二度入る")
  buy(a, "stage", "shaft")
  assert.strictEqual(got("mode", a), "crown_tag")
  assert.match(s.players[c].shop.stage.shaft.customTitle, /2票/)
  assert.ok(s.players[a].shop.stage.shaft.isSelected && !s.players[a].shop.stage.shaft.canBuy)
  s.secs(1.1)
  assert.match(s.players[c].text.RightInfoText, /モード投票 {2}王冠争奪戦 {2}1票/)
  assert.match(s.players[c].text.RightInfoText, /ステージ投票 {2}ツインシャフト {2}2票/)
  // 選び直すと票が移る。退出した人の票は消える
  buy(c, "stage", "box")
  assert.match(s.players[a].shop.stage.tower.customTitle, /0票/)
  s.leave(b)
  assert.match(s.players[a].shop.stage.shaft.customTitle, /1票/)
  s.say(c, "!stage 3")
  assert.strictEqual(got("stage", c), "shaft")
  s.until(() => s.eval("M") !== null, 25, "開始")
  assert.strictEqual(s.eval("M.mode"), "crown_tag")
  assert.strictEqual(s.eval("stage"), s.eval("STAGES.shaft"))
  assert.ok(s.flew(a, /ステージ: ツインシャフト/))
  assert.strictEqual(s.eval("Object.keys(votes.mode).length + Object.keys(votes.stage).length"), 0)
  s.step(3)
  assert.match(s.players[a].text.RightInfoText, /ステージ {2}ツインシャフト/)
  assert.ok(s.eval(`inArena(P["${a}"].pos, 0)`))
  clean(s)
})

test("ロビー: 案内役が消えても作り直し、投票が無ければ人数に合うステージ", () => {
  const { s } = lobby(1)
  s.secs(1)
  const id = s.eval("npcIds.vote")
  delete s.meshes[id]
  s.cb("onEntityDeleted", id)
  s.secs(2)
  assert.strictEqual(Object.values(s.meshes).length, 3)
  for (let i = 2; i <= 9; i++) {
    s.join("P" + i)
    s.step(45)
    const seen = new Set()
    for (let k = 0; k < 40; k++) seen.add(s.eval("decideStage()"))
    assert.deepStrictEqual([...seen].sort(), i <= 4 ? ["box", "shaft"] : i <= 7 ? ["box", "tower"] : ["tower"], i + "人")
    s.eval("lobbyEndsAt = 0")
  }
  clean(s)
})

// 練習部屋に入り、床に着いて動けるようになるまで進める。r はその部屋の座標で置く関数
function room(kit, n = 1, o) {
  const { s, ids } = lobby(n, o)
  const me = ids[0]
  s.secs(1)
  s.say(me, "!practice " + kit)
  s.secs(2)
  const base = [...s.eval("at(ROOM.at, 0, 0, 0)")]
  const go = (x, y, z) => put(s, me, base[0] + x, base[1] + y - 120, base[2] + z)
  const use = (slot, d) => { aim(s, me, d); s.eval(`P["${me}"].cd = { main: 0, sub: 0 }; P["${me}"].lastAlt = 0`); act(s, me, slot) }
  return { s, ids, me, base, go, use, p: s.players[me], local: () => s.players[me].pos.map((v, i) => v - base[i]) }
}
const dummy = (s, i) => s.eval("dummies")[i]

test("練習部屋: 入り方・表示・持っていないKit・出口", () => {
  const { s, ids } = lobby(1)
  const me = ids[0], p = s.players[me]
  s.secs(1)
  s.cb("onPlayerAltAction", me, 1, 1, 1, "Air", s.eval("npcIds.practice"))
  assert.strictEqual(st(s, me, "practice"), true)
  s.secs(2)
  assert.ok(s.eval(`inArena(P["${me}"].pos, 0, ROOM)`) && !st(s, me, "hold"))
  assert.match(p.text.RightInfoText, /練習部屋/)
  assert.match(p.tag, /\[練習\]/)
  assert.strictEqual(s.eval("dummies.length"), 3)
  assert.ok(p.inv[0].item === "Copper Wire" && p.inv[1].item === "Cotton")
  // 持っていない Kit をショップから試せる。所持と装備は変わらない
  s.use(me, 2)
  assert.strictEqual(p.opened, "practice")
  s.cb("onPlayerBoughtShopItem", me, "practice", "engineer", {})
  assert.strictEqual(st(s, me, "mKit"), "engineer")
  assert.ok(p.shop.practice.engineer.isSelected && p.inv[2] && p.inv[3])
  assert.strictEqual(st(s, me, "kit"), "spider")
  assert.ok(!st(s, me, "kits").includes("engineer"))
  // 装備の変更はその場で反映される
  s.say(me, "!kit spider")
  assert.ok(st(s, me, "mKit") === "spider" && p.inv[0].item === "Copper Wire" && p.inv[3])
  s.secs(0.5)
  s.use(me, 3)
  s.secs(2)
  assert.strictEqual(st(s, me, "practice"), false)
  assert.ok(p.inv[0].item === "Gold Coin" && p.inv[4].item === "Iron Sword" && Math.abs(p.pos[0] - 73) < 3, String(p.pos))
  assert.strictEqual(p.opts.customButtons.length, 0)
  assert.strictEqual(Object.values(s.meshes).length, 3, "人形が残った")
  assert.strictEqual(st(s, me, "coins"), 0)
  assert.strictEqual(st(s, me, "st.games"), 0)
  // ホットバーからも入れる。部屋の外に出たら戻す
  s.use(me, 4)
  s.secs(2)
  assert.strictEqual(st(s, me, "practice"), true)
  p.pos = [20, 200, 20]
  s.secs(3)
  assert.ok(s.eval(`inArena(P["${me}"].pos, 0, ROOM)`))
  s.say(me, "!practice xyz")
  s.say(me, "!practice")
  assert.strictEqual(st(s, me, "practice"), false)
  clean(s)
})

test("練習部屋: 全Kitの能力が人形と足場に効き、すぐ使い直せる", () => {
  for (const kit of ALL_KITS) {
    const { s, me, go, use, p, local } = room(kit)
    s.secs(2)
    for (const slot of [0, 1]) {
      go(12, 0, 14.5)
      s.step(4)
      const key = slot ? "sub" : "main"
      const d = (kit === "teleporter" && slot) || (kit === "thunder" && slot) || (kit === "magnet" && !slot) ? [-2, -0.1, -3] : kit === "spider" && !slot ? [8.5, 6.5, -4] : [0.1, 0.2, -1]
      if (kit === "portal" && slot) s.eval("portals[0].pos[2] -= 6; portals[0].until += 9000")   // 置いた場所から離れて使う
      const from = local()
      use(slot, d)
      if (slot || s.eval(`KITS.${kit}.main.cd`)) {
        assert.ok(st(s, me, "cd")[key] > s.t, kit + " " + key + " が使えない")
        assert.ok(st(s, me, "cd")[key] - s.t <= s.eval(`KITS.${kit}.${key}.cd`), "クールタイムが長い")
      } else assert.ok(st(s, me, "surgeUntil") > s.t, kit + " の移動技が出ない")
      if (kit === "spider" && slot) assert.ok(dummy(s, 0).slowUntil > s.t)
      if (kit === "chrono" && slot) assert.ok(dummy(s, 0).slowUntil > s.t)
      if (kit === "blaster" && slot) assert.ok(dummy(s, 0).vel)
      if (kit === "teleporter" && slot) assert.ok(Math.hypot(...dummy(s, 0).pos.map((v, i) => v - from[i] - s.eval("at(ROOM.at,0,0,0)")[i])) < 1.5, "人形と入れ替わらない")
      s.step(6)
      s.secs(1.2)
      assert.ok(s.eval(`inArena(P["${me}"].pos, 0, ROOM)`), kit + " で外に出た " + p.pos)
      s.secs(kit === "flame" ? 9 : 4)   // 炎の輪は 5 秒残る
    }
    for (let i = 0; i < 2; i++) assert.ok(Math.hypot(...dummy(s, i).pos.map((v, k) => v - dummy(s, i).home[k])) < 0.01, "人形が戻らない")
    assert.strictEqual(st(s, me, "coins"), 0)
    clean(s)
    const w = world(1).world
    s.secs(4)
    assert.strictEqual(s.world.size, w.size, "ブロックが残った")
  }
})

test("クールタイム: 練習部屋と試合で同じ。全Kitの全能力を実際に使って測る", () => {
  const table = {}
  for (const kit of ALL_KITS) {
    for (const place of ["試合", "練習"]) {
      let s, me
      if (place === "試合") {
        const m = match(3, "infection", { kit })
        s = m.s; me = role(s, "runner")[0]
        spread(s, m.ids)
      } else {
        const l = lobby(1)
        s = l.s; me = l.ids[0]
        s.say(me, "!practice " + kit)
        s.secs(2)
      }
      const item = itemKit(s, me), p = s.players[me]
      s.eval("var log = [], fire0 = fire; fire = (s, slot, q) => { const ok = fire0(s, slot, q); if (ok) log.push([slot, now()]); return ok }; findHook = () => ({ x: 0, y: 121, z: 0, face: [0, 1, 0], dist: 3, pos: [...P[Object.keys(P)[0]].pos] })")
      // 対象が要るスキルのために、相手をいつも近くへ置く (タッチで待ち時間が消えないよう、触れない距離)
      const spot = p.pos.slice()
      const foe = () => {
        p.pos = spot.slice(); p.vel = [0, 0, 0]
        if (kit === "trapper" && !s.eval("traps.length")) s.eval(`useTrap(P["${me}"])`)   // 起爆には罠が要る
        if (kit === "portal") s.eval(`if (!portals.length) usePortal(P["${me}"]); for (const g of portals) g.pos = [${spot[0]}, ${spot[1]}, ${spot[2] + (place === "試合" ? 4 : -4)}]`)
        if (kit === "engineer") p.pos[0] += (s.eval("log.length") % 3) * 2   // 前に置いた台が残っているマスを避ける
        const q = [spot[0] + 4, spot[1], spot[2]]
        if (place === "試合") { const o = role(s, "oni")[0]; s.players[o].pos = q } else s.eval(`dummies.forEach((d) => { d.walk = 0; d.homeAt = 0; d.vel = null; d.pos = [${spot[0]}, ${spot[1]}, ${spot[2] - 4}]; d.home = d.pos.slice() })`)
        aim(s, me, place === "試合" ? [1, 0, 0] : [0, 0, -1])
      }
      for (const slot of item ? [0, 1] : [1]) {
        const key = slot ? "sub" : "main"
        s.eval(`log.length = 0; P["${me}"].cd.main = P["${me}"].cd.sub = 0; P["${me}"].hookUntil = 0`)
        for (let i = 0; i < 400 && s.eval(`log.filter((e) => e[0] === "${key}").length`) < 2; i++) { foe(); s.step(); if (i % 5 === 0) act(s, me, slot) }
        const at = JSON.parse(s.eval(`JSON.stringify(log.filter((e) => e[0] === "${key}").map((e) => e[1]))`))
        assert.strictEqual(at.length, 2, place + " " + kit + " " + key + " が2回使えない")
        const want = s.eval(`KITS.${kit}.${key}.cd`)
        ;(table[kit + " " + key] = table[kit + " " + key] || { 設定: want })[place] = at[1] - at[0]
      }
    }
  }
  console.log(Object.keys(table).map((k) => "    " + k + ": 設定 " + table[k].設定 / 1000 + "秒  試合 " + (table[k].試合 / 1000).toFixed(2) + "秒  練習 " + (table[k].練習 / 1000).toFixed(2) + "秒").join("\n"))
  for (const k in table) for (const place of ["試合", "練習"]) assert.ok(Math.abs(table[k][place] - table[k].設定) <= 100, k + " " + place + " " + table[k][place])
})

test("練習部屋: タッチの練習・歩く人形・壁キック", () => {
  const { s, me, go, p } = room("runner")
  const x = dummy(s, 2).pos[0]
  s.secs(1)
  assert.ok(Math.abs(dummy(s, 2).pos[0] - x) > 0.5, "動く人形が動かない")
  s.eval(`P["${me}"].cd.sub = now() + 900; P["${me}"].cooling.sub = true`)
  go(10.6, 0, 11.5)
  s.step(2)
  assert.ok(s.flew(me, /^タッチ!$/) && s.flew(me, /スキル短縮/))
  assert.strictEqual(st(s, me, "tags"), 0)
  assert.strictEqual(st(s, me, "coins"), 0)
  clean(s)
  const k = room("ninja")
  k.go(2.7, 0, 10.5)
  let top = 0
  for (let i = 0; i < 120; i++) { k.p.jump = i % 3 !== 0; k.s.step(); top = Math.max(top, k.local()[1]) }
  assert.ok(top > 5, "壁キックで登れない " + top)
  clean(k.s)
})

test("練習部屋: 待機人数に入り、試合が始まると移動。試合中の人とは干渉しない", () => {
  const { s, ids } = lobby(2, { player: { creative: true } })
  s.say(ids[0], "!practice engineer")
  s.secs(1)
  assert.strictEqual(s.players[ids[0]].opts.creative, false)
  assert.strictEqual(s.cb("onPlayerAttemptChangeBlock", ids[0]), "preventChange")
  s.until(() => s.eval("M") !== null, 25, "開始")
  assert.strictEqual(st(s, ids[0], "practice"), false)
  assert.strictEqual(st(s, ids[0], "mKit"), "spider", "試しただけの Kit が試合に持ち込まれた")
  assert.strictEqual(s.players[ids[0]].opts.creative, false)
  s.until(() => s.eval("M.phase") === "play", 6, "play")
  assert.ok(s.eval(`inArena(P["${ids[0]}"].pos, 0)`))
  assert.strictEqual(s.eval("dummies.length"), 0)
  // 試合中は入れない。試合外の人は入れて、置いた物は試合が終わっても消えない
  s.say(ids[0], "!practice")
  assert.strictEqual(st(s, ids[0], "practice"), false)
  const late = s.join("Late")
  s.secs(1)
  s.say(late, "!practice engineer")
  s.secs(2)
  assert.match(s.players[late].text.RightInfoText, /あと1人で開始/)
  s.hit(late, ids[0]); s.hit(ids[0], late)
  act(s, late, 0)
  assert.strictEqual(s.eval("temps.length"), 1)
  s.say(ids[0], "!stop")
  assert.strictEqual(s.players[ids[0]].opts.creative, true)
  assert.strictEqual(s.eval("temps.length"), 1)
  assert.strictEqual(st(s, late, "practice"), true)
  s.secs(7)
  assert.strictEqual(s.world.size, world(1).world.size)
  // 建築を始めるとロビーへ出す。読み込み直しても人形は残らない
  s.say(ids[0], "!buildmap")
  assert.strictEqual(st(s, late, "practice"), false)
  s.until(() => s.eval("build") === null, 60, "建築")
  s.secs(1)
  s.say(late, "!practice")
  s.secs(2)
  s.load()
  s.secs(3)
  s.say(late, "!practice")
  s.secs(2)
  assert.strictEqual(Object.values(s.meshes).length, 6, "人形か案内役が重複")
  clean(s)
})

test("ロビー: 人数が減るとカウント中止、休憩中は不参加", () => {
  const { s, ids } = lobby(2)
  s.secs(5)
  assert.ok(s.eval("lobbyEndsAt") > 0)
  s.say(ids[1], "!afk")
  s.secs(1.1)
  assert.strictEqual(s.eval("lobbyEndsAt"), 0)
  s.say(ids[1], "!afk")
  s.secs(2)
  s.leave(ids[1])
  s.secs(1.1)
  assert.strictEqual(s.eval("lobbyEndsAt"), 0)
  clean(s)
})

test("練習部屋: 参加を OFF にした人は試合に呼ばれない。ロビーでも切り替えられる", () => {
  const { s, ids } = lobby(3)
  const me = ids[2], p = s.players[me]
  s.say(me, "!practice")
  s.secs(2)
  assert.strictEqual(p.inv[4].customDisplayName, "試合への参加: ON")
  s.use(me, 4)
  s.cb("onPlayerClick", me, true, 1, 1, 1, "Air", null)   // 同じ右クリックが二重に届く
  s.step(2)
  assert.ok(st(s, me, "afk") && p.inv[4].customDisplayName === "試合への参加: OFF")
  assert.match(p.text.RightInfoText, /参加しない/)
  s.until(() => s.eval("M && M.phase") === "play", 40, "開始")
  assert.ok(st(s, me, "practice") && !st(s, me, "inMatch") && st(s, ids[0], "inMatch"))
  assert.ok(s.eval(`inArena(P["${me}"].pos, 0, ROOM)`))
  s.say(ids[0], "!stop")
  s.secs(2)
  // 管理者がすぐ始めても呼ばれない。設定はロビーへ戻っても残る
  s.say(ids[0], "!start infection")
  s.secs(1)
  assert.ok(st(s, me, "practice") && !st(s, me, "inMatch"))
  s.say(ids[0], "!stop")
  s.secs(1)
  s.use(me, 3)
  s.secs(2)
  assert.ok(st(s, me, "afk") && p.inv[5].customDisplayName === "試合への参加: OFF")
  s.use(me, 5)
  s.step(2)
  assert.ok(!st(s, me, "afk") && p.inv[5].customDisplayName === "試合への参加: ON")
  s.until(() => st(s, me, "inMatch"), 40, "参加")
  clean(s)
})

test("ロビー: 外に落ちたら戻す・NPC・持ち物", () => {
  const { s, ids } = lobby(1)
  const npc = s.eval("npcIds.kit")
  assert.strictEqual(Object.values(s.meshes).filter((m) => m.type === "Person").length, 3)
  s.cb("onPlayerAltAction", ids[0], 1, 1, 1, "Air", npc)
  assert.strictEqual(s.players[ids[0]].opened, "kit")
  s.players[ids[0]].pos = [53, 100, 20]
  s.secs(2)
  assert.ok(s.players[ids[0]].pos[1] >= 129.9, String(s.players[ids[0]].pos))
  assert.strictEqual(s.cb("onPlayerAttemptChangeBlock", ids[0]), "preventChange")
  assert.strictEqual(s.cb("onPlayerDropItem", ids[0]), "preventDrop")
  clean(s)
})

test("開始時: 鬼の人数・役割・移動停止・アイテム・速度・矢印", () => {
  for (const [n, oni] of [[2, 1], [5, 1], [6, 2]]) {
    const { s, ids } = lobby(n)
    s.say(ids[0], "!start infection")
    assert.strictEqual(role(s, "oni").length, oni)
    for (const id of ids) s.players[id].move = [1, 0]
    s.secs(3)
    for (const id of ids) assert.ok(Math.hypot(...s.players[id].pos.map((v, i) => v - st(s, id, "hold").pos[i])) < 0.5, "開始前に動けた")
    s.until(() => s.eval("M.phase") === "play", 3, "play")
    for (const id of ids) s.players[id].move = [0, 0]
    s.step(5)
    const o = role(s, "oni")[0], r = role(s, "runner")[0]
    assert.strictEqual(s.players[o].effects.Speed, 1)
    assert.ok(!s.players[r].effects.Speed)
    assert.ok(s.players[o].arrows.target && !s.players[r].arrows.target)
    assert.match(s.players[o].tag, /\[鬼\]/)
    assert.strictEqual(s.players[o].inv[0].item, "Copper Wire")
    assert.strictEqual(s.players[o].inv[1].item, "Cotton")
    assert.match(s.players[o].text.RightInfoText, /役割 {2}鬼/)
    clean(s)
  }
})

test("増え鬼: タッチで鬼化 → 全員鬼で終了・コインと勝利数", () => {
  const { s, ids } = match(4, "infection")
  spread(s, ids)
  s.step()
  const o = role(s, "oni")[0]
  const [r1, r2, r3] = role(s, "runner")
  assert.strictEqual(s.hit(r1, o), "preventDamage")
  assert.strictEqual(st(s, o, "role"), "oni")
  assert.strictEqual(s.hit(o, r1), "preventDamage")
  assert.strictEqual(st(s, r1, "role"), "oni")
  assert.strictEqual(st(s, o, "coins"), 10)
  assert.ok(s.flew(r1, /鬼になった/))
  near(s, o, r2)
  s.step(2)
  assert.strictEqual(st(s, r2, "role"), "oni")
  s.secs(1)
  s.hit(r2, r3)
  assert.strictEqual(s.eval("M.phase"), "result")
  s.secs(2)
  assert.strictEqual(st(s, o, "wins"), 1)
  assert.strictEqual(st(s, r2, "wins"), 1)
  assert.strictEqual(st(s, r1, "wins"), 0)
  assert.strictEqual(st(s, o, "coins"), 20 + 50)
  assert.strictEqual(st(s, r1, "coins"), 10)
  s.secs(6)
  assert.strictEqual(s.eval("M"), null)
  assert.ok(s.players[o].pos[0] > 41 && s.players[o].inv[0].item === "Gold Coin")
  assert.ok(!s.players[o].effects.Speed)
  clean(s)
})

test("増え鬼: 時間切れで逃走者の勝ち・生存コイン", () => {
  const { s, ids } = match(3, "infection")
  spread(s, ids)
  const [r1] = role(s, "runner")
  const t = s.t
  s.until(() => s.eval("M.phase") === "result", 130, "時間切れ")
  assert.ok(Math.abs(s.t - t - 120000) < 1000, "試合時間 " + (s.t - t))
  s.secs(2)
  assert.strictEqual(st(s, r1, "wins"), 1)
  assert.ok([55, 60].includes(st(s, r1, "coins") - 50), "生存コイン " + st(s, r1, "coins"))
  assert.ok(s.flew(r1, /\+5 コイン/) && s.flew(r1, /残り30秒/))
  clean(s)
})

test("爆弾鬼: 渡す・1秒のやり返し防止・20秒で爆発・最後の1人が勝ち", () => {
  const { s, ids } = match(3, "hot_potato")
  spread(s, ids)
  s.step()
  const b = role(s, "bomb")[0]
  const [a1] = role(s, "alive")
  s.hit(b, a1)
  assert.strictEqual(st(s, a1, "role"), "bomb")
  s.hit(a1, b)
  assert.strictEqual(st(s, b, "role"), "alive", "1秒以内は返せない")
  assert.ok(!s.players[b].nodes.HeadMesh && s.players[a1].nodes.HeadMesh === "Moonstone Explosive")
  s.secs(1.1)
  s.hit(a1, b)
  assert.strictEqual(st(s, b, "role"), "bomb")
  s.until(() => role(s, "spec").length === 1, 31, "爆発")
  assert.strictEqual(st(s, b, "role"), "spec")
  assert.strictEqual(s.players[b].opts.canFly, true)
  assert.strictEqual(s.players[b].set.canSee, false)
  s.step(10)
  spread(s, ids.filter((i) => i !== b))
  const t = s.t
  assert.strictEqual(role(s, "bomb").length, 1)
  const last = role(s, "alive")[0]
  s.until(() => s.eval("M.phase") === "result", 31, "決着")
  assert.ok(s.t - t > 18000)
  s.secs(8)
  assert.strictEqual(st(s, last, "wins"), 1)
  assert.strictEqual(st(s, b, "wins"), 0)
  assert.ok(st(s, b, "coins") >= 10)
  assert.strictEqual(s.players[b].set.canSee, true)
  assert.strictEqual(s.players[b].opts.canFly, false)
  clean(s)
})

test("氷鬼: 氷漬け・移動不可・救出・全員凍結で鬼の勝ち", () => {
  const { s, ids } = match(4, "freeze_tag")
  spread(s, ids)
  s.step()
  const o = role(s, "oni")[0]
  const [a, b, c] = role(s, "runner")
  s.hit(o, a)
  assert.strictEqual(st(s, a, "role"), "frozen")
  s.step(2)
  assert.match(s.players[a].tag, /\[氷漬け\]/)
  assert.strictEqual(s.players[a].nodes.TorsoNode, "Ice")
  assert.match(s.players[a].text.RightInfoText, /氷漬け/)
  const p = s.players[a].pos.slice()
  s.players[a].move = [1, 1]; s.players[a].jump = true
  s.use(a, 0)
  s.secs(2)
  assert.ok(Math.hypot(s.players[a].pos[0] - p[0], s.players[a].pos[2] - p[2]) < 0.6, "凍っているのに動けた")
  s.players[a].move = [0, 0]; s.players[a].jump = false
  const before = st(s, b, "coins")
  near(s, b, a)
  s.step(2)
  assert.strictEqual(st(s, a, "role"), "runner")
  assert.strictEqual(st(s, b, "coins"), before + 10)
  assert.ok(!s.players[a].nodes.TorsoNode && s.players[a].opts.speedMultiplier === RUN && s.players[a].opts.cameraTint === null)
  s.hit(o, a)
  assert.strictEqual(st(s, a, "role"), "runner", "復活直後は1秒守られる")
  s.secs(1.1)
  spread(s, ids)
  for (const r of [a, b, c]) s.hit(o, r)
  assert.strictEqual(s.eval("M.phase"), "result")
  s.secs(2)
  assert.strictEqual(st(s, o, "wins"), 1)
  assert.strictEqual(st(s, a, "wins"), 0)
  assert.ok(!s.players[a].nodes.TorsoNode)
  clean(s)
})

test("氷鬼: 時間切れで動ける人がいれば逃走者全員の勝ち", () => {
  const { s, ids } = match(3, "freeze_tag")
  spread(s, ids)
  const [a, b] = role(s, "runner")
  s.hit(role(s, "oni")[0], a)
  s.until(() => s.eval("M.phase") === "result", 125, "時間切れ")
  s.secs(1)
  assert.strictEqual(st(s, a, "wins"), 1)
  assert.strictEqual(st(s, b, "wins"), 1)
  clean(s)
})

test("王冠: 1秒1点・奪取・奪い返し防止・矢印・最多得点の勝ち", () => {
  const { s, ids } = match(3, "crown_tag")
  spread(s, ids)
  s.step(5)
  const k = role(s, "crown")[0]
  const [a, b] = role(s, "chaser")
  assert.match(s.players[k].tag, /\[王冠\]/)
  assert.ok(s.players[a].arrows.target && s.players[b].arrows.target && !s.players[k].arrows.target)
  s.secs(10)
  assert.ok(Math.abs(st(s, k, "points") - 10) <= 1)
  assert.ok(st(s, k, "coins") >= 3)
  s.hit(a, k)
  assert.strictEqual(st(s, a, "role"), "crown")
  assert.strictEqual(st(s, a, "coins"), 10)
  s.hit(b, a)
  assert.strictEqual(st(s, a, "role"), "crown", "1秒以内は奪えない")
  s.until(() => s.eval("M.phase") === "result", 125, "時間切れ")
  s.secs(1)
  assert.strictEqual(st(s, a, "wins"), 1)
  assert.strictEqual(st(s, k, "wins"), 0)
  assert.ok(Math.abs(st(s, a, "points") + st(s, k, "points") - 120) <= 2)
  clean(s)
})

test("同じ相手との往復では報酬が増え続けない", () => {
  const { s, ids } = match(2, "crown_tag")
  spread(s, ids)
  s.step()
  for (let i = 0; i < 7; i++) { s.hit(ids[0], ids[1]); s.hit(ids[1], ids[0]); s.secs(1.05) }
  assert.ok(st(s, ids[0], "coins") + st(s, ids[1], "coins") <= 10 * 2 + 6, "コイン " + st(s, ids[0], "coins") + "," + st(s, ids[1], "coins"))
  clean(s)
})

test("途中退出: 鬼・爆弾・王冠の引き継ぎと人数不足", () => {
  for (const [mode, r] of [["infection", "oni"], ["freeze_tag", "oni"], ["hot_potato", "bomb"], ["crown_tag", "crown"]]) {
    const { s, ids } = match(4, mode)
    spread(s, ids)
    s.leave(role(s, r)[0])
    s.step(3)
    assert.strictEqual(role(s, r).length, 1, mode)
    assert.strictEqual(s.eval("M.phase"), "play")
    s.leave(role(s, r)[0])
    s.leave(role(s, r)[0])
    assert.strictEqual(s.eval("M.phase"), "result", mode)
    s.secs(9)
    assert.strictEqual(s.eval("M"), null)
    const left = Object.keys(s.players)[0]
    assert.strictEqual(st(s, left, "wins"), mode === "hot_potato" ? 1 : 0)
    assert.ok(st(s, left, "coins") >= 10)
    clean(s)
    // 開始前のカウント中に抜けた場合
    const m = lobby(2)
    m.s.say(m.ids[0], "!start " + mode)
    m.s.secs(1)
    m.s.leave(m.ids[1])
    m.s.secs(2)
    assert.ok(m.s.eval("M.phase") === "result" && st(m.s, m.ids[0], "hold") === null)
    m.s.secs(6)
    assert.strictEqual(m.s.eval("M"), null)
    m.s.leave(m.ids[0])
    m.s.secs(2)
    clean(m.s)
  }
})

// --- 能力 ---
// 0 番のプレイヤーを逃走者にして、指定の場所から能力を使わせる
function ability(kit, slot, at, dir, o = {}) {
  const { s, ids } = match(o.n || 3, o.mode || "infection", { kit })
  spread(s, ids)
  const me = role(s, o.role || "runner")[0]
  const others = ids.filter((i) => i !== me)
  put(s, me, ...at)
  aim(s, me, dir)
  s.step(3)
  if (o.before) o.before(s, me, others)
  const from = s.players[me].pos.slice()
  act(s, me, slot)
  return { s, me, others, from, p: s.players[me] }
}
const cd = (s, me, slot) => (st(s, me, "cd")[slot] - s.t) / 1000

test("スパイダー: フックで足場の上・柱・天井へ飛び、クールタイムを表示", () => {
  // 地上からタワー1階の縁
  let r = ability("spider", 0, [5.5, 0, 25.5], [1, 0.4, 0])
  assert.ok(Math.abs(cd(r.s, r.me, "main") - 1.8) < 0.06)
  assert.ok(Object.values(r.s.meshes).some((m) => m.type === "Box"), "ワイヤーが無い")
  r.s.secs(1.6)
  assert.ok(r.p.pos[1] >= 125 && r.p.pos[0] > 12, "縁に乗れない " + r.p.pos)
  assert.ok(!Object.values(r.s.meshes).some((m) => m.type === "Box"), "ワイヤーが残る")
  clean(r.s)
  // 遠くの柱の上
  r = ability("spider", 0, [2.5, 0, 14.5], [6.5, 16, -4.5])
  r.s.secs(1.8)
  console.log("    柱へのフックの着地点:", r.p.pos.map((v) => v.toFixed(1)).join(", "))
  assert.ok(r.p.pos[1] > 122)
  clean(r.s)
  // 真上の天井、真下
  for (const d of [[0.01, 1, 0], [0.3, -1, 0], [1, 0.1, 0.2], [-1, 0.6, 0.4], [0.2, 0.9, -1]]) {
    r = ability("spider", 0, [3.5, 0, 20.5 - 9], d)
    r.s.secs(2)
    assert.ok(r.s.eval(`inArena([${r.p.pos}], 0)`), "外に出た " + r.p.pos)
    clean(r.s)
  }
})

test("スパイダー: ウェブは6ブロック以内の敵だけを2.5秒遅くする", () => {
  let r = ability("spider", 1, [20.5, 0, 3.5], [0, 0, 1], { before: (s, me, ot) => ot.forEach((o, i) => put(s, o, 5.5 + i * 25, 0, 36.5)) })
  assert.strictEqual(cd(r.s, r.me, "sub") < 0, true, "対象がいないのに消費した")
  r = ability("spider", 1, [20.5, 0, 3.5], [0, 0, 1], { before: (s, me, ot) => ot.forEach((o, i) => put(s, o, 20.5 + (i ? -4 : 4), 0, 3.5)) })
  const oni = role(r.s, "oni")[0], ally = role(r.s, "runner").filter((i) => i !== r.me)[0]
  r.s.step(2)
  assert.ok(r.p.opts.speedMultiplier <= 1.04 * RUN && r.p.opts.speedMultiplier >= RUN && r.s.players[oni].opts.speedMultiplier <= 0.31 * RUN && r.s.players[ally].opts.speedMultiplier === RUN)
  assert.ok(r.s.players[oni].effects.Slowness)
  r.s.secs(2.6)
  assert.ok(r.s.players[oni].opts.speedMultiplier === RUN && !r.s.players[oni].effects.Slowness)
  clean(r.s)
})

test("ランナー: ダッシュの距離・空中・加速", () => {
  let r = ability("runner", 0, [3.5, 0, 36.5], [1, 0, 0])
  r.s.secs(0.8)
  const d = r.p.pos[0] - r.from[0]
  console.log("    エアダッシュの移動距離:", d.toFixed(1))
  assert.ok(d > 8 && d < 20)
  r = ability("runner", 1, [3.5, 0, 36.5], [1, 0, 0])
  r.s.step()
  assert.ok(r.p.opts.speedMultiplier > 1.5 * RUN && r.p.effects.Speed)
  r.s.secs(4.1)
  assert.ok(Math.abs(r.p.opts.speedMultiplier - 1.06 * RUN) < 0.001 && !r.p.effects.Speed)
  clean(r.s)
})

test("ジャンパー: 待ち時間なしの3段ジャンプ・特大ジャンプ", () => {
  let r = ability("jumper", 0, [3.5, 0, 36.5], [1, 0, 0])
  assert.strictEqual(st(r.s, r.me, "airMoves"), 1)
  r.s.step(4); r.s.tapJump(r.me)
  assert.strictEqual(st(r.s, r.me, "airMoves"), 2)
  assert.strictEqual(r.p.opts.airJumpCount, 2)   // もう使い切った
  r.s.step(4)
  const vy = r.p.vel[1]
  r.s.tapJump(r.me)
  assert.ok(r.p.vel[1] < vy, "4段目が出た")
  r.s.until(() => r.p.ground, 5, "着地")
  r.s.step(2)
  r.s.airJump(r.me)
  assert.strictEqual(st(r.s, r.me, "airMoves"), 1, "着地してすぐ使えない")
  assert.strictEqual(r.p.opts.fallDamage, false)
  r = ability("jumper", 1, [20.5, 0, 9.5], [0, 1, 0])
  let top = 0
  for (let i = 0; i < 40; i++) { r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  console.log("    スーパージャンプの高さ:", top.toFixed(1))
  assert.ok(top > 9 && top < 16)
  r.s.secs(6)
  assert.strictEqual(r.p.hp, 100)
  clean(r.s)
})

test("ニンジャ: 平地ステップ・壁キック (能力とジャンプ)・煙玉", () => {
  let r = ability("ninja", 0, [3.5, 0, 36.5], [1, 0, 0])
  r.s.secs(0.6)
  assert.ok(r.p.pos[0] - r.from[0] > 4, "ステップ " + r.p.pos)
  // 2枚壁の間 (x = 18..22) を、ジャンプだけで登る
  r = ability("ninja", 1, [18.6, 0, 7.5], [-1, 0, 0])
  assert.ok(r.p.effects.Invisible === undefined)
  r.s.step()
  assert.ok(r.p.effects.Invisible && r.p.opts.speedMultiplier > 1.3 * RUN)
  assert.strictEqual(r.p.tag, "")
  r.s.secs(3.1)
  assert.ok(!r.p.effects.Invisible && r.p.tag !== "")
  let top = 0
  for (let i = 0; i < 120; i++) { r.p.jump = i % 3 !== 0; r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  console.log("    壁キックだけで登れた高さ:", top.toFixed(1))
  assert.ok(top > 5, "壁キックで登れない " + top)
  clean(r.s)
  // 空中 + 壁際で通常能力
  r = ability("ninja", 1, [16.4, 4, 7.5], [1, 0, 0])
  put(r.s, r.me, 16.4, 5, 7.5); r.s.step(4)
  r.from = r.p.pos.slice()
  r.s.tapJump(r.me)
  r.s.step(6)
  assert.ok(r.p.pos[0] < r.from[0] - 1 && r.p.pos[1] > r.from[1] + 0.5, "壁の反対 + 上へ飛ばない")
  clean(r.s)
})

test("ニンジャ: 壁に密着していても壁キックが出る (通知あり・通知なし・壁を足場と報告される場合)", () => {
  for (const [silent, wallAsFloor] of [[false, false], [true, false], [false, true], [true, true]]) {
    const { s, me, p } = ability("ninja", 1, [16.4, 0, 7.5], [1, 0, 0])
    s.noAirJumpEvent = silent
    // 実機では体が壁へわずかにめり込んだ位置が届くことがある
    const api = s.api, pos = api.getPosition, stand = api.getBlockCoordinatesPlayerStandingOn
    api.getPosition = (id) => { const q = pos(id); if (id === me && q[0] > 16.6 && q[0] < 17) q[0] = 16.76; return q }
    if (wallAsFloor) api.getBlockCoordinatesPlayerStandingOn = (id) => { const b = stand(id), q = p.pos; return b.length || id !== me || q[0] < 16.6 || q[0] > 17 ? b : [[17, Math.floor(q[1]) - 1, 7]] }
    const why = "通知なし " + silent + " 壁を足場と報告 " + wallAsFloor
    put(s, me, 16.69, 5.5, 7.5); p.move = [1, 0]
    s.step(8)
    const hint = JSON.stringify(p.opts.crosshairText)
    const y = p.pos[1]
    s.tapJump(me); p.move = [0, 0]
    s.step(5)
    assert.ok(st(s, me, "kickAt") > 0 && p.pos[0] < 15.7 && p.pos[1] > y + 1, "壁キックが出ない: " + why + " " + p.pos)
    assert.match(hint, /壁キック/, why)
    clean(s)
  }
})

test("テレポーター: ブリンクは壁に埋まらず外にも出ない・スワップ", () => {
  let r = ability("teleporter", 0, [3.5, 0, 36.5], [1, 0, 0])
  assert.ok(r.p.pos[0] - r.from[0] > 6.5 && r.p.pos[0] - r.from[0] < 8.5, "ブリンク " + r.p.pos)
  const { s, me, p } = r
  let n = 0
  for (let i = 0; i < 400; i++) {
    const at = [1 + Math.random() * 38, Math.random() * 19, 1 + Math.random() * 38]
    if (!s.free([at[0], 120 + at[1], at[2]])) continue
    put(s, me, ...at)
    aim(s, me, [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5])
    s.eval(`fire(P["${me}"], "main")`)
    assert.ok(s.free(p.pos) && s.eval(`inArena([${p.pos}], 0)`), "埋まった " + p.pos)
    n++
  }
  assert.ok(n > 200)
  clean(s)
  let target = null
  r = ability("teleporter", 1, [3.5, 0, 36.5], [1, 0, 0.05], { mode: "crown_tag", role: "chaser", before: (s, me, ot) => { put(s, ot[0], 15.5, 0, 37); put(s, ot[1], 30.5, 0, 36.5); target = ot[0] } })
  assert.ok(Math.abs(r.p.pos[0] - 15.5) < 0.1 && Math.abs(r.s.players[target].pos[0] - 3.5) < 0.1, "入れ替わらない")
  clean(r.s)
})

test("クロノ: 二段ジャンプは着地するたび1回。リワインドの待ち時間とは無関係で、説明文には出ない", () => {
  const height = (kit, noEvent) => {
    const { s, ids } = match(3, "infection", { kit })
    spread(s, ids)
    const me = role(s, "runner")[0], p = s.players[me]
    s.noAirJumpEvent = noEvent
    const tops = []
    for (let n = 0; n < 2; n++) {   // 2 回目は着地してからもう一度できることの確認
      put(s, me, 10.5, 0, 36.5); s.step(4)
      let top = 0
      const seen = () => { top = Math.max(top, p.pos[1] - 120) }
      s.airJump(me); seen()
      for (let i = 0; i < 6; i++) { s.step(); seen() }
      const moves = st(s, me, "airMoves")
      s.tapJump(me); s.tapJump(me); seen()   // 3 回目のジャンプは出ない
      assert.strictEqual(st(s, me, "airMoves"), moves, kit + " 3段目が出た")
      for (let i = 0; i < 40; i++) { s.step(); seen() }
      assert.ok(p.ground)
      tops.push(top)
    }
    assert.strictEqual(st(s, me, "cd").main, 0, "リワインドの待ち時間が始まった")
    if (kit === "chrono") {
      assert.ok(!/二段|ジャンプ/.test(s.eval("kitText(KITS.chrono)")))
      act(s, me, 0)
      assert.ok(st(s, me, "cd").main > s.t)
      s.airJump(me)
      assert.strictEqual(st(s, me, "airMoves"), 1, "待ち時間中に二段ジャンプできない")
      s.until(() => p.ground, 5, "着地")
    }
    clean(s)
    return tops
  }
  const plain = height("engineer")
  for (const noEvent of [false, true]) {
    const tops = height("chrono", noEvent)
    console.log("    高さ: 1段 " + plain[0].toFixed(1) + "  クロノ " + tops.map((v) => v.toFixed(1)).join(", "))
    for (const v of tops) assert.ok(v > plain[0] + 1, "二段目が高くない")
  }
})

test("クロノ: 3秒前の位置へ戻る・タイムストップ", () => {
  const { s, ids } = match(3, "infection", { kit: "chrono" })
  spread(s, ids)
  const me = role(s, "runner")[0], oni = role(s, "oni")[0]
  put(s, me, 3.5, 0, 36.5)
  s.players[me].move = [1, 0]
  s.secs(5)
  const h = s.players[me].pos.slice()
  act(s, me, 0)
  const back = h[0] - s.players[me].pos[0]
  s.players[me].move = [0, 0]
  assert.ok(back > 6 || s.players[me].pos[0] < h[0], "戻らない " + back)
  assert.ok(Math.abs(cd(s, me, "main") - 5) < 0.06)
  s.step(5)
  const p = s.players[me].pos
  put(s, oni, p[0] + 4, p[1] - 120, p[2])
  s.step()
  act(s, me, 1)
  s.step()
  assert.ok(s.players[oni].opts.speedMultiplier <= 0.41 * RUN)
  clean(s)
})

test("ブラスター: ロケットジャンプ・衝撃波", () => {
  let r = ability("blaster", 0, [10.5, 0, 36.5], [1, -0.5, 0])
  let top = 0
  for (let i = 0; i < 30; i++) { r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  assert.ok(top > 5 && r.p.pos[0] > r.from[0] + 5, "前の上空へ飛ばない " + top)
  assert.strictEqual(r.p.opts.fallDamage, true)
  r = ability("blaster", 1, [20.5, 0, 36.5], [1, 0, 0], { before: (s, me, ot) => { put(s, ot[0], 23.5, 0, 36.5); put(s, ot[1], 17.5, 0, 36.5) } })
  let up = 0
  for (let i = 0; i < 12; i++) { r.s.step(); up = Math.max(up, r.s.players[r.others[0]].pos[1] - 120) }
  assert.ok(up > 1.5 && r.s.players[r.others[0]].pos[0] > 26 && r.s.players[r.others[1]].pos[0] < 15, "吹き飛ばない")
  clean(r.s)
})

test("エンジニア: バウンスパッドは空気だけに置き5秒で消える・ゲートは味方だけ加速", () => {
  let r = ability("engineer", 0, [20.5, 0, 36.5], [1, 0, 0])
  assert.strictEqual(r.s.block(20, 120, 36), "Block of Emerald")
  let top = 0
  for (let i = 0; i < 30; i++) { r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  console.log("    バウンスパッドの高さ:", top.toFixed(1))
  assert.ok(top > 6)
  // 他の人が踏む
  const o = r.others[0]
  put(r.s, o, 20.5, 3, 36.5)
  top = 0
  for (let i = 0; i < 40; i++) { r.s.step(); top = Math.max(top, r.s.players[o].pos[1] - 120) }
  assert.ok(top > 6, "他の人が跳ねない " + top)
  r.s.secs(3)
  assert.strictEqual(r.s.block(20, 120, 36), "Air")
  clean(r.s)
  r = ability("engineer", 1, [10.5, 0, 36.5], [1, 0, 0])
  assert.strictEqual(r.s.block(10, 120, 36), "Yellow Carpet")
  r.s.step(2)
  assert.ok(r.p.opts.speedMultiplier >= 1.4 * RUN)
  const oni = role(r.s, "oni")[0], ally = role(r.s, "runner").filter((i) => i !== r.me)[0]
  put(r.s, r.me, 20.5, 0, 36.5)
  put(r.s, ally, 10.5, 0, 36.5)
  r.s.step(2)
  assert.ok(r.s.players[ally].opts.speedMultiplier >= 1.4 * RUN)
  put(r.s, ally, 30.5, 0, 36.5)
  put(r.s, oni, 10.5, 0, 36.5)
  r.s.step(2)
  assert.strictEqual(r.s.players[oni].opts.speedMultiplier, RUN)
  // 試合が終わったら、時間前でも片付く
  r.s.say("p1", "!stop")
  const w = world(1).world
  for (const [k, v] of r.s.world) assert.strictEqual(w.get(k), v, "残ったブロック " + k)
  assert.strictEqual(w.size, r.s.world.size)
  clean(r.s)
})

test("新しいKit: フロスト・ガーディアン・マグネット", () => {
  // 氷の道: 空中では足場になり、時間で消える
  let r = ability("frost", 1, [10.5, 0, 36.5], [1, 0, 0], { before: (s, me, ot) => { put(s, ot[0], 16.5, 0, 36.5); put(s, ot[1], 4.5, 0, 36.5) } })
  const oni = role(r.s, "oni")[0]
  r.s.step(2)
  assert.strictEqual(r.s.players[oni].opts.speedMultiplier <= 0.21 * RUN, r.s.players[oni].pos[0] > 10, "前の敵だけが遅くなる")
  put(r.s, r.me, 10.5, 6, 36.5); r.s.step(1)
  act(r.s, r.me, 0)
  r.s.step(8)
  assert.ok(r.p.ground && r.p.pos[1] > 124, "氷の道に乗れない " + r.p.pos)
  assert.strictEqual([...r.s.world.values()].filter((b) => b === "Ice").length > 20, true)
  assert.ok(st(r.s, r.me, "boostMul") >= 1.5)
  r.s.secs(5)
  assert.strictEqual([...r.s.world.values()].filter((b) => b === "Ice").length, 0)
  put(r.s, r.me, 10.5, 0, 36.5); r.s.secs(1)
  r.s.eval(`P["${r.me}"].cd.main = 0`); act(r.s, r.me, 0)
  assert.ok(r.s.free(r.p.pos) && [...r.s.world].some(([k, b]) => b === "Ice" && k.split(",")[1] === "123"), "地上で坂にならない")
  clean(r.s)
  // 壁は人を埋めず、バリア中はタッチされない
  r = ability("guardian", 0, [10.5, 0, 36.5], [1, 0, 0], { before: (s, me, ot) => put(s, ot[0], 12.5, 0, 36.5) })
  assert.ok(r.s.free(r.p.pos) && r.s.free(r.s.players[r.others[0]].pos), "壁に埋まった")
  assert.strictEqual(r.s.block(12, 120, 37), "Light Blue Glass")
  assert.strictEqual(r.s.block(12, 123, 38), "Light Blue Glass", "壁が小さい")
  r.s.secs(3.2)
  assert.strictEqual(r.s.block(12, 120, 37), "Light Blue Glass", "壁が早く消えた")
  r.s.secs(1.5)
  assert.strictEqual(r.s.block(12, 120, 37), "Air")
  act(r.s, r.me, 1)
  r.s.hit(role(r.s, "oni")[0], r.me); r.s.step()
  assert.strictEqual(st(r.s, r.me, "role"), "runner")
  r.s.secs(3)
  r.s.hit(role(r.s, "oni")[0], r.me); r.s.step()
  assert.strictEqual(st(r.s, r.me, "role"), "runner", "バリアが早く切れた")
  r.s.secs(0.6)
  r.s.hit(role(r.s, "oni")[0], r.me); r.s.step()
  assert.strictEqual(st(r.s, r.me, "role"), "oni", "バリアが切れない")
  clean(r.s)
  // 相手へ飛ぶ。磁場は鬼なら引き寄せ、逃走者なら押し返す
  r = ability("magnet", 0, [5.5, 0, 36.5], [1, 0, 0], { before: (s, me, ot) => { put(s, ot[0], 17.5, 0, 36.5) } })
  r.s.step(8)
  assert.ok(r.p.pos[0] > 12, "飛ばない " + r.p.pos)
  for (const who of ["oni", "runner"]) {
    r = ability("magnet", 1, [20.5, 0, 36.5], [1, 0, 0], { role: who, before: (s, me, ot) => ot.forEach((o) => put(s, o, 25.5, 0, 36.5)) })
    const o = r.others.find((i) => (st(r.s, i, "role") === "oni") !== (who === "oni"))
    r.s.step(4)
    assert.ok(who === "oni" ? r.s.players[o].pos[0] < 24.5 : r.s.players[o].pos[0] > 26.5, who + " " + r.s.players[o].pos)
    clean(r.s)
  }
})

test("新しいKit: グライダー・ファントム・サンダー", () => {
  let r = ability("glider", 1, [3.5, 0, 36.5], [1, 0, 0])
  let top = 0
  for (let i = 0; i < 22; i++) { r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  console.log("    上昇気流の高さ: " + top.toFixed(1))
  assert.ok(top > 10, "上昇気流 " + top)
  const x = r.p.pos[0], y = r.p.pos[1]
  act(r.s, r.me, 0)
  r.s.secs(2)
  assert.ok(r.p.pos[0] - x > 22 && r.p.pos[1] > y - 4, "滑空しない " + [r.p.pos[0] - x, r.p.pos[1] - y])
  r.s.secs(4)
  assert.ok(r.p.ground && r.p.hp === 100)
  clean(r.s)
  // 地上からもそのまま飛び立てる
  r = ability("glider", 0, [3.5, 0, 36.5], [1, 0, 0])
  assert.ok(r.p.pos[1] < 120.6)
  r.s.secs(1.5)
  console.log("    地上からの滑空 1.5秒: 前へ " + (r.p.pos[0] - r.from[0]).toFixed(1) + "  高さ " + (r.p.pos[1] - 120).toFixed(1))
  assert.ok(r.p.pos[0] - r.from[0] > 20 && r.p.pos[1] > 124, "地上から滑空しない")
  clean(r.s)
  // 2枚壁 (x = 17) を通り抜ける。外の壁は通り抜けない
  r = ability("phantom", 0, [15.5, 0, 7.5], [1, 0, 0])
  assert.ok(r.p.pos[0] > 18, "通り抜けない " + r.p.pos)
  assert.ok(r.s.free(r.p.pos))
  for (const [px, d] of [[1, [-1, 0, 0]], [39, [1, 0, 0]]]) {
    r = ability("phantom", 0, [px, 0, 30.5], d)
    r.s.secs(1)
    assert.ok(r.s.eval(`inArena([${r.p.pos}], 0)`) && r.s.free(r.p.pos), "外に出た " + r.p.pos)
  }
  act(r.s, r.me, 1); r.s.step()
  assert.ok(r.p.effects.Invisible)
  r.s.secs(3)
  assert.ok(!r.p.effects.Invisible)
  clean(r.s)
  r = ability("thunder", 1, [10.5, 0, 36.5], [1, 0, 0], { before: (s, me, ot) => { put(s, role(s, "oni")[0], 18.5, 0, 36.5); put(s, ot.find((i) => st(s, i, "role") === "runner"), 4.5, 0, 3.5) } })
  r.s.step()
  assert.ok(r.s.players[role(r.s, "oni")[0]].opts.speedMultiplier <= 0.16 * RUN)
  act(r.s, r.me, 0)
  r.s.step(5)
  assert.ok(!r.p.ground && r.p.pos[1] > 121, "地上から跳び上がらない")
  r.s.step(12)
  assert.ok(r.p.ground && r.p.opts.speedMultiplier >= 1.55 * RUN && r.p.hp === 100, "着地で加速しない")
  // 空中で使うとすぐ落ちる
  r.s.secs(5)
  put(r.s, r.me, 10.5, 12, 36.5); r.s.step(2)
  act(r.s, r.me, 0)
  r.s.step(11)
  assert.ok(r.p.ground && r.p.pos[1] < 120.1 && r.p.opts.speedMultiplier >= 1.55 * RUN && r.p.hp === 100, "空中から急降下しない " + r.p.pos)
  clean(r.s)
})

test("罠師: 罠は敵に見えず、同時に3個まで。かかると光って3秒氷漬け", () => {
  const { s, ids } = match(4, "infection", { kit: "trapper" })
  spread(s, ids)
  const [me, pal] = role(s, "runner"), oni = role(s, "oni")[0], p = s.players[me], foe = s.players[oni]
  const n = (id) => Object.keys(s.players[id].arrows).filter((k) => k.startsWith("trap")).length
  const again = () => s.eval(`P["${me}"].cd.main = P["${me}"].cd.sub = 0; P["${me}"].lastAlt = 0`)
  s.step()
  assert.ok(Math.abs(p.opts.speedMultiplier - 1.12 * RUN) < 0.001, "足が速くない")
  const size = s.world.size, meshes = Object.keys(s.meshes).length
  const at = [[8.5, 36.5], [16.5, 36.5], [24.5, 36.5], [32.5, 36.5]]
  at.forEach(([x, z], i) => {
    put(s, me, x, 0, z); s.step(); act(s, me, 0); s.step(); again()
    assert.strictEqual(n(me), Math.min(i + 1, 3), "罠の数")
  })
  assert.strictEqual(n(pal), 3, "味方に見えない")
  assert.strictEqual(n(oni), 0, "敵に見えている")
  assert.ok(s.world.size === size && Object.keys(s.meshes).length === meshes, "敵にも見える物が置かれた")
  s.secs(1)
  // 1 個目は消えているので、かからない
  put(s, oni, 8.5, 0, 36.5); s.secs(0.5)
  assert.ok(!s.eval(`iced(P["${oni}"])`), "古い罠が残っている")
  // 味方と自分はかからない。敵は 2.2 ブロック離れていてもかかる
  put(s, pal, 16.5, 0, 36.5); s.step(2)
  assert.ok(!s.eval(`iced(P["${pal}"])`) && n(me) === 3)
  put(s, pal, 2.5, 0, 3.5)
  put(s, oni, 24.5, 0, 34.3); foe.vel = [9, 0, 0]; s.step(2)
  assert.ok(s.eval(`iced(P["${oni}"])`), "かからない")
  assert.ok(foe.opts.speedMultiplier < 0.01 && foe.opts.jumpAmount < 0.01)
  assert.strictEqual(foe.set.overlayColour, "#7fdfff", "光らない")
  assert.strictEqual(n(me), 2); assert.strictEqual(n(pal), 2)
  // 凍った鬼はタッチも能力も使えない。弱いスローで早く溶けない
  s.hit(oni, me); s.step()
  assert.strictEqual(st(s, me, "role"), "runner")
  act(s, oni, 0)
  assert.strictEqual(st(s, oni, "cd").main, 0)
  s.eval(`slow(P["${oni}"], 0.5, 100)`)
  const x = foe.pos[0]; foe.move = [1, 0]
  s.secs(2.6)
  assert.ok(Math.abs(foe.pos[0] - x) < 0.6 && s.eval(`iced(P["${oni}"])`))
  s.secs(0.5); foe.move = [0, 0]
  assert.ok(!s.eval(`iced(P["${oni}"])`) && foe.opts.speedMultiplier >= RUN && foe.set.overlayColour !== "#7fdfff", "溶けない")
  s.hit(oni, pal); s.step()
  assert.strictEqual(st(s, pal, "role"), "oni")
  s.secs(1)
  assert.strictEqual(n(pal), 0, "敵になった人に罠が見えたまま")
  // 起爆: 広い範囲の敵を凍らせる
  s.secs(1)
  put(s, oni, 16.5, 0, 32.3); put(s, pal, 2.5, 0, 3.5); put(s, me, 8.5, 0, 25.5); s.step(2)
  assert.ok(!s.eval(`iced(P["${oni}"])`))
  again(); act(s, me, 1); s.step()
  assert.ok(s.eval(`iced(P["${oni}"])`) && n(me) === 1, "起爆しない")
  again(); act(s, me, 1)
  assert.strictEqual(st(s, me, "cd").sub, 0, "空振りで待ち時間が始まった")
  // 持ち主が抜けたら罠も消える
  s.leave(me); s.secs(0.2)
  assert.strictEqual(s.eval("traps.length"), 0)
  clean(s)
})

test("コンボ: スライディング・スライドジャンプ・着地ジャンプをつなぐと速くなり、5つで能力が戻る", () => {
  const { s, ids } = match(3, "infection", { kit: "engineer" })
  spread(s, ids)
  const me = role(s, "runner")[0], p = s.players[me]
  const n = () => st(s, me, "combo")
  const start = () => { p.crouch = false; p.move = [0, 0]; p.jump = false; put(s, me, 3.5, 0, 36.5); s.eval(`P["${me}"].combo = 0; P["${me}"].slideAt = 0`); s.step(8) }
  // 立ったまましゃがんでも滑らない
  start(); p.crouch = true; s.step(4)
  assert.strictEqual(n(), 0)
  // 走りながらしゃがむと、走るより遠くへ進む。押しっぱなしで 2 回は滑らない
  const dash = (crouch) => { start(); p.move = [1, 0]; s.step(8); const x = p.pos[0]; p.crouch = crouch; s.step(8); return p.pos[0] - x }
  const run = dash(false), slide = dash(true)
  assert.ok(slide > run * 1.15 && n() === 1, "滑らない " + slide + " / " + run)
  s.secs(1.5)
  assert.strictEqual(n(), 1)
  // 滑っている間のジャンプは、普通のジャンプより遠くて高い
  const leap = (crouch) => {
    start(); p.move = [1, 0]; s.step(8); p.crouch = crouch; s.step(4)
    const x = p.pos[0]; let top = 0
    p.jump = true; s.step(); p.jump = false
    for (let i = 0; i < 40 && !p.ground; i++) { s.step(); top = Math.max(top, p.pos[1] - 120) }
    return [p.pos[0] - x, top]
  }
  const plain = leap(false), big = leap(true)
  console.log("    走り " + run.toFixed(1) + " / スライディング " + slide.toFixed(1) + "   ジャンプ " + plain.map((v) => v.toFixed(1)) + " / スライドジャンプ " + big.map((v) => v.toFixed(1)))
  assert.ok(big[0] > plain[0] * 1.25 && big[1] > plain[1] + 0.8 && n() === 2, "大ジャンプにならない")
  assert.ok(p.opts.speedMultiplier > 1.05 * RUN && /2 COMBO/.test(p.text.middleTextLower), p.text.middleTextLower)
  // 着地した瞬間に跳ぶとつながり、能力も足すと 5 コンボで能力がすぐ戻る
  s.step(2); p.jump = true; s.step(); p.jump = false
  assert.strictEqual(n(), 3, "着地ジャンプが数えられない")
  s.until(() => p.ground, 3, "着地"); s.step(8)
  put(s, me, 10.5, 0, 36.5); p.move = [0, 0]; s.step()
  act(s, me, 0)
  assert.ok(n() >= 5, "コンボ " + n())
  s.step()
  assert.ok(st(s, me, "cd").main <= s.t, "能力が戻らない")
  // 何もしないとすぐ終わる。最高記録は残る
  const best = n()
  put(s, me, 20.5, 0, 36.5)   // ジャンプ台から離す
  s.secs(4)
  assert.ok(n() === 0 && p.text.middleTextLower === "" && st(s, me, "comboBest") >= best)
  assert.strictEqual(p.opts.speedMultiplier, RUN)
  // 同じ技だけでは 3 までしか増えず、いずれ途切れる
  let max = 0
  put(s, me, 3.5, 0, 36.5)
  p.jump = true
  for (let i = 0; i < 300; i++) { p.move = [p.pos[0] > 30 ? -1 : p.pos[0] < 6 ? 1 : p.move[0] || 1, 0]; s.step(); max = Math.max(max, n()) }
  p.jump = false; p.move = [0, 0]
  assert.strictEqual(max, 3, "跳び続けるだけで " + max)
  // 凍っている間は滑れない
  s.secs(4); s.eval(`iceUp(P["${me}"])`); p.vel = [9, 0, 0]; p.crouch = true; s.step(4)
  assert.strictEqual(n(), 0)
  clean(s)
})

test("コンボ: ギリギリで逃げ切ると2増え、記録と称号が残る", () => {
  const { s, ids } = match(3, "infection", { kit: "runner" })
  spread(s, ids)
  const me = role(s, "runner")[0], oni = role(s, "oni")[0]
  put(s, me, 10.5, 0, 36.5); put(s, oni, 12.7, 0, 36.5); s.step(4)
  assert.strictEqual(st(s, me, "combo"), 0, "近づいただけで増えた")
  put(s, oni, 17.5, 0, 36.5); s.step(4)
  assert.strictEqual(st(s, me, "combo"), 2)
  // 続けては数えない
  put(s, oni, 12.7, 0, 36.5); s.step(4); put(s, oni, 17.5, 0, 36.5); s.step(4)
  assert.strictEqual(st(s, me, "combo"), 2)
  s.eval(`P["${me}"].comboBest = 16`)
  s.say(ids[0], "!stop")
  s.secs(1)
  assert.strictEqual(st(s, me, "st.bestCombo"), 0, "中止した試合を数えた")
  s.say(ids[0], "!start 1"); s.until(() => s.eval("M && M.phase") === "play", 10, "開始")
  s.eval(`P["${me}"].comboBest = 16; endMatch([], "x", "#ffffff")`)
  s.secs(3)
  assert.strictEqual(st(s, me, "st.bestCombo"), 16)
  assert.ok(st(s, me, "titles").includes("combo"))
  assert.ok(s.chat.some(([id, m]) => id === me && /最高コンボ: 16 {2}自己ベスト更新/.test(m)))
  clean(s)
})

// 部屋ごとの状態。ids はその部屋の人
const roomsOf = (s) => JSON.parse(s.eval("JSON.stringify(rooms.map((m) => ({ stage: STAGE_KEYS.filter((k) => STAGES[k] === m.stage)[0], mode: m.mode, phase: m.phase, ids: m.ids })))"))

test("部屋: 試合中でも別のステージで始まり、同じステージは重ならず、互いに影響しない", () => {
  const { s, ids } = lobby(3, { kit: "engineer" })
  s.say(ids[0], "!start infection shaft")
  s.secs(6)
  const late = [s.join("L1"), s.join("L2"), s.join("L3")]
  s.secs(2)
  assert.match(s.players[late[0]].text.RightInfoText, /試合中の部屋 {2}1 \/ 3/)
  assert.ok(/試合中/.test(s.players[late[0]].shop.stage.shaft.customTitle) && !s.players[late[0]].shop.stage.shaft.canBuy)
  s.say(late[0], "!stage shaft")
  assert.ok(s.said(/ツインシャフト は試合中です/))
  assert.strictEqual(s.eval("Object.keys(votes.stage).length"), 0)
  s.say(late[1], "!vote freeze_tag")
  s.until(() => roomsOf(s).length === 2, 25, "2つ目の部屋")
  s.secs(5)
  let r = roomsOf(s)
  assert.deepStrictEqual(r.map((m) => [m.mode, m.phase, m.ids.slice().sort()]), [["infection", "play", ids], ["freeze_tag", "play", late]])
  assert.ok(r[0].stage === "shaft" && r[1].stage !== "shaft", "同じステージ")
  for (const id of late) assert.ok(s.eval(`inArena(P["${id}"].pos, 0, P["${id}"].room.stage)`))
  assert.match(s.players[ids[0]].text.RightInfoText, /増え鬼[^]*ツインシャフト/)
  assert.match(s.players[late[0]].text.RightInfoText, /氷鬼/)
  // 別の部屋の人には、隣に立ってもタッチも能力も届かない
  const oni = r[0].ids.filter((id) => st(s, id, "role") === "oni")[0]
  const run = late.filter((id) => st(s, id, "role") === "runner")[0]
  const home = s.players[oni].pos.slice()
  s.players[oni].pos = s.players[run].pos.slice()
  s.eval(`P["${oni}"].pos = P["${run}"].pos.slice()`)
  s.hit(oni, run)
  assert.ok(!s.eval(`foes(P["${oni}"], 50)`).some((o) => o.id === run))
  s.step(2)
  assert.strictEqual(st(s, run, "role"), "runner")
  s.players[oni].pos = home
  // 3 つとも埋まると、次の人は待つ
  const more = [s.join("M1"), s.join("M2")]
  s.until(() => roomsOf(s).length === 3, 25, "3つ目の部屋")
  assert.strictEqual(new Set(roomsOf(s).map((m) => m.stage)).size, 3)
  const wait = [s.join("W1"), s.join("W2")]
  s.secs(3)
  assert.match(s.players[wait[0]].text.RightInfoText, /空き部屋待ち/)
  s.say(ids[0], "!start 1")
  assert.ok(s.said(/空いているステージがありません/))
  // 1 つ終わっても、ほかの部屋は続く。空いたステージで次が始まる
  s.say(ids[0], "!stop")
  r = roomsOf(s)
  assert.ok(r.length === 2 && ids.every((id) => st(s, id, "role") === "lobby" && st(s, id, "room") === null))
  assert.deepStrictEqual(r[0].ids.slice().sort(), late)
  s.until(() => roomsOf(s).length === 3 && roomsOf(s)[2].stage === "shaft", 30, "空いたステージ")
  assert.deepStrictEqual(roomsOf(s)[2].ids.slice().sort(), [...ids, ...wait].sort())
  // 途中退出は自分の部屋だけに効く
  s.leave(more[0])
  s.step(3)
  assert.deepStrictEqual(roomsOf(s).map((m) => m.ids.length), [3, 1, 5])
  s.until(() => roomsOf(s).every((m) => m.ids[0] !== more[1]), 15, "人数不足で終わる")
  clean(s)
})

test("部屋: 人が多いと空いているステージに分かれ、同じモードに投票した人が集まる", () => {
  const { s, ids } = lobby(20, { real: true })
  ids.forEach((id, i) => s.say(id, i < 10 ? "!vote crown_tag" : "!vote hot_potato"))
  s.until(() => roomsOf(s).length > 0, 25, "開始")
  const r = roomsOf(s)
  assert.deepStrictEqual(r.map((m) => [m.mode, m.ids.length]).sort(), [["crown_tag", 10], ["hot_potato", 10]])
  assert.notStrictEqual(r[0].stage, r[1].stage)
  s.secs(2)
  clean(s)
})

test("鬼と爆弾の数: 人数に合わせて上限なしで増え、爆弾は残りの人数で減っていく", () => {
  for (const [mode, r, want] of [["infection", "oni", { 2: 1, 5: 1, 6: 2, 10: 3, 15: 4 }], ["freeze_tag", "oni", { 2: 1, 4: 1, 6: 2, 9: 3, 15: 5 }], ["hot_potato", "bomb", { 2: 1, 5: 1, 6: 2, 10: 3, 15: 4 }]]) {
    for (const n in want) {
      const { s } = match(Number(n), mode)
      assert.strictEqual(role(s, r).length, want[n], mode + " " + n + "人")
    }
  }
  const { s, ids } = match(12, "hot_potato")
  const seen = []
  while (s.eval("M.phase") === "play") {
    const hold = role(s, "bomb"), alive = role(s, "alive")
    seen.push(hold.length + "/" + (hold.length + alive.length))
    ids.forEach((id, i) => { if (st(s, id, "role") !== "spec") put(s, id, 2.5 + (i % 6) * 6.5, 0, i < 6 ? 3.5 : 36.5) })
    s.step()
    assert.match(s.players[hold[0]].text.RightInfoText, new RegExp("生存 {2}" + (hold.length + alive.length) + "人 / 爆弾 x" + hold.length))
    s.until(() => role(s, "spec").includes(hold[0]), 31, "爆発")
    for (const id of hold) assert.ok(st(s, id, "role") === "spec" && !s.players[id].nodes.HeadMesh, "爆弾を持っていたのに残った")
    for (const id of alive) assert.notStrictEqual(st(s, id, "role"), "spec")
    s.step(21)
    if (s.eval("M.phase") === "play") assert.match(s.players[hold[0]].text.middleTextUpper, /脱落/)
  }
  console.log("    爆弾/生存: " + seen.join("  "))
  assert.deepStrictEqual(seen, ["3/12", "2/9", "2/7", "1/5", "1/4", "1/3", "1/2"])
  clean(s)
})

test("爆弾鬼: 持っている人は必ず脱落する (直前の受け渡し・能力の失敗・退出・持ち主の消失)", () => {
  // 爆発の直前には渡せない
  let { s, ids } = match(3, "hot_potato")
  spread(s, ids)
  let b = role(s, "bomb")[0], a = role(s, "alive")[0]
  s.until(() => s.eval("M.roundEndsAt") - s.t < 600, 31, "直前")
  near(s, b, a); s.hit(b, a); s.step(2); s.hit(b, a)
  assert.strictEqual(st(s, b, "role"), "bomb")
  s.secs(1)
  assert.ok(st(s, b, "role") === "spec" && st(s, a, "role") !== "spec")
  clean(s)
  // 誰かの能力の処理が失敗し続けても爆発する
  ;({ s, ids } = match(4, "hot_potato"))
  spread(s, ids)
  b = role(s, "bomb")[0]
  s.eval("tickKit = () => { throw new Error('x') }; touchNear = () => { throw new Error('y') }")
  s.secs(31)
  assert.strictEqual(st(s, b, "role"), "spec")
  // 地面の読み込みが遅れても、試合中の人をロビーへ戻さない
  ;({ s, ids } = match(4, "hot_potato"))
  spread(s, ids)
  b = role(s, "bomb")[0]
  const x = s.join("New"), g = s.eval(`(() => { const p = P["${x}"].hold.pos; return [Math.floor(p[0]), p[1] - 1, Math.floor(p[2])].join() })()`)
  const block = s.world.get(g)
  s.world.delete(g); s.secs(2)
  assert.ok(s.eval("mapReady") && ids.every((id) => ["bomb", "alive"].includes(st(s, id, "role"))))
  s.world.set(g, block); s.secs(1)
  assert.strictEqual(st(s, x, "hold"), null)
  s.until(() => st(s, b, "role") === "spec", 31, "爆発")
  // 持ち主が消えても次の持ち主が決まる。全員が爆弾持ちなら減らす
  s.eval(`P["${role(s, "bomb")[0]}"].role = "alive"`)
  s.step(2)
  assert.strictEqual(role(s, "bomb").length, 1)
  ;({ s, ids } = match(6, "hot_potato"))
  spread(s, ids)
  assert.strictEqual(role(s, "bomb").length, 2)
  for (const id of role(s, "alive")) s.leave(id)
  s.step(2)
  assert.deepStrictEqual([role(s, "bomb").length, role(s, "alive").length], [1, 1])
  // 脱落した人の頭の飾りは、見えるようになった後にもう一度外す
  b = role(s, "bomb")[0]
  const log = []
  s.onCall = (name, v) => { if (v[0] === b && (name === "updateEntityNodeMeshAttachment" && v[1] === "HeadMesh" || v[1] === "canSee")) log.push(v[1] + "=" + v[2]) }
  s.until(() => s.eval("rooms.length") === 0, 45, "ロビー")
  assert.deepStrictEqual(log, ["HeadMesh=null", "canSee=false", "canSee=true", "HeadMesh=null"])
  clean(s)
})

test("タッチの判定: 鬼と爆弾持ちは少し広く、助ける側と王冠は元のまま", () => {
  for (const [mode, a, b, reach] of [["infection", "oni", "runner", 1.5], ["hot_potato", "bomb", "alive", 1.5], ["crown_tag", "chaser", "crown", 1.25]]) {
    const { s, ids } = match(3, mode)
    spread(s, ids)
    const from = role(s, a)[0], to = role(s, b)[0]
    s.secs(1.1)
    put(s, to, 10.5, 0, 36.5); put(s, from, 10.5 + reach + 0.06, 0, 36.5); s.step(2)
    assert.strictEqual(st(s, to, "role"), b, mode + " 遠いのに当たった")
    put(s, from, 10.5 + reach - 0.06, 0, 36.5); s.step(2)
    assert.notStrictEqual(st(s, to, "role"), b, mode + " 当たらない")
    clean(s)
  }
})

test("部屋: 3部屋の同時プレイを自動で続けても混ざらない", () => {
  const { s, ids } = lobby(9, { real: true })
  const kits = s.eval("KIT_KEYS")
  ids.forEach((id, i) => { s.eval(`P["${id}"].kits = KIT_KEYS.slice(); P["${id}"].kit = "${kits[(i * 4 + 1) % kits.length]}"`) })
  s.eval("CFG.roomMax = 3; CFG.modeSec.infection = CFG.modeSec.freeze_tag = CFG.modeSec.crown_tag = 40; CFG.lobbySec = 6; CFG.bombSec = 15")
  let most = 0, booms = 0, holders = {}, seen = new Set()
  s.bot = () => {
    const rooms = roomsOf(s)
    if (s.eval(`!P["${ids[0]}"].inMatch && !votes.mode["${ids[0]}"]`)) s.say(ids[0], "!vote hot_potato")   // 爆弾の検証が必ず入るように
    most = Math.max(most, rooms.length)
    assert.strictEqual(new Set(rooms.map((m) => m.stage)).size, rooms.length, "ステージが重なった")
    const everyone = rooms.flatMap((m) => m.ids)
    assert.strictEqual(new Set(everyone).size, everyone.length, "1人が2部屋にいる")
    for (const m of rooms) {
      seen.add(m.mode + m.stage)
      if (m.phase !== "play") continue
      for (const id of m.ids) {
        const p = s.players[id]
        assert.ok(s.eval(`inArena([${p.pos}], -0.01, STAGES.${m.stage})`), "別の場所にいる " + m.stage + " " + p.pos)
        const r = st(s, id, "role")
        if (Math.random() < 0.1) { const t = Math.random() * 6.28; p.dir = [Math.cos(t), 0.2, Math.sin(t)]; p.move = [p.dir[0], p.dir[2]] }
        p.jump = Math.random() < 0.3
        if (Math.random() < 0.05) p.crouch = !p.crouch
        if (Math.random() < 0.05) s.use(id, Math.random() < 0.6 ? 0 : 1)
        if (m.mode === "hot_potato" && r === "bomb" && s.eval(`P["${id}"].room.roundEndsAt`) - s.t <= 500) holders[id] = s.t
      }
    }
    // 直前に爆弾を持っていた人は、1 秒後に全員脱落している
    for (const id in holders) if (s.t - holders[id] > 1000) { booms++; const r = st(s, id, "role"); assert.ok(r === "spec" || r === "lobby" || st(s, id, "room.phase") !== "play", "爆弾を持っていたのに残った " + r); delete holders[id] }
  }
  s.secs(240)
  s.bot = null
  s.say(ids[0], "!stop")
  for (let i = 0; i < 3; i++) s.eval("for (const m of rooms.slice()) inRoom(m, closeMatch)")
  s.eval("CFG.lobbySec = 999")
  s.secs(8)
  assert.strictEqual(s.world.size, world().world.size, "ブロックが残った")
  console.log("    同時の部屋: " + most + "  モードとステージの組: " + seen.size + "  爆発の確認: " + booms)
  assert.ok(most === 3 && booms > 0 && seen.size >= 4)
  clean(s)
})

test("観戦中: 試合の途中でもロビーと練習部屋へ行け、次の試合にも出られる", () => {
  const { s, ids } = match(6, "hot_potato", { player: { creative: true } })
  spread(s, ids)
  const [a, b] = role(s, "bomb")
  // 生きている間は抜けられない
  s.say(a, "!lobby"); s.say(a, "!practice")
  assert.ok(st(s, a, "role") === "bomb" && s.said(/試合中はロビーへ戻れません/) && s.said(/試合中は入れません/))
  s.until(() => role(s, "spec").length === 2, 31, "爆発")
  s.step(21)
  assert.match(s.players[a].text.middleTextUpper, /4番: ロビー {2}5番: 練習部屋/)
  const coins = st(s, a, "coins")
  // 能力の連打 (1・2 番) では動かない
  s.use(a, 0); s.use(a, 1)
  assert.strictEqual(st(s, a, "role"), "spec")
  // 4 番でロビー。右クリックが二重に届いても、ショップは開かない
  s.players[a].opened = null
  s.use(a, 3)
  s.cb("onPlayerAltAction", a, 0, 0, 0, "Air", null)
  assert.ok(st(s, a, "role") === "lobby" && !s.players[a].opened, "ショップが開いた")
  // 5 番で練習部屋
  s.use(b, 4)
  s.cb("onPlayerAltAction", b, 0, 0, 0, "Air", null)
  assert.ok(st(s, b, "practice") && st(s, b, "role") === "practice")
  s.secs(1.5)
  assert.ok(s.eval(`inArena(P["${b}"].pos, 0, ROOM)`))
  for (const id of [a, b]) {
    const p = s.players[id]
    assert.ok(p.set.canSee === true && p.opts.canFly === false && p.text.middleTextUpper === "" && st(s, id, "room") === null)
    assert.strictEqual(st(s, id, "st.games"), 1)
  }
  assert.strictEqual(st(s, a, "coins"), coins + 10)
  assert.ok(s.players[a].opts.creative === true && s.players[b].opts.creative === false)
  assert.ok(s.players[a].pos[0] > 41, "ロビーにいない")
  // 元の試合は残りの人で続き、抜けた 2 人は別のステージで次の試合を始められる
  assert.ok(s.eval("rooms[0].phase === 'play' && rooms[0].ids.length === 4"))
  s.until(() => roomsOf(s).length === 2, 25, "次の試合")
  const r = roomsOf(s)
  assert.ok(r[1].ids.slice().sort().join() === [a, b].sort().join() && r[1].stage !== r[0].stage)
  assert.strictEqual(st(s, b, "practice"), false)
  // 元の試合が終わっても、抜けた人の記録と報酬は二重に付かない
  const before = [a, b].map((id) => st(s, id, "st.games"))
  s.eval("inRoom(rooms[0], () => endMatch(players(), 'x', '#ffffff'))")
  assert.deepStrictEqual([a, b].map((id) => st(s, id, "st.games")), before)
  // 結果の表示中は、自動で戻るのを待つ
  s.secs(8)
  assert.ok(role(s, "lobby").length >= 4 || roomsOf(s).length === 2)
  clean(s)
})

test("ポータル: 2つ置くとつながり、自分と味方だけが通れて、緊急ワープで戻れる", () => {
  const { s, ids } = match(6, "infection", { kit: "portal" })
  spread(s, ids)
  const [me, pal] = role(s, "runner"), oni = role(s, "oni")[0], p = s.players[me]
  const again = () => s.eval(`P["${me}"].cd.main = P["${me}"].cd.sub = 0; P["${me}"].lastAlt = 0`)
  const size = s.world.size, there = (id, x) => Math.abs(s.players[id].pos[0] - x) < 1
  act(s, me, 1)
  assert.strictEqual(st(s, me, "cd").sub, 0, "置いていないのに使えた")
  put(s, me, 8.5, 0, 36.5); s.step(); act(s, me, 0); s.step(5)
  put(s, me, 6.5, 0, 36.5); s.step(2); put(s, me, 8.5, 0, 36.5); s.step(3)
  assert.ok(there(me, 8.5), "1つしかないのに飛んだ")
  again(); put(s, me, 30.5, 0, 36.5); s.step(); act(s, me, 0); s.step(5)
  assert.ok(there(me, 30.5) && s.eval("portals.length") === 2, "置いた瞬間に飛んだ")
  // 出てから入り直すと反対側へ。着いた先で行ったり来たりしない
  put(s, me, 27.5, 0, 36.5); s.step(2); put(s, me, 30.5, 0, 36.5); s.step(10)
  assert.ok(there(me, 8.5), "飛ばない " + p.pos)
  assert.ok(p.opts.speedMultiplier > 1.35 * RUN)
  // 味方は通れて、敵は通れない
  put(s, me, 20.5, 0, 25.5)
  put(s, pal, 8.5, 0, 36.5); s.step(3)
  assert.ok(there(pal, 30.5), "味方が通れない")
  put(s, pal, 2.5, 0, 3.5); put(s, oni, 8.5, 0, 36.5); s.step(3)
  assert.ok(there(oni, 8.5), "敵が通れた")
  put(s, oni, 38.5, 0, 3.5)
  // 緊急ワープは遠い方へ、近くの味方も一緒に
  again(); put(s, me, 10.5, 0, 25.5); put(s, pal, 13.5, 0, 25.5); s.step(); act(s, me, 1); s.step(3)
  assert.ok(there(me, 30.5) && there(pal, 30.5) && cd(s, me, "sub") > 11)
  // 3つ目を置くと古い方が消える。時間でも、持ち主が抜けても消える
  again(); put(s, me, 20.5, 0, 36.5); s.step(); act(s, me, 0); s.step()
  assert.deepStrictEqual([...s.eval("portals.map((g) => Math.floor(g.pos[0]))")], [30, 20])
  s.secs(25.2)
  assert.ok(s.eval("portals.length") === 0 && s.world.size === size)
  again(); act(s, me, 0); s.leave(me); s.step(2)
  assert.strictEqual(s.eval("portals.length"), 0)
  clean(s)
  // 全員が敵のモードでは、置いた本人だけ
  const m = match(3, "hot_potato", { kit: "portal" })
  spread(m.s, m.ids)
  const [a, b] = role(m.s, "alive")
  put(m.s, a, 8.5, 0, 36.5); m.s.step(); act(m.s, a, 0)
  m.s.eval(`P["${a}"].cd.main = 0; P["${a}"].lastAlt = 0`)
  put(m.s, a, 30.5, 0, 36.5); m.s.step(); act(m.s, a, 0); m.s.step()
  put(m.s, b, 8.5, 0, 36.5); m.s.step(3)
  assert.ok(Math.abs(m.s.players[b].pos[0] - 8.5) < 1)
  clean(m.s)
})

test("フレイム: 走った跡と輪の炎は敵だけに効き、時間で消える", () => {
  const { s, me, others, p } = ability("flame", 0, [6.5, 0, 36.5], [1, 0, 0], { n: 6 })
  const oni = role(s, "oni")[0], pal = role(s, "runner").filter((i) => i !== me)[0], foe = s.players[oni]
  p.move = [1, 0]; s.step(12)
  assert.ok(p.pos[0] > 14 && p.opts.speedMultiplier >= 1.5 * RUN, "加速しない " + p.pos)
  p.move = [0, 0]
  const n = s.eval("fires.length")
  assert.ok(n >= 5, "炎 " + n)
  const mid = [...s.eval("fires[3].pos")]
  put(s, pal, mid[0], 0, mid[2]); s.step(2)
  assert.strictEqual(st(s, pal, "slowUntil"), 0, "味方が燃えた")
  put(s, pal, 2.5, 0, 3.5)
  put(s, oni, mid[0], 0, mid[2]); s.step(2)
  assert.ok(st(s, oni, "slowUntil") > s.t && foe.vel[1] > 3 && s.flew(oni, /あちち/), "敵に効かない")
  put(s, oni, 38.5, 0, 3.5)
  s.secs(4.6); p.move = [0, 0]; s.secs(4)
  assert.strictEqual(s.eval("fires.length"), 0, "炎が残った")
  // 輪: 中の自分には当たらず、入ってきた敵に効く
  put(s, me, 20.5, 0, 33.5); s.step(2)
  s.eval(`P["${me}"].cd.sub = 0; P["${me}"].lastAlt = 0`); act(s, me, 1); s.step(3)
  assert.ok(s.eval("fires.length") >= 16 && st(s, me, "slowUntil") === 0)
  put(s, oni, 27.5, 0, 33.5); foe.move = [-1, 0]
  s.until(() => st(s, oni, "slowUntil") > s.t, 3, "輪が効かない")
  assert.ok(Math.hypot(foe.pos[0] - 20.5, foe.pos[2] - 33.5) > 3, "輪を通り抜けた")
  clean(s)
})

test("トリックスター: 使うたびに違う技になり、次の技が名前に出る", () => {
  const { s, ids } = match(3, "infection", { kit: "trickster" })
  spread(s, ids)
  const me = role(s, "runner")[0], p = s.players[me]
  for (const [slot, key, kinds] of [[0, "main", 6], [1, "sub", 5]]) {
    const seen = []
    for (let i = 0; i < 40; i++) {
      put(s, me, 20.5, 0, 34.5); aim(s, me, [0, 0.1, -1])
      s.eval(`P["${me}"].cd.${key} = 0; P["${me}"].lastAlt = 0`); s.step(2)
      const next = s.eval(`trickOf(P["${me}"], "${key}").name`)
      assert.ok(p.inv[slot].customDisplayName.endsWith("次: " + next), p.inv[slot].customDisplayName + " / " + next)
      act(s, me, slot)
      assert.ok(cd(s, me, key) > 2, next + " が出ない")
      if (seen.length) assert.notStrictEqual(seen[seen.length - 1], next, "同じ技が続いた")
      seen.push(next)
      s.secs(1)
    }
    assert.strictEqual(new Set(seen).size, kinds, [...new Set(seen)].join())
  }
  clean(s)
})

test("バウンサー: 着地の反動で跳ね続けられ、ボールモードは敵をひるませる", () => {
  const { s, me, p } = ability("bouncer", 0, [4.5, 0, 36.5], [1, 0, 0], { before: (s, me) => { put(s, me, 4.5, 3, 36.5); s.players[me].ground = false; s.step(3) } })
  const oni = role(s, "oni")[0]
  let top = 0, hops = 0
  for (let i = 0; i < 24; i++) { s.step(); top = Math.max(top, p.pos[1] - 120) }
  assert.ok(top > 5 && p.pos[0] > 12 && p.hp === 100, "跳ねない 高さ " + top.toFixed(1) + " " + p.pos)
  // 跳ねるたびにまた使える
  for (let k = 0; k < 4; k++) {
    aim(s, me, [1, 0, 0])
    p.pos[0] = 5.5   // 足場に乗らないよう、開けた所へ戻す
    if (k) s.step(6)
    assert.ok(!p.ground && st(s, me, "airMoves") === 0, "もう一度使えない " + k)
    s.tapJump(me)
    s.until(() => p.vel[1] > 10, 2, "跳ね返り " + k); hops++
    // 跳ね返った直後に連打しても、勢いが消えない
    s.tapJump(me); s.tapJump(me)
    assert.ok(p.vel[1] > 9 && st(s, me, "airMoves") === 0, "連打で勢いが消えた " + p.vel[1])
  }
  assert.ok(hops === 4 && st(s, me, "comboBest") >= 3)
  console.log("    跳ねる高さ: " + top.toFixed(1))
  s.until(() => p.ground, 4, "着地"); s.secs(1)
  assert.ok(p.ground, "勝手に跳ね続けた")
  // ボールモード: 5 秒間は自動で跳ねる
  put(s, me, 20.5, 0, 36.5); aim(s, me, [0, -1, 0]); s.step(2)
  act(s, me, 1)
  let slowed = false, ups = 0, was = 0
  for (let i = 0; i < 95; i++) {
    put(s, oni, p.pos[0] + 2.8, 0, p.pos[2] > 30 ? p.pos[2] - 1 : 33)
    s.step()
    if (p.vel[1] > 8 && was < 0) ups++
    was = p.vel[1]
    slowed = slowed || st(s, oni, "slowUntil") > s.t
  }
  assert.ok(ups >= 2 && slowed, "跳ねた回数 " + ups + " 敵 " + slowed)
  put(s, oni, 38.5, 0, 3.5)
  s.secs(3)
  assert.ok(p.ground, "終わっても跳ねている")
  clean(s)
})

test("ランキング: 上位10人を保存し、いない人も残り、本人の順位が出る", () => {
  const { s, ids } = lobby(12)
  ids.forEach((id, i) => s.eval(`P["${id}"].wins = ${i + 1}; P["${id}"].tags = ${i === 3 ? 0 : 100 - i}`))
  s.secs(1.1)
  const last = ids[11], p = s.players[last], db = (k) => JSON.parse(s.lobbyDb["pta_rank_" + k])
  assert.deepStrictEqual(db("wins").map((e) => e[2]), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3])
  assert.ok(db("tags").length === 10 && db("tags")[0][1] === "P1" && !db("tags").some((e) => e[1] === "P4"))
  s.use(last, 6)
  assert.strictEqual(p.opened, "rankWins")
  s.secs(1); s.say(last, "!rank tags")
  assert.strictEqual(p.opened, "rankTags")
  const w = p.shop.rankWins
  assert.ok(w.r0.customTitle === "1位  P12" && w.r0.buyButtonText === "12勝" && w.r0.isSelected && !w.r0.canBuy && w.me.customTitle === "あなた: 1位")
  assert.strictEqual(s.players[ids[0]].shop.rankWins.me.customTitle, "あなた: 圏外")
  assert.match(p.text.RightInfoText, /勝利数1位 {2}P12 12\nタッチ数1位 {2}P1 100/)
  // 退出しても残り、読み込み直しても同じ。同じ人が二重に載らない
  s.leave(last); s.load(); s.secs(3)
  assert.strictEqual(db("wins")[0][1], "P12")
  const back = s.join("P12"); s.secs(2)
  s.eval(`P["${back}"].wins = 20`); s.secs(1.1)
  assert.ok(db("wins")[0][2] === 20 && db("wins").filter((e) => e[1] === "P12").length === 1)
  clean(s)
  // 読めないときは上書きしない。壊れた記録でも止まらない。長い名前でも大きすぎない
  const raw = s.lobbyDb.pta_rank_wins, get = s.api.getLobbyDbValue
  s.load(); s.api.getLobbyDbValue = () => { throw new Error("db") }
  s.secs(3); assert.strictEqual(s.lobbyDb.pta_rank_wins, raw)
  s.api.getLobbyDbValue = get; s.problems.length = 0
  s.lobbyDb.pta_rank_wins = "{x"; s.load(); s.secs(3)
  assert.strictEqual(db("wins")[0][2], 20)
  const big = lobby(10).s
  big.eval("for (const s of all()) { s.name = '長'.repeat(30); s.wins = s.tags = 123456 }")
  big.secs(1.1)
  assert.strictEqual(JSON.parse(big.lobbyDb.pta_rank_wins).length, 10)
  clean(big)
})

const JP = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/
// 英語の人に届く文字を集め、日本語が残っていたら失敗させる
function watchEnglish(s) {
  const seen = new Set()
  const walk = (v) => {
    if (typeof v === "string") {
      if (v === "日本語") return   // 言語の名前だけは、その言語で書く
      assert.ok(!JP.test(v), "英語の人に日本語が届いた: " + v)
      if (/[A-Za-z]/.test(v)) seen.add(v)
    } else if (v && typeof v === "object") Object.values(v).forEach(walk)
  }
  const calls = s.eval("TEXT_CALLS")
  s.onCall = (name, args) => { if (calls[name] && s.eval(`(P["${args[0]}"] || {}).lang`) === "en") walk(args.slice(1)) }
  return seen
}
// 名札などの、見る人ごとの文字
const shows = (s, viewer, target, key) => JSON.stringify(((s.players[viewer].sees[target] || {})[key]) || (s.players[target] || s.meshes[target]).set[key])

test("言語: コードの中の日本語がすべて訳されている", () => {
  const { s } = lobby(1)
  const code = SRC.slice(0, SRC.indexOf("words:")) + SRC.slice(SRC.indexOf("最初の文字ごとに") > 0 ? SRC.indexOf("最初の文字ごとに") : SRC.indexOf("cached"))
  // ほかの語句とつなげてから訳す切れ端
  const parts = ["番のアイテム: ", "日本語", " が", "「", "人を", "引き寄せた!", "押し返した!", "開く", "入る", "右クリックで", "！"]
  let n = 0
  for (const line of code.split("\n")) {
    if (/^\s*\/\//.test(line)) continue
    for (const m of line.replace(/\s\/\/ .*$/, "").matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
      const t = JSON.parse(m[0])
      if (!JP.test(t) || parts.includes(t)) continue
      n++
      assert.ok(!JP.test(s.eval("tr")("en", t)), "訳が無い: " + t + " -> " + s.eval("tr")("en", t))
    }
  }
  assert.ok(n > 300, "調べた数が少ない " + n)
  const words = s.eval("LANGS.en.words")
  for (const w in words) assert.ok(!JP.test(words[w]), "訳に日本語がある " + w)
  // 組み合わせた文
  for (const [a, b] of [
    ["マグネット はあと 120 コイン必要です", "Magnet needs 120 more coins"], ["Bob が称号【初勝利】を獲得!", "Bob earned the title [First Win]!"], ["あと2人で開始", "Need 2 more to start"],
    ["Bob がモード「氷鬼」に投票 (3票)", 'Bob voted for mode "Freeze Tag" (3 votes)'], ["3人を引き寄せた!", "3 pulled in!"], ["コイン", "Coins"], ["Bob が Ann を救出", "Bob freed Ann"],
    ["アイスブリッジ  あと 1.2秒", "Ice Bridge  ready in 1.2s"], ["右クリックで開く", "Right-click to open"], ["爆発まで 12秒", "Explodes in 12s"], ["hello", "hello"], ["2番のアイテム: 磁場", "Slot 2: Magnetic Field"],
  ]) assert.strictEqual(s.eval("tr")("en", a), b)
})

test("言語: 初回に選ぶ画面・人ごとの切り替え・保存・選び直し", () => {
  const { s, ids } = lobby(2)
  const [a, b] = ids, p = s.players[a]
  s.secs(3)
  assert.strictEqual(p.opened, "language", "最初に選ぶ画面が出ない")
  assert.strictEqual(p.inv[8].customDisplayName, "言語 / Language")
  assert.strictEqual(p.shop.language.en.customTitle, "English")
  p.opened = ""
  s.use(a, 8)
  assert.strictEqual(p.opened, "language")
  const seen = watchEnglish(s)
  s.cb("onPlayerBoughtShopItem", a, "language", "en", {})
  s.secs(1.2)
  assert.strictEqual(p.inv[0].customDisplayName, "Kit Shop"); assert.strictEqual(p.inv[8].customDisplayName, "Language")
  assert.match(p.text.RightInfoText, /Mode {2}Lobby[^]*Title {2}Rookie[^]*Coins {2}0/)
  assert.match(p.shop.kit.trapper.customTitle, /^Trapper \[Item\] {2}300 coins$/)
  assert.match(p.shop.kit.jumper.description, /^Jump in the air: Hop Boost \(per landing: 2x\)/)
  assert.ok(p.pages.mode.customTitle === "Mode Vote" && p.opts.lobbyLeaderboardInfo.coins.displayName === "Coins")
  assert.ok(p.shop.language.en.isSelected && p.shop.language.en.buyButtonText === "Selected" && !p.shop.language.ja.isSelected)
  // もう 1 人は日本語のまま。名札と NPC は見る人の言語で出る
  assert.match(s.players[b].text.RightInfoText, /モード/)
  assert.match(shows(s, a, b, "nameTagInfo"), /Rookie/); assert.match(shows(s, b, a, "nameTagInfo"), /新人/)
  assert.match(shows(s, a, b, "lobbyLeaderboardValues"), /Waiting/)
  const npc = Object.keys(s.meshes).filter((m) => s.meshes[m].name === "投票所")[0]
  assert.match(shows(s, a, npc, "nameTagInfo"), /Voting/); assert.match(shows(s, b, npc, "nameTagInfo"), /投票所/); assert.match(shows(s, a, npc, "interactionPrompt"), /Vote for/)
  // 途中から入った人の名札も英語で見え、入り直しても英語のまま、選ぶ画面は出ない
  const c = s.join("Late"); s.secs(3)
  assert.match(shows(s, a, c, "nameTagInfo"), /Rookie/)
  s.leave(a); s.secs(1)
  const again = s.join(p.name); s.secs(3)
  assert.strictEqual(st(s, again, "lang"), "en", "選んだ言語が残らない")
  assert.notStrictEqual(s.players[again].opened, "language", "選んだ人にまた選ぶ画面が出た")
  assert.match(shows(s, again, b, "nameTagInfo"), /Rookie/)
  // 練習部屋・人形・能力・コマンド
  s.say(again, "!practice spider"); s.secs(2)
  assert.strictEqual(s.players[again].inv[0].customDisplayName, "Spider Hook")
  const doll = Object.keys(s.meshes).filter((m) => s.meshes[m].name === "練習人形 A")[0]
  assert.match(shows(s, again, doll, "nameTagInfo"), /Dummy A/)
  for (const m of ["!help", "!stats", "!kit", "!afk", "!coins", "!vote", "!nothing", "!start 9"]) s.say(again, m)
  s.say(again, "!lang 日本語")
  assert.strictEqual(s.players[again].inv[0].customDisplayName, "スパイダー・フック")
  s.secs(1.2)
  assert.match(s.players[again].text.RightInfoText, /練習部屋/); assert.match(shows(s, again, doll, "nameTagInfo"), /練習人形/)
  s.say(again, "!lang en")
  assert.strictEqual(s.players[again].inv[0].customDisplayName, "Spider Hook")
  assert.ok(seen.size > 100)
  clean(s)
})

test("能力: 押しっぱなしで連打表示しない・ボタン・落下", () => {
  const { s, ids } = match(2, "infection", { kit: "runner" })
  spread(s, ids)
  const me = role(s, "runner")[0]
  put(s, me, 30.5, 0, 36.5)
  aim(s, me, [-1, 0, 0])
  s.use(me, 0)
  const n = s.fly.length
  for (let i = 0; i < 20; i++) { s.step(); s.use(me, 0) }
  assert.strictEqual(s.fly.slice(n).filter((f) => f[0] === me && /あと/.test(f[1])).length, 0)
  s.secs(1)
  s.cb("onPlayerPressedButton", me, "sub")
  assert.ok(s.fly.slice(n).some((f) => f[0] === me && /あと/.test(f[1])))
  // 移動技のボタン: 地上では案内だけ、空中なら出る
  s.cb("onPlayerPressedButton", me, "main")
  assert.ok(s.flew(me, /空中でもう一度ジャンプ!/) && st(s, me, "airMoves") === 0)
  s.tapJump(me); s.step(3)
  s.cb("onPlayerPressedButton", me, "main")
  assert.strictEqual(st(s, me, "airMoves"), 1)
  s.secs(3)
  s.players[me].hp = 5
  put(s, me, 20.5, 15, 3.5)
  s.players[me].fallFrom = 135; s.players[me].ground = false; s.players[me].safeFall = false
  s.secs(2)
  assert.ok(s.players[me].hp > 50 && s.flew(me, /着地失敗/))
  clean(s)
})

test("操作感: 先行入力・タッチで能力リセット", () => {
  const { s, me, p } = ability("runner", 1, [3.5, 0, 36.5], [1, 0, 0])
  const first = st(s, me, "cd").sub
  while (first - s.t > 200) s.step()
  put(s, me, 3.5, 0, 36.5)
  s.step(1)
  s.use(me, 0)
  assert.strictEqual(st(s, me, "buffer"), "sub")
  assert.ok(!s.fly.some((f) => f[0] === me && /あと/.test(f[1])), "先行入力なのに待ち時間を出した")
  s.step(5)
  assert.ok(st(s, me, "cd").sub > first, "先行入力が発動しない")
  assert.strictEqual(st(s, me, "buffer"), "")
  assert.ok(p.opts.airAccScale > 1 && p.opts.airFrictionScale < 1 && p.opts.jumpAmount > 8 && p.opts.speedMultiplier >= RUN)
  clean(s)
  const m = match(4, "infection")
  spread(m.s, m.ids)
  const o = role(m.s, "oni")[0]
  m.s.eval(`P["${o}"].cd.main = now() + 3000; P["${o}"].cooling.main = true`)
  m.s.hit(o, role(m.s, "runner")[0])
  m.s.step()
  assert.ok(st(m.s, o, "cd").main <= m.s.t && m.s.flew(o, /能力リセット/))
  assert.strictEqual(st(m.s, o, "cooling").main, false)
  clean(m.s)
})

test("操作感: フックの狙い補助・照準の表示・途中で切り離し", () => {
  // 柱の横をわずかに外した向き (3 階の上を通り、22 ブロック以内にまっすぐ当たる物は無い)
  let r = ability("spider", 0, [16.5, 15, 16.5], [0, 0, 1], { before: (s, me) => s.step(6) })
  const { s, me, p } = r
  let tried = 0, helped = 0
  for (let i = 0; i < 600 && helped < 5; i++) {
    const d = [Math.random() - 0.5, Math.random() * 0.4 - 0.1, Math.random() - 0.5], n = Math.hypot(...d)
    const v = d.map((k) => k / n)
    put(s, me, 2.5, 6, 2.5)
    aim(s, me, v)
    const q = JSON.stringify(v)
    if (s.eval(`!!rayBlock(eyeOf(P["${me}"]), ${q}, 22)`)) continue
    tried++
    if (s.eval(`!!findHook(P["${me}"], ${q})`)) helped++
  }
  console.log("    まっすぐでは外れる向き:", tried, " 補助で届いた:", helped)
  assert.ok(helped > 0, "補助が働かない")
  // 届くときは照準の横に出て、クールタイム中は消える
  put(s, me, 5.5, 0, 25.5)
  aim(s, me, [1, 0.4, 0])
  s.eval(`P["${me}"].cd.main = 0; P["${me}"].hookUntil = 0; P["${me}"].lastAlt = 0`)
  s.step(4)
  assert.match(JSON.stringify(p.opts.crosshairText), /フック/)
  act(s, me, 0)
  assert.ok(st(s, me, "hookUntil") > s.t)
  s.step(5)
  assert.strictEqual(p.opts.crosshairText, "")
  // 途中でもう一度使うと上へ跳ね、元の着地点へは引っ張られない
  const y = p.pos[1]
  s.use(me, 0)
  assert.ok(p.vel[1] >= 9 && st(s, me, "hookUntil") === 0)
  s.step(4)
  assert.ok(p.pos[1] > y + 1)
  assert.ok(!Object.values(s.meshes).some((m) => m.type === "Box" && m.lost))
  s.secs(2)
  clean(s)
})

test("Kit の分類: アイテム型はアイテムだけ、常時型は空中ジャンプだけで通常能力が出る", () => {
  const main = { spider: "Copper Wire", teleporter: "Moonstone", chrono: "Wood Clock", engineer: "Machine Parts", frost: "Ice", guardian: "Iron Bar", magnet: "Rubellite", glider: "Diamond Fragment", phantom: "Amethite", thunder: "Gold Bar", trapper: "Iron Spikes", portal: "Blue Portal", flame: "Magma", trickster: "Jack o'Lantern" }
  for (const kit of ALL_KITS) {
    const { s, ids } = match(3, "infection", { kit })
    spread(s, ids)
    const me = role(s, "runner")[0], p = s.players[me]
    put(s, me, 5.5, 0, 25.5); aim(s, me, [1, 0.4, 0])
    s.secs(2)
    s.eval("var log = [], fire0 = fire; fire = (s, slot, q) => { const ok = fire0(s, slot, q); log.push(slot + ok); return ok }")
    const log = () => [...s.eval("log")].join()
    const type = main[kit] ? "アイテム型" : "常時型"
    assert.match(p.shop.kit[kit].customTitle, new RegExp(type))
    if (main[kit]) {
      assert.ok(p.inv[0].item === main[kit] && p.inv[1])
      s.airJump(me)
      assert.strictEqual(log(), "", kit + " ジャンプで能力が出た")
      if (kit !== "chrono") assert.strictEqual(p.opts.airJumpCount, 0)
      s.until(() => p.ground, 5, "着地")
      put(s, me, 5.5, 0, 25.5); s.step(3)
      if (kit === "magnet") { const o = role(s, "oni")[0]; put(s, o, 9.5, 0, 25.5); aim(s, me, [1, 0, 0]) }
      s.use(me, 0)
      assert.strictEqual(log(), "maintrue", kit)
      assert.ok(st(s, me, "cd").main > s.t && p.inv[0].customAttributes.bar.fraction < 1)
      // 待ち時間が終わる直前の入力は、終わった瞬間に出る
      s.eval(`P["${me}"].hookUntil = 0; P["${me}"].cd.main = now() + 150; P["${me}"].lastAlt = 0`)
      s.use(me, 0)
      assert.strictEqual(st(s, me, "buffer"), "main")
    } else {
      assert.ok(p.inv[0] && !p.inv[1])
      s.use(me, 0)
      assert.ok(!/main/.test(log()), kit + " 右クリックで通常能力が出た")
      if (kit === "bouncer") s.secs(5)   // ボールモードの間は跳ね続ける
      s.until(() => p.ground, 5, "着地"); s.step(3)
      s.airJump(me)
      assert.match(log(), /maintrue$/, kit)
    }
    clean(s)
  }
})

test("操作感: 地上のジャンプでは技が出ない・通知の遅れや欠けに強い・使い切ったら普通の空中ジャンプも出ない", () => {
  for (const kit of ALL_KITS) {
    const { s, me, p } = ability(kit, 1, [10.5, 0, 36.5], [1, 0.3, 0], { before: (s, me) => s.secs(3) })
    if (kit === "bouncer") s.secs(5)
    s.until(() => p.ground, 5, "着地"); s.step(3)
    const n = () => st(s, me, "airMoves")
    s.tapJump(me); s.step(2)
    assert.strictEqual(n(), 0, kit + " 地上のジャンプで技が出た")
    s.until(() => p.ground, 5, "着地"); s.step(3)
    // 通知が届いたときには、もう 0.5 ブロック浮いている
    put(s, me, p.pos[0], p.pos[1] - 120 + 0.5, p.pos[2])
    p.ground = false
    s.cb("onPlayerJump", me)
    assert.strictEqual(n(), 0, kit + " 遅れた通知で技が出た")
    clean(s)
  }
  // 空中ジャンプの通知が来なくても、速度の変化で気づく
  let r = ability("runner", 1, [3.5, 0, 36.5], [1, 0, 0])
  r.s.noAirJumpEvent = true
  r.s.airJump(r.me); r.s.step(2)
  assert.strictEqual(st(r.s, r.me, "airMoves"), 1, "予備の判定が働かない")
  // 1回使ったら、着地するまで空中ジャンプできない
  r.s.step(4)
  const vy = r.p.vel[1]
  r.s.tapJump(r.me)
  assert.ok(r.p.vel[1] < vy && st(r.s, r.me, "airMoves") === 1)
  clean(r.s)
})

test("操作感: 高速ですれ違ってもタッチになる・遠ければならない", () => {
  for (const [z, want] of [[0.5, "oni"], [3, "runner"]]) {
    const { s, ids } = match(3, "infection")
    spread(s, ids)
    s.step(2)
    const o = role(s, "oni")[0], r = role(s, "runner")[0]
    put(s, r, 12.5, 0, 36.5)
    put(s, o, 10.9, 0, 36.5 - z)
    s.step(1)
    if (want === "oni") { s.eval(`setRole(P["${r}"], "runner")`); put(s, o, 10.6, 0, 36.5 - z) }
    s.eval(`P["${r}"].safeUntil = 0; P["${o}"].noTouchUntil = 0`)
    s.players[o].pos = [14.4, 120, 36.5 - z]
    s.step(1)
    assert.strictEqual(st(s, r, "role"), want)
  }
})

test("演出: 捕まった見た目・残像が消える・結果で片付く", () => {
  let r = ability("spider", 1, [20.5, 0, 3.5], [0, 0, 1], { before: (s, me, ot) => ot.forEach((o, i) => put(s, o, 20.5 + (i ? -4 : 4), 0, 3.5)) })
  const oni = role(r.s, "oni")[0]
  assert.strictEqual(r.s.players[oni].nodes.TorsoNode, "Cobweb")
  r.s.secs(2.7)
  assert.ok(!r.s.players[oni].nodes.TorsoNode && r.s.players[oni].opts.cameraTint === null)
  clean(r.s)
  r = ability("chrono", 1, [20.5, 0, 3.5], [0, 0, 1], { before: (s, me, ot) => ot.forEach((o, i) => put(s, o, 20.5 + (i ? -4 : 4), 0, 3.5)) })
  assert.strictEqual(r.s.players[role(r.s, "oni")[0]].nodes.TorsoNode, "Yellow Glass")
  r.s.say("p1", "!stop")
  r.s.step(3)
  assert.ok(!Object.values(r.s.players).some((p) => p.nodes.TorsoNode), "ロビーまで残った")
  clean(r.s)
  r = ability("teleporter", 0, [3.5, 0, 36.5], [1, 0, 0])
  const ghosts = () => Object.values(r.s.meshes).filter((m) => m.type === "Person" && m.set.opacity < 1).length
  assert.strictEqual(ghosts(), 1)
  r.s.secs(0.7)
  assert.strictEqual(ghosts(), 0)
  clean(r.s)
})

test("称号: 解放・自動装備・表示・選択・保存・不正値", () => {
  let { s, ids } = match(4, "infection")
  spread(s, ids)
  const o = role(s, "oni")[0]
  for (const r of role(s, "runner")) s.hit(o, r)
  s.secs(5)
  assert.ok(s.flew(o, /称号獲得: 初勝利/))
  assert.strictEqual(st(s, o, "title"), "first")
  assert.match(JSON.stringify(s.players[o].set.nameTagInfo.subtitle), /【初勝利】/)
  assert.strictEqual(s.players[o].set.lobbyLeaderboardValues.title, "初勝利")
  s.secs(6)
  assert.strictEqual(s.eval("M"), null)
  const shop = s.players[o].shop.title
  assert.strictEqual(Object.keys(shop).length, s.eval("TITLES.length"))
  assert.ok(shop.first.isSelected && shop.rookie.canBuy && !shop.demon.canBuy && shop.demon.buyButtonText === "3 / 100")
  // 持っていない称号は付けられない
  s.cb("onPlayerBoughtShopItem", o, "title", "demon", {})
  s.say(o, "!title king")
  assert.strictEqual(st(s, o, "title"), "first")
  s.say(o, "!title 新人")
  assert.strictEqual(st(s, o, "title"), "rookie")
  s.say(o, "!title 初勝利")
  // 入り直しても残る。獲得の知らせは二度出ない
  const name = s.players[o].name
  s.leave(o)
  const n = s.fly.length
  const again = s.join(name)
  s.secs(3)
  assert.strictEqual(st(s, again, "title"), "first")
  assert.strictEqual(st(s, again, "st.games"), 1)
  assert.strictEqual(s.fly.slice(n).filter((f) => /称号獲得/.test(f[1])).length, 0)
  clean(s)
  // 壊れた記録や、条件を満たしていない称号の指定は初期値に戻す
  const b = new Sim({ ...world(), db: { db_X: { pta_stats: "{broken", pta_title: "king" }, db_Y: { pta_stats: '{"games":"abc","streak":-4,"bestStreak":5}', pta_title: "invincible" } } })
  const x = b.join("X"), y = b.join("Y")
  b.secs(1)
  assert.strictEqual(st(b, x, "title"), "rookie")
  assert.strictEqual(st(b, x, "canSave"), true)
  assert.strictEqual(st(b, y, "title"), "invincible")
  assert.strictEqual(st(b, y, "st.games"), 0)
  assert.strictEqual(st(b, y, "st.streak"), 0)
})

test("称号: 連勝・爆弾に触れず勝利・救出・練習では増えない", () => {
  const { s, ids } = lobby(3)
  s.say(ids[0], "!start hot_potato tower")
  s.until(() => s.eval("M.phase") === "play", 10, "開始")
  s.step(2)
  spread(s, ids)
  const b1 = role(s, "bomb")[0]
  s.until(() => role(s, "spec").length === 1, 31, "爆発")
  const b2 = role(s, "bomb")[0], win = ids.find((i) => i !== b1 && i !== b2)
  spread(s, ids.filter((i) => i !== b1))
  s.until(() => s.eval("M.phase") === "result", 31, "決着")
  assert.strictEqual(st(s, win, "st.cleanBomb"), 1)
  assert.strictEqual(st(s, win, "st.bombWins"), 1)
  assert.strictEqual(st(s, win, "st.streak"), 1)
  assert.strictEqual(st(s, b2, "st.streak"), 0)
  s.until(() => s.eval("M") === null, 10, "ロビー")
  // 途中退出で連勝が切れる
  s.secs(1)
  s.say(ids[0], "!start crown_tag tower")
  s.secs(6)
  s.leave(win)
  assert.strictEqual(JSON.parse(s.db[s.db.db_P1 === undefined ? "" : "db_P" + (ids.indexOf(win) + 1)].pta_stats).streak, 0)
  clean(s)
  // 救出
  const f = match(4, "freeze_tag")
  spread(f.s, f.ids)
  const [p, q] = role(f.s, "runner")
  f.s.hit(role(f.s, "oni")[0], p)
  f.s.secs(1)
  near(f.s, q, p)
  f.s.step(2)
  assert.strictEqual(st(f.s, q, "st.rescues"), 1)
  // 練習
  const solo = lobby(1)
  solo.s.say(solo.ids[0], "!start infection box")
  solo.s.secs(135)
  assert.strictEqual(solo.s.eval("M"), null)
  assert.strictEqual(st(solo.s, solo.ids[0], "st.games"), 0)
  assert.strictEqual(st(solo.s, solo.ids[0], "st.escapes"), 0)
})

test("ショップ: 購入・装備・残高不足・再入室後も保持", () => {
  const { s, ids } = lobby(2)
  const [a, b] = ids
  const item = (id, k) => s.players[id].shop.kit[k]
  assert.strictEqual(item(a, "jumper").canBuy, false)
  s.cb("onPlayerBoughtShopItem", a, "kit", "jumper", {})
  assert.strictEqual(st(s, a, "kit"), "spider")
  s.say(a, "!coins 500")
  assert.strictEqual(s.players[a].currency, 500)
  assert.strictEqual(item(a, "jumper").canBuy, true)
  s.cb("onPlayerBoughtShopItem", a, "kit", "jumper", {})
  assert.strictEqual(st(s, a, "kit"), "jumper")
  assert.strictEqual(st(s, a, "coins"), 350)
  assert.strictEqual(item(a, "jumper").isSelected, true)
  s.say(a, "!kit ninja")
  s.say(a, "!kit runner")
  assert.deepStrictEqual({ ...s.db.db_P1 }, { pta_coins: 150, pta_kits: "spider,runner,jumper,ninja", pta_kit: "runner" })
  s.say(a, "!coins P2 70")
  assert.strictEqual(st(s, b, "coins"), 70)
  assert.strictEqual(s.db.db_P2.pta_coins, 70)
  s.leave(a)
  s.secs(1)
  const a2 = s.join("P1")
  s.secs(1)
  assert.strictEqual(st(s, a2, "coins"), 150)
  assert.strictEqual(st(s, a2, "kits").length, 4)
  assert.strictEqual(st(s, a2, "kit"), "runner")
  assert.strictEqual(s.players[a2].set.lobbyLeaderboardValues.coins, 150)
  clean(s)
})

test("保存: 読み込みに失敗した人の記録を上書きしない", () => {
  const s = new Sim({ ...world(), db: { db_X: { pta_coins: 999 } } })
  const id = s.join("X", { dbBroken: true })
  s.secs(1)
  s.eval(`addCoins(P["${id}"], 5)`)
  s.secs(3)
  s.leave(id)
  assert.strictEqual(s.db.db_X.pta_coins, 999)
})

test("管理コマンド: 権限・中止・1人練習・不正な入力", () => {
  const { s, ids } = lobby(2)
  assert.strictEqual(s.say(ids[1], "!buildmap"), false)
  assert.ok(s.said(/管理者だけ/) && s.eval("build") === null)
  for (const c of ["!start", "!stop", "!coins 5", "!debug"]) s.say(ids[1], c)
  assert.strictEqual(s.eval("M"), null)
  assert.strictEqual(st(s, ids[1], "coins"), 0)
  assert.strictEqual(s.say(ids[1], "hello"), undefined)
  for (const c of ["!", "!coins", "!coins abc", "!coins nobody 5", "!start xyz", "!vote", "!kit", "!kit xyz", "!stats", "!help", "!shop", "!debug", "!constructor", "!stop", "！help"]) assert.strictEqual(s.say(ids[0], c), false, c)
  s.leave(ids[1])
  for (const m of ["1", "2", "3", "4"]) {
    s.say(ids[0], "!start " + m)
    s.secs(125.5)
    s.secs(7)
    assert.strictEqual(s.eval("M"), null, m)
  }
  assert.strictEqual(st(s, ids[0], "coins"), 0)
  assert.strictEqual(st(s, ids[0], "wins"), 0)
  clean(s)
  s.eval('CFG.admins.push("Sub"); CFG.ownerIsAdmin = false')
  const sub = s.join("Sub")
  s.say(ids[0], "!coins 5")
  assert.strictEqual(st(s, ids[0], "coins"), 0)
  s.say(sub, "!coins 5")
  assert.strictEqual(st(s, sub, "coins"), 5)
})

test("creative の管理者: 試合中だけ解除して元に戻す", () => {
  const { s, ids } = lobby(2, { player: { creative: true } })
  assert.strictEqual(s.cb("onPlayerAttemptChangeBlock", ids[0]), undefined)
  assert.strictEqual(s.cb("onPlayerAttemptChangeBlock", ids[1]), "preventChange")
  for (let i = 0; i < 2; i++) {
    s.say(ids[0], "!start 1")
    assert.strictEqual(s.players[ids[0]].opts.creative, false)
    assert.strictEqual(s.cb("onPlayerAttemptChangeBlock", ids[0]), "preventChange")
    s.say(ids[0], "!stop")
    assert.strictEqual(s.players[ids[0]].opts.creative, true)
    s.secs(1)
  }
  clean(s)
})

test("コードの読み込み直し・未建築・消えたマップ", () => {
  const { s, ids } = match(3, "crown_tag")
  s.secs(2)
  s.load()   // 試合中に World Code を貼り直した状態
  s.secs(3)
  assert.strictEqual(s.eval("M"), null)
  for (const id of ids) assert.ok(s.players[id].pos[0] > 41 && !s.players[id].nodes.HeadMesh, "ロビーに戻らない")
  assert.strictEqual(Object.values(s.meshes).filter((m) => m.type === "Person").length, 3, "NPC が重複")
  clean(s)
  const e = new Sim({ owner: "db_A" })
  const a = e.join("A"), b = e.join("B")
  e.secs(3)
  assert.deepStrictEqual(e.players[a].pos, [100, 5, 100], "未建築なのに動かした")
  assert.ok(e.said(/!buildmap を実行/))
  assert.match(e.players[b].text.RightInfoText, /マップ準備中/)
  e.secs(25)
  assert.strictEqual(e.eval("M"), null)
  clean(e)
  const w = new Sim({ owner: "db_A", lobbyDb: world().lobbyDb })
  const c = w.join("A")
  w.secs(3)
  assert.strictEqual(w.eval("mapReady"), false)
  assert.ok(Math.abs(w.players[c].pos[1] - 5) < 1, "元の場所に戻らない " + w.players[c].pos)
  clean(w)
})

test("通し: 15人の自動プレイで4モードを3ステージ", () => {
  const { s, ids } = lobby(15, { real: true })
  const kits = s.eval("KIT_KEYS")
  ids.forEach((id, i) => s.eval(`P["${id}"].kits = KIT_KEYS.slice(); P["${id}"].kit = "${kits[i]}"`))
  const seen = watchEnglish(s)
  ids.forEach((id, i) => { if (i % 2) s.say(id, "!lang en") })   // 半分の人は英語
  s.eval("var uses = {}, fire0 = fire; fire = (s, slot, q) => { const ok = fire0(s, slot, q); if (ok) uses[s.mKit + slot] = (uses[s.mKit + slot] || 0) + 1; return ok }")
  s.bot = () => {
    if (s.eval("!M || M.phase !== 'play'")) return
    for (const id of Object.keys(s.players)) {
      const p = s.players[id]
      const r = st(s, id, "role")
      const chase = { oni: "runner", bomb: "alive", chaser: "crown", runner: "oni", alive: "bomb", crown: "chaser" }[r]
      if (!chase) { p.move = [0, 0]; continue }
      const t = role(s, chase).filter((x) => x !== id).sort((x, y) => Math.hypot(...s.players[x].pos.map((v, i) => v - p.pos[i])) - Math.hypot(...s.players[y].pos.map((v, i) => v - p.pos[i])))[0]
      const sign = ["runner", "alive", "crown"].includes(r) ? -1 : 1
      if (t && Math.random() < 0.1) {
        const d = s.players[t].pos.map((v, i) => (v - p.pos[i]) * sign + (Math.random() - 0.5) * 6)
        const n = Math.hypot(...d) || 1
        p.dir = d.map((v) => v / n)
        p.move = [p.dir[0], p.dir[2]]
      }
      p.jump = Math.random() < 0.3
      if (Math.random() < 0.05) p.crouch = !p.crouch
      if (Math.random() < 0.05) s.use(id, Math.random() < 0.6 ? 0 : 1)
      assert.ok(s.eval(`inArena([${p.pos}], -0.01)`), "脱走 " + s.eval("stage.name") + " " + p.pos)
    }
  }
  let ends = 0
  for (let i = 0; i < 12; i++) {
    const mode = (i % 4) + 1
    ids.forEach((id, k) => s.eval(`P["${id}"].kit = "${kits[(k + i * 7) % kits.length]}"`))
    s.say(ids[0], "!start " + mode + " " + ((i % 3) + 1))
    s.until(() => s.eval("M && M.phase") === "result", 500, "試合 " + mode)
    s.until(() => s.eval("M") === null, 10, "ロビー")
    ends++
    s.secs(1)
    const w = world().world
    assert.strictEqual(s.world.size, w.size, "試合後にブロックが残った")
  }
  clean(s)
  if (process.env.SHOW) console.log([...seen].sort().join("\n"))
  console.log("    英語で届いた文字: " + seen.size + " 種類")
  assert.strictEqual(ends, 12)
  assert.ok(Object.values(s.meshes).every((m) => s.eval("NPCS").some((n) => n.name === m.name)), "残像やワイヤーが残った")
  assert.ok(ids.every((id) => st(s, id, "st.games") === 12))
  const uses = s.eval("uses")
  assert.strictEqual(Object.keys(uses).length, 38, "使われた能力 " + JSON.stringify(uses))
  console.log("    最大の引数:", s.maxArg, "バイト  使った API:", s.used.size, " タッチ合計:", ids.reduce((n, id) => n + st(s, id, "tags"), 0))
})

console.log(process.exitCode ? "失敗あり" : count + " 件すべて成功")
