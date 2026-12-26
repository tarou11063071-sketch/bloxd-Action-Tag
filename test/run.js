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
function test(name, fn) {
  if (only && !name.includes(only)) return
  const t = Date.now()
  try { fn() } catch (e) { console.log("NG  " + name + "\n" + e.stack.split("\n").filter((l) => !/node:internal/.test(l)).slice(0, 12).join("\n")); process.exitCode = 1; return }
  count++
  console.log("OK  " + name + "  (" + (Date.now() - t) + "ms)")
}
const clean = (s) => { assert.deepStrictEqual(s.problems, []); assert.deepStrictEqual([...s.eval("errs")], []) }

// 建築済みの世界を 1 回だけ作って使い回す
let built = null
function world() {
  if (!built) {
    const s = new Sim({ owner: "db_Owner" })
    const a = s.join("Owner")
    s.step(5)
    s.say(a, "!buildmap")
    s.until(() => s.eval("mapReady") === true, 60, "建築")
    clean(s)
    built = { world: s.world, lobbyDb: s.lobbyDb, placed: s.world.size, max: s.maxSetPerTick }
  }
  return { world: new Map(built.world), lobbyDb: { ...built.lobbyDb } }
}
function lobby(n, o = {}) {
  const s = new Sim({ ...world(), owner: "db_P1", ...o })
  const ids = []
  for (let i = 1; i <= n; i++) ids.push(s.join("P" + i, o.player))
  s.secs(2)
  return { s, ids }
}
function match(n, mode, o) {
  const { s, ids } = lobby(n, o)
  if (o && o.kit) for (const id of ids) s.eval(`P["${id}"].kits = KIT_KEYS.slice(); P["${id}"].kit = "${o.kit}"`)
  s.say(ids[0], "!start " + mode)
  s.until(() => s.eval("M && M.phase") === "play", 10, "開始")
  s.step(2)
  return { s, ids }
}
const st = (s, id, expr) => s.eval(`P["${id}"].${expr}`)
const role = (s, r) => Object.keys(s.players).filter((id) => st(s, id, "role") === r)
const put = (s, id, x, y, z) => { s.players[id].pos = [x, 120 + y, z]; s.players[id].vel = [0, 0, 0]; s.eval(`P["${id}"].pos = [${x}, ${120 + y}, ${z}]`) }
const near = (s, a, b) => { const p = s.players[b].pos; put(s, a, p[0] + 0.7, p[1] - 120, p[2]) }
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

test("建築: 完成・上限・ロビー到着", () => {
  world()
  assert.ok(built.placed > 5000)
  assert.ok(built.max <= 600 && built.max >= 400, "1 tick の設置数 " + built.max)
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
  s.world.delete("20,124,14"); s.world.set("5,121,30", "Dirt")
  s.say(a, "!buildmap")
  s.until(() => s.eval("build") === null, 200, "修復")
  assert.ok(s.said(/2 ブロックを設置/))
  assert.strictEqual(s.world.size, w.size)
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

test("マップ: 密閉・スポーン・徒歩で全部の高さに登れる", () => {
  const s = new Sim(world())
  const solid = (x, y, z) => s.isSolid(x, y, z)
  // 密閉: 内側の空気を広げても、壁の外に出ない
  for (const [start, lo, hi] of [[[20, 135, 2], [-1, 119, -1], [40, 142, 40]], [[51, 132, 26], [41, 129, 10], [60, 136, 29]]]) {
    const seen = new Set(), q = [start]
    while (q.length) {
      const [x, y, z] = q.pop()
      const k = x + "," + y + "," + z
      if (seen.has(k) || solid(x, y, z)) continue
      seen.add(k)
      assert.ok(x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2], "外に出られる " + k)
      for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) q.push([x + d[0], y + d[1], z + d[2]])
    }
    assert.ok(seen.size > 1000)
  }
  // スポーン地点: 埋まらず、床がある
  const spots = s.eval("SPAWNS.concat(TOWER_SPAWNS).map((p) => ap(...p)).concat([lp(...LOBBY_SPAWN), lp(...NPC_POS)])")
  for (const p of spots) { assert.ok(s.free(p), "埋まる " + p); assert.ok(solid(p[0], p[1] - 1, p[2]), "床が無い " + p) }
  // 徒歩 + ジャンプ (高さ 1、距離 3 まで) で行ける場所
  const stand = (x, y, z) => solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z)
  const seen = new Set(["20,120,3"]), q = [[20, 120, 3]]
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
  const reach = { "タワー1階": [16, 125, 16], "タワー2階": [22, 130, 19], "タワー3階": [20, 135, 20], "北バルコニー": [20, 126, 1], "南バルコニー": [20, 126, 38], "西バルコニー": [1, 131, 20], "東バルコニー": [38, 131, 20], "柱1": [9, 138, 9], "柱2": [30, 138, 9], "柱3": [9, 138, 30], "柱4": [30, 138, 30], "角": [2, 126, 2], "2枚壁の上": [17, 128, 7] }
  const miss = Object.keys(reach).filter((k) => !seen.has(reach[k].join(",")))
  console.log("    徒歩で行けない場所:", miss.join(", ") || "なし")
  assert.ok(miss.every((k) => k === "2枚壁の上"), miss.join())
  for (const p of spots.slice(0, 20)) assert.ok(seen.has(p.map(Math.floor).join(",")), "孤立 " + p)
})

test("ロビー: 2人で20秒後に投票の多いモードが始まる", () => {
  const { s, ids } = lobby(1)
  assert.match(s.players[ids[0]].text.RightInfoText, /あと1人で開始/)
  ids.push(s.join("P2"), s.join("P3"))
  s.secs(2)
  s.cb("onPlayerBoughtShopItem", ids[0], "vote", "freeze_tag", {})
  s.say(ids[1], "!vote 3")
  s.say(ids[2], "!vote 王冠争奪戦")
  assert.match(s.players[ids[0]].shop.vote.freeze_tag.customTitle, /2票/)
  const t = s.t
  s.until(() => s.eval("M") !== null, 25, "開始")
  assert.ok(s.t - t > 15000 && s.t - t <= 21000, "待ち時間 " + (s.t - t))
  assert.strictEqual(s.eval("M.mode"), "freeze_tag")
  s.until(() => s.eval("M.phase") === "play", 6, "START")
  for (const w of [/^氷鬼$/, /^3$/, /^2$/, /^1$/, /START!/]) assert.ok(s.flew(ids[0], w), String(w))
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

test("ロビー: 外に落ちたら戻す・NPC・持ち物", () => {
  const { s, ids } = lobby(1)
  const npc = s.eval("npcId")
  assert.ok(npc && Object.values(s.meshes).filter((m) => m.type === "Person").length === 1)
  s.cb("onPlayerAltAction", ids[0], 1, 1, 1, "Air", npc)
  assert.strictEqual(s.players[ids[0]].opened, "kit")
  s.secs(1)
  s.use(ids[0], 1)
  assert.strictEqual(s.players[ids[0]].opened, "vote")
  s.players[ids[0]].pos = [51, 100, 20]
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
  s.until(() => role(s, "spec").length === 1, 21, "爆発")
  assert.strictEqual(st(s, b, "role"), "spec")
  assert.strictEqual(s.players[b].opts.canFly, true)
  assert.strictEqual(s.players[b].set.canSee, false)
  s.step(10)
  spread(s, ids.filter((i) => i !== b))
  const t = s.t
  assert.strictEqual(role(s, "bomb").length, 1)
  const last = role(s, "alive")[0]
  s.until(() => s.eval("M.phase") === "result", 21, "決着")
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
  assert.ok(!s.players[a].nodes.TorsoNode && s.players[a].opts.speedMultiplier === 1 && s.players[a].opts.cameraTint === null)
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
  s.use(me, slot)
  return { s, me, others, from, p: s.players[me] }
}
const cd = (s, me, slot) => (st(s, me, "cd")[slot] - s.t) / 1000

test("スパイダー: フックで足場の上・柱・天井へ飛び、クールタイムを表示", () => {
  // 地上からタワー1階の縁
  let r = ability("spider", 0, [5.5, 0, 25.5], [1, 0.4, 0])
  assert.ok(Math.abs(cd(r.s, r.me, "main") - 3.5) < 0.01)
  assert.ok(Object.values(r.s.meshes).some((m) => m.type === "Box"), "ワイヤーが無い")
  r.s.secs(1.6)
  assert.ok(r.p.pos[1] >= 125 && r.p.pos[0] > 12, "縁に乗れない " + r.p.pos)
  assert.ok(!Object.values(r.s.meshes).some((m) => m.type === "Box"), "ワイヤーが残る")
  r.s.use(r.me, 0)
  assert.ok(r.s.flew(r.me, /あと \d\.\d秒/))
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
  assert.ok(r.p.opts.speedMultiplier === 1 && r.s.players[oni].opts.speedMultiplier <= 0.31 && r.s.players[ally].opts.speedMultiplier === 1)
  assert.ok(r.s.players[oni].effects.Slowness)
  r.s.secs(2.6)
  assert.ok(r.s.players[oni].opts.speedMultiplier === 1 && !r.s.players[oni].effects.Slowness)
  clean(r.s)
})

test("ランナー: ダッシュの距離・空中・加速", () => {
  let r = ability("runner", 0, [3.5, 0, 36.5], [1, 0, 0])
  r.s.secs(0.8)
  const d = r.p.pos[0] - r.from[0]
  console.log("    エアダッシュの移動距離:", d.toFixed(1))
  assert.ok(d > 6 && d < 14)
  r = ability("runner", 1, [3.5, 0, 36.5], [1, 0, 0])
  r.s.step()
  assert.ok(r.p.opts.speedMultiplier > 1.5 && r.p.effects.Speed)
  r.s.secs(4.1)
  assert.ok(Math.abs(r.p.opts.speedMultiplier - 1.06) < 0.001 && !r.p.effects.Speed)
  clean(r.s)
})

test("ジャンパー: 2段ジャンプの設定・小ジャンプ・特大ジャンプ", () => {
  let r = ability("jumper", 0, [3.5, 0, 36.5], [1, 0, 0])
  assert.strictEqual(r.p.opts.airJumpCount, 1)
  assert.strictEqual(r.p.opts.fallDamage, false)
  r = ability("jumper", 1, [20.5, 0, 9.5], [0, 1, 0])
  let top = 0
  for (let i = 0; i < 40; i++) { r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  console.log("    スーパージャンプの高さ:", top.toFixed(1))
  assert.ok(top > 8 && top < 13)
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
  assert.ok(r.p.effects.Invisible && r.p.opts.speedMultiplier > 1.3)
  assert.strictEqual(r.p.tag, "")
  r.s.secs(3.1)
  assert.ok(!r.p.effects.Invisible && r.p.tag !== "")
  let top = 0
  for (let i = 0; i < 120; i++) { r.p.jump = i % 3 !== 0; r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  console.log("    壁キックだけで登れた高さ:", top.toFixed(1))
  assert.ok(top > 5, "壁キックで登れない " + top)
  clean(r.s)
  // 空中 + 壁際で通常能力
  r = ability("ninja", 0, [16.4, 4, 7.5], [1, 0, 0], { before: (s, me) => { put(s, me, 16.4, 5, 7.5); s.step(4) } })
  r.s.step(6)
  assert.ok(r.p.pos[0] < r.from[0] - 1 && r.p.pos[1] > r.from[1] + 0.5, "壁の反対 + 上へ飛ばない")
  clean(r.s)
})

test("テレポーター: ブリンクは壁に埋まらず外にも出ない・スワップ", () => {
  let r = ability("teleporter", 0, [3.5, 0, 36.5], [1, 0, 0])
  assert.ok(Math.abs(r.p.pos[0] - r.from[0] - 5) < 0.01)
  const { s, me, p } = r
  let n = 0
  for (let i = 0; i < 400; i++) {
    const at = [1 + Math.random() * 38, Math.random() * 19, 1 + Math.random() * 38]
    if (!s.free([at[0], 120 + at[1], at[2]])) continue
    put(s, me, ...at)
    aim(s, me, [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5])
    s.eval(`P["${me}"].cd.main = 0; P["${me}"].lastAlt = 0`)
    s.use(me, 0)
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

test("クロノ: 3秒前の位置へ戻る・タイムストップ", () => {
  const { s, ids } = match(3, "infection", { kit: "chrono" })
  spread(s, ids)
  const me = role(s, "runner")[0], oni = role(s, "oni")[0]
  put(s, me, 3.5, 0, 36.5)
  s.players[me].move = [1, 0]
  s.secs(5)
  const h = s.players[me].pos.slice()
  s.use(me, 0)
  const back = h[0] - s.players[me].pos[0]
  s.players[me].move = [0, 0]
  assert.ok(back > 6 || s.players[me].pos[0] < h[0], "戻らない " + back)
  assert.ok(Math.abs(cd(s, me, "main") - 6) < 0.01)
  s.step(5)
  const p = s.players[me].pos
  put(s, oni, p[0] + 4, p[1] - 120, p[2])
  s.step()
  s.use(me, 1)
  s.step()
  assert.ok(s.players[oni].opts.speedMultiplier <= 0.41)
  clean(s)
})

test("ブラスター: ロケットジャンプ・衝撃波", () => {
  let r = ability("blaster", 0, [30.5, 0, 36.5], [1, -0.5, 0])
  let top = 0
  for (let i = 0; i < 30; i++) { r.s.step(); top = Math.max(top, r.p.pos[1] - 120) }
  assert.ok(top > 5 && r.p.pos[0] < r.from[0] - 3, "視線と逆の上へ飛ばない " + top)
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
  assert.ok(r.p.opts.speedMultiplier >= 1.4)
  const oni = role(r.s, "oni")[0], ally = role(r.s, "runner").filter((i) => i !== r.me)[0]
  put(r.s, r.me, 20.5, 0, 36.5)
  put(r.s, ally, 10.5, 0, 36.5)
  r.s.step(2)
  assert.ok(r.s.players[ally].opts.speedMultiplier >= 1.4)
  put(r.s, ally, 30.5, 0, 36.5)
  put(r.s, oni, 10.5, 0, 36.5)
  r.s.step(2)
  assert.strictEqual(r.s.players[oni].opts.speedMultiplier, 1)
  // 試合が終わったら、時間前でも片付く
  r.s.say("p1", "!stop")
  const w = world().world
  for (const [k, v] of r.s.world) assert.strictEqual(w.get(k), v, "残ったブロック " + k)
  assert.strictEqual(w.size, r.s.world.size)
  clean(r.s)
})

test("能力: 押しっぱなしで連打表示しない・ボタン・落下", () => {
  const { s, ids } = match(2, "infection", { kit: "blaster" })
  spread(s, ids)
  const me = role(s, "runner")[0]
  put(s, me, 30.5, 0, 36.5)
  aim(s, me, [-1, 0, 0])
  s.use(me, 0)
  const n = s.fly.length
  for (let i = 0; i < 20; i++) { s.step(); s.use(me, 0) }
  assert.strictEqual(s.fly.slice(n).filter((f) => f[0] === me && /あと/.test(f[1])).length, 0)
  s.secs(1)
  s.cb("onPlayerPressedButton", me, "main")
  assert.ok(s.fly.slice(n).some((f) => f[0] === me && /あと/.test(f[1])))
  s.secs(3)
  s.players[me].hp = 5
  put(s, me, 20.5, 15, 3.5)
  s.players[me].fallFrom = 135; s.players[me].ground = false; s.players[me].safeFall = false
  s.secs(2)
  assert.ok(s.players[me].hp > 50 && s.flew(me, /着地失敗/))
  clean(s)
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
  assert.strictEqual(Object.values(s.meshes).filter((m) => m.type === "Person").length, 1, "NPC が重複")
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

test("通し: 8人の自動プレイで4モードを各2試合", () => {
  const { s, ids } = lobby(8)
  const kits = s.eval("KIT_KEYS")
  ids.forEach((id, i) => s.eval(`P["${id}"].kits = KIT_KEYS.slice(); P["${id}"].kit = "${kits[i]}"`))
  const uses = {}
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
      if (Math.random() < 0.05) { const slot = Math.random() < 0.6 ? 0 : 1; const before = st(s, id, "cd")[slot ? "sub" : "main"]; s.use(id, slot); if (st(s, id, "cd")[slot ? "sub" : "main"] !== before) { const k = st(s, id, "mKit") + slot; uses[k] = (uses[k] || 0) + 1 } }
      assert.ok(p.pos[1] > 118 && p.pos[1] < 142 && p.pos[0] > -1 && p.pos[0] < 41 && p.pos[2] > -1 && p.pos[2] < 41, "脱走 " + p.pos)
    }
  }
  let ends = 0
  for (const mode of [1, 2, 3, 4, 1, 2, 3, 4]) {
    s.say(ids[0], "!start " + mode)
    s.until(() => s.eval("M && M.phase") === "result", 200, "試合 " + mode)
    s.until(() => s.eval("M") === null, 10, "ロビー")
    ends++
    s.secs(1)
    const w = world().world
    assert.strictEqual(s.world.size, w.size, "試合後にブロックが残った")
  }
  clean(s)
  assert.strictEqual(ends, 8)
  assert.strictEqual(Object.keys(uses).length, 16, "使われた能力 " + JSON.stringify(uses))
  console.log("    最大の引数:", s.maxArg, "バイト  使った API:", s.used.size, " タッチ合計:", ids.reduce((n, id) => n + st(s, id, "tags"), 0))
})

console.log(process.exitCode ? "失敗あり" : count + " 件すべて成功")
