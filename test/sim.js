// index.js を Node 上で動かすための Bloxd の模擬環境。
// 公式ドキュメントの名前一覧 (bloxd-names.json) に無い API / ブロック / アイテム / 音 / 設定を使うと例外になる。
// 移動は簡単な物理計算で再現している。実機と同じ数値ではない点に注意。
const fs = require("fs")
const path = require("path")
const vm = require("vm")

const NAMES = JSON.parse(fs.readFileSync(path.join(__dirname, "bloxd-names.json"), "utf8"))
const SETS = {}
for (const k in NAMES) SETS[k] = new Set(NAMES[k])
const SRC = fs.readFileSync(path.join(__dirname, "..", process.env.FILE || "index.js"), "utf8")
const DT = 0.05
const BASIC = ["globalThis", "undefined", "NaN", "Infinity", "isFinite", "Object", "Array", "String", "Number", "Boolean", "Math", "JSON", "console", "Error", "RegExp", "Function"]
const MAX_ARG = 1400   // 実機は約 1500 バイトを超える引数で止まる
const SOFT = new Set(["Air", "Yellow Carpet", "Strong Jump Pad"])

const bytes = (v) => Buffer.byteLength(JSON.stringify(v) || "")
const num = (...v) => v.every((x) => typeof x === "number" && Number.isFinite(x))
function need(ok, what) { if (!ok) throw new Error("NG " + what) }

class Sim {
  constructor(o = {}) {
    this.t = 1900000000000
    this.world = o.world || new Map()
    this.db = o.db || {}
    this.lobbyDb = o.lobbyDb || {}
    this.owner = o.owner || null
    this.wide = o.wide
    this.loadRadius = o.loadRadius || Infinity
    this.players = {}
    this.meshes = {}
    this.nextId = 1
    this.chat = []
    this.fly = []
    this.sounds = []
    this.problems = []
    this.used = new Set()
    this.maxArg = 0
    this.setPerTick = 0
    this.maxSetPerTick = 0
    this.bot = null
    this.load()
  }

  load() {
    const api = (this.api = this.makeApi())
    this.ctx = vm.createContext({ console, Math, JSON, Object, Array, String, Number, isFinite, Infinity })
    // World Code のエンジンに無い機能 (Uint8Array など) を使ったら失敗するように、基本の物だけ残す
    vm.runInContext("for (const k of Object.getOwnPropertyNames(globalThis)) if (!" + JSON.stringify(BASIC) + ".includes(k)) delete globalThis[k]", this.ctx)
    this.ctx.api = new Proxy({}, {
      get: (_, name) => {
        if (name === "ownerDbId") return this.owner
        if (!SETS.api.has(name)) throw new Error("存在しない API: " + String(name))
        this.used.add(name)
        if (!api[name]) throw new Error("模擬環境に未実装: " + name)
        return (...args) => {
          for (const a of args) this.maxArg = Math.max(this.maxArg, bytes(a))
          try {
            for (const a of args) need(bytes(a) < MAX_ARG, "引数が大きすぎる " + bytes(a) + " " + name)
            if (this.onCall) this.onCall(name, args)
            return api[name](...args)
          } catch (e) { this.problems.push(name + ": " + e.message); throw e }
        }
      },
    })
    vm.runInContext((this.wide ? SRC.replace(/wide: [\d.]+/, "wide: " + this.wide) : SRC), this.ctx, { filename: "index.js" })
    // 部屋の外では M が null になるので、最初の部屋の中として調べる
    const run = (code) => vm.runInContext(code, this.ctx)
    this.eval = (code) => {
      const keep = run("M")
      run("M = rooms[0] || null; if (M) stage = M.stage")
      try { return run(code) } finally { this.ctx.__keep = keep; run("M = __keep") }
    }
  }
  cb(name, ...args) { return this.ctx[name] ? this.ctx[name](...args) : undefined }

  key(x, y, z) { return x + "," + y + "," + z }
  loaded(x, y, z) {
    if (this.loadRadius === Infinity) return true
    const c = [x, y, z].map((v) => Math.floor(v / 32) * 32 + 16)
    return Object.values(this.players).some((p) => Math.max(Math.abs(p.pos[0] - c[0]), Math.abs(p.pos[2] - c[2])) <= this.loadRadius)
  }
  block(x, y, z) { return this.world.get(this.key(x, y, z)) || "Air" }
  isSolid(x, y, z) { return !SOFT.has(this.block(Math.floor(x), Math.floor(y), Math.floor(z))) }

  makeApi() {
    const s = this
    const pl = (id) => { need(s.players[id], "いないプレイヤー " + id); return s.players[id] }
    const en = (id) => { need(s.players[id] || s.meshes[id], "いない相手 " + id); return s.players[id] || s.meshes[id] }
    const styled = (m) => {
      if (typeof m === "string") return m
      need(Array.isArray(m), "文字の形式")
      return m.map((p) => {
        if (typeof p === "string") return p
        need(typeof p.str === "string", "str " + JSON.stringify(p))
        if (p.style) for (const k in p.style) need(["color", "fontSize", "fontWeight"].includes(k), "style " + k)
        return p.str
      }).join("")
    }
    const snd = (n) => need(SETS.sounds.has(n) || NAMES.sounds.some((x) => x.startsWith(n)), "音 " + n)
    const image = (n) => need(SETS.blocks.has(n) || SETS.items.has(n) || SETS.icons.has(n), "画像 " + n)
    const vec = (p) => need(Array.isArray(p) && p.length === 3 && num(...p), "座標 " + JSON.stringify(p))
    const posSet = (o) => { if (o) { if (Array.isArray(o.playerIdOrPos)) vec(o.playerIdOrPos); else en(o.playerIdOrPos) } }
    return {
      now: () => s.t,
      isNearInterrupt: () => false,
      getPlayerIds: () => Object.keys(s.players),
      getEntityName: (id) => en(id).name,
      getPlayerDbId: (id) => pl(id).dbId,
      getPosition: (id) => en(id).pos.slice(),
      setPosition: (id, x, y, z) => { need(num(x, y, z), "setPosition"); const e = en(id); e.pos = [x, y, z]; if (e.vel) e.teleports++ },
      isPlayerCrouching: (id) => !!pl(id).crouch,
      getVelocity: (id) => pl(id).vel.slice(),
      setVelocity: (id, x, y, z) => { need(num(x, y, z), "setVelocity"); pl(id).vel = [x, y, z]; if (y > 0) pl(id).ground = false },
      getPlayerFacingInfo: (id) => ({ camPos: [0, 0, 0], dir: pl(id).dir.slice(), angleDir: {}, moveHeading: 0 }),
      setCameraDirection: (id, d) => { vec(d); const n = Math.hypot(...d); need(n > 0, "向きが 0"); pl(id).dir = d.map((v) => v / n) },
      getBlock: (x, y, z) => { need(num(x, y, z), "getBlock"); return s.loaded(x, y, z) ? s.block(x, y, z) : "Unloaded" },
      setBlock: (x, y, z, b) => {
        need([x, y, z].every(Number.isInteger), "setBlock 座標")
        need(SETS.blocks.has(b) || b === "Air", "ブロック " + b)
        need(s.loaded(x, y, z), "未読み込みへの設置")
        s.setPerTick++
        if (b === "Air") s.world.delete(s.key(x, y, z)); else s.world.set(s.key(x, y, z), b)
      },
      isBlockInLoadedChunk: (x, y, z) => { need(num(x, y, z), "isBlockInLoadedChunk"); return s.loaded(x, y, z) },
      getBlockSolidity: (x, y, z) => { need([x, y, z].every(Number.isInteger), "getBlockSolidity"); return !s.loaded(x, y, z) || s.isSolid(x, y, z) },
      getBlockCoordinatesPlayerStandingOn: (id) => { const p = pl(id); return p.ground ? [[Math.floor(p.pos[0]), Math.floor(p.pos[1]) - 1, Math.floor(p.pos[2])]] : [] },
      getClientOption: (id, k) => { need(SETS.options.has(k), "option " + k); return pl(id).opts[k] },
      setClientOption: (id, k, v) => {
        need(SETS.options.has(k), "option " + k)
        need(v !== undefined, "option が undefined " + k)
        const p = pl(id)
        if (k === "RightInfoText" || /^middleText/.test(k)) p.text[k] = styled(v)
        if (k === "customButtons") for (const b of v) { image(b.icon); need(/^Key[A-Z]$/.test(b.keycode), "keycode") }
        p.opts[k] = v
      },
      setEveryoneSettingForPlayer: (id, k) => { pl(id); need(SETS.entity.has(k), "entity " + k) },
      setTargetedPlayerSettingForEveryone: (id, k, v) => {
        need(SETS.entity.has(k), "entity " + k)
        need(v !== undefined, "entity が undefined " + k)
        const e = en(id)
        if (k === "nameTagInfo") { if (v.content) e.tag = styled(v.content); if (v.subtitle) styled(v.subtitle) }
        e.set[k] = v
        for (const o of Object.values(s.players)) if (o.sees[id]) delete o.sees[id][k]   // 全員あての設定は、個別の設定を上書きする
      },
      setOtherEntitySetting: (id, t, k, v) => {
        need(SETS.entity.has(k), "entity " + k)
        need(v !== undefined, "entity が undefined " + k)
        en(t)
        if (k === "nameTagInfo") { if (v.content) styled(v.content); if (v.subtitle) styled(v.subtitle) }
        const o = pl(id).sees
        o[t] = { ...o[t], [k]: v }
      },
      updateEntityNodeMeshAttachment: (id, node, type, o) => {
        need(["TorsoNode", "HeadMesh", "ArmRightMesh", "ArmLeftMesh", "LegLeftMesh", "LegRightMesh"].includes(node), "node " + node)
        if (type) { need(type === "BloxdBlock", "type"); need(SETS.blocks.has(o.blockName), "ブロック " + o.blockName) }
        pl(id).nodes[node] = type ? o.blockName : null
      },
      attemptCreateMeshEntity: (type, o, name) => {
        need(["Box", "BloxdBlock", "Person"].includes(type), "mesh " + type)
        if (o.lineToEId) en(o.lineToEId)
        const id = "mesh" + s.nextId++
        s.meshes[id] = { name: name || "", pos: [0, 0, 0], set: {}, type }
        return id
      },
      deleteMeshEntity: (id) => { need(s.meshes[id], "無い mesh"); delete s.meshes[id]; return true },
      getEntitiesInRect: (a, b) => { vec(a); vec(b); return Object.keys({ ...s.players, ...s.meshes }).filter((id) => en(id).pos.every((v, i) => v >= a[i] && v <= b[i])) },
      applyEffect: (id, n, ms, o) => { need(SETS.effects.has(n), "effect " + n); need(ms === null || num(ms), "effect ms"); pl(id).effects[n] = (o && o.inbuiltLevel) || 1 },
      removeEffect: (id, n) => { need(SETS.effects.has(n), "effect " + n); delete pl(id).effects[n] },
      setHealth: (id, h) => { pl(id).hp = h; return true },
      preventFallDamageNextGrounding: (id) => { pl(id).safeFall = true },
      shakePlayerCamera: (id, p, ms) => { pl(id); need(num(p, ms) && p >= 0 && p <= 1, "shake") },
      initiateMiddleScreenBar: (id, ms) => { pl(id); need(num(ms), "bar") },
      playSound: (id, n, v, r) => { pl(id); snd(n); need(num(v, r) && v >= 0 && v <= 1 && r >= 0.5 && r <= 4, "音量 " + n); s.sounds.push([id, n]) },
      broadcastSound: (n, v, r, p) => { snd(n); need(num(v, r) && v >= 0 && v <= 1 && r >= 0.5 && r <= 4, "音量 " + n); posSet(p); s.sounds.push(["*", n]) },
      playParticleEffect: (o) => {
        vec(o.pos1); vec(o.pos2)
        if (o.presetId) return need(SETS.presets.has(o.presetId), "preset " + o.presetId)
        need(SETS.textures.has(o.texture), "texture " + o.texture)
        vec(o.dir1); vec(o.dir2); vec(o.gravity)
        need(num(o.minLifeTime, o.maxLifeTime, o.minEmitPower, o.maxEmitPower, o.minSize, o.maxSize, o.manualEmitCount, o.blendMode), "particle")
        for (const c of o.colorGradients) need(c.minColor.length === 4 && c.maxColor.length === 4, "color")
      },
      sendMessage: (id, m) => { pl(id); s.chat.push([id, styled(m)]) },
      sendFlyingMiddleMessage: (id, m, d, ms) => { pl(id); need(num(d, ms), "fly"); s.fly.push([id, styled(m), s.t]) },
      setDirectionArrow: (id, k, p, t, d, st) => { vec(p); need(typeof k === "string" && typeof t === "string" && typeof d === "boolean" && st.color, "arrow"); pl(id).arrows[k] = { p, t } },
      clearDirectionArrow: (id, k) => { if (k === null) pl(id).arrows = {}; else delete pl(id).arrows[k] },
      setItemSlot: (id, i, item, n, a) => {
        need(SETS.items.has(item) || SETS.blocks.has(item), "アイテム " + item)
        if (a && a.customAttributes) need(num(a.customAttributes.bar.fraction), "bar")
        pl(id).inv[i] = { item, ...a }
      },
      clearInventory: (id) => { pl(id).inv = {} },
      getSelectedInventorySlotI: (id) => pl(id).slot,
      setSelectedInventorySlotI: (id, i) => { pl(id).slot = i },
      createShopItemForPlayer: (id, c, k, it) => {
        image(it.image)
        for (const f of Object.keys(it)) need(["image", "canBuy", "isSelected", "sortPriority", "customTitle", "buyButtonText", "description"].includes(f), "shop " + f)
        const p = pl(id); (p.shop[c] = p.shop[c] || {})[k] = it
      },
      configureShopCategoryForPlayer: (id, c, o) => { pl(id).pages[c] = o },
      openShop: (id, t, c) => { pl(id).opened = c },
      setCurrency: (id, k, o) => { need(num(o.amount) && o.icon, "currency"); pl(id).currency = o.amount },
      setCurrencyAmount: (id, k, n) => { need(pl(id).currency !== undefined && num(n), "currency"); pl(id).currency = n },
      getPlayerDbValue: (id, k) => { const p = pl(id); if (p.dbBroken) throw new Error("db"); const d = s.db[p.dbId] || {}; return k in d ? d[k] : null },
      setPlayerDbValue: (id, k, v) => { need(typeof v === "string" || num(v), "db 値"); const d = pl(id).dbId; (s.db[d] = s.db[d] || {})[k] = v },
      getLobbyDbValue: (k) => (k in s.lobbyDb ? s.lobbyDb[k] : null),
      setLobbyDbValue: (k, v) => { s.lobbyDb[k] = v },
    }
  }

  join(name, o = {}) {
    const id = "p" + this.nextId++
    this.players[id] = {
      id, name, dbId: "db_" + name, pos: o.pos || [100, 5, 100], vel: [0, 0, 0], dir: [0, 0, 1], move: [0, 0], jump: false, ground: true, airJumps: 0,
      opts: { creative: !!o.creative }, text: {}, set: {}, nodes: {}, effects: {}, inv: {}, slot: 0, arrows: {}, shop: {}, pages: {}, sees: {}, hp: 100, fallFrom: 0, teleports: 0, dbBroken: !!o.dbBroken,
    }
    this.cb("onPlayerJoin", id, false)
    return id
  }
  leave(id) { this.cb("onPlayerLeave", id); delete this.players[id] }
  say(id, m) { return this.cb("onPlayerChat", id, m) }
  use(id, slot) { this.players[id].slot = slot; this.cb("onPlayerAltAction", id, undefined, undefined, undefined, "Air", null) }
  // 地面からジャンプし、空中でもう一度ジャンプする
  airJump(id) {
    const p = this.players[id]
    p.jump = false; this.step()
    p.jump = true; this.step(); p.jump = false; this.step(4)
    p.jump = true; this.step(); p.jump = false
  }
  // いまの状態で 1 回だけジャンプを押す
  tapJump(id) {
    const p = this.players[id]
    p.jump = false; this.step()
    p.jump = true; this.step(); p.jump = false
  }
  hit(a, b) { return this.cb("onPlayerDamagingOtherPlayer", a, b, 5, "Air", "torso", this.players[a].dbId) }

  free(p) {
    for (const dx of [-0.299, 0.299]) for (const dz of [-0.299, 0.299]) for (const dy of [0.001, 0.95, 1.799]) if (this.isSolid(p[0] + dx, p[1] + dy, p[2] + dz)) return false
    return true
  }
  physics(p) {
    const o = p.opts
    const mul = (o.speedMultiplier === undefined ? 1 : o.speedMultiplier) * (p.effects.Speed ? 1.2 : 1) * (p.effects.Slowness ? 0.85 : 1)
    const n = Math.hypot(...p.move) || 1
    const want = p.move.map((v) => (v / n) * 7 * mul)
    const wasGround = p.ground
    if (p.jump && mul > 0.01) {
      if (p.ground) { p.vel[1] = o.jumpAmount || 8; p.ground = false; p.airJumps = 0; this.cb("onPlayerJump", p.id) } else if (p.airJumps < (o.airJumpCount || 0) && !p.jumpHeld) {
        p.airJumps++; p.vel[1] = o.jumpAmount || 8; if (!this.noAirJumpEvent) this.cb("onPlayerJump", p.id)
      }
    }
    p.jumpHeld = p.jump
    for (let i = 0; i < 5; i++) {
      const dt = DT / 5
      if (p.ground) { p.vel[0] += (want[0] - p.vel[0]) * 0.35; p.vel[2] += (want[1] - p.vel[2]) * 0.35 } else {
        const k = Math.exp(-2.5 * (o.airFrictionScale === undefined ? 1 : o.airFrictionScale) * dt)
        p.vel[0] *= k; p.vel[2] *= k
        const sp = Math.hypot(want[0], want[1])
        if (sp > 0.1) {
          const cur = (p.vel[0] * want[0] + p.vel[2] * want[1]) / sp
          const add = Math.min(30 * dt, Math.max(0, sp - cur))
          p.vel[0] += (want[0] / sp) * add; p.vel[2] += (want[1] / sp) * add
        }
      }
      p.vel[1] -= 20 * dt
      p.ground = false
      for (const a of [0, 2, 1]) {
        const q = p.pos.slice()
        q[a] += p.vel[a] * dt
        if (this.free(q)) p.pos = q
        else {
          if (a === 1 && p.vel[1] < 0) { p.ground = true; p.airJumps = 0; p.pos[1] = Math.round(p.pos[1] * 1000) / 1000; const f = Math.floor(q[1] + 0.001) + 1; const l = [p.pos[0], f, p.pos[2]]; if (this.free(l) && f - p.pos[1] < 0.2) p.pos = l }
          p.vel[a] = 0
        }
      }
    }
    if (!p.ground) p.fallFrom = Math.max(wasGround ? p.pos[1] : p.fallFrom, p.pos[1])
    else if (!wasGround) {
      const h = p.fallFrom - p.pos[1]
      if (o.fallDamage && !p.safeFall && h > 4) { p.hp -= (h - 3) * 10; if (p.hp <= 0) need(this.cb("onAttemptKillPlayer", p.id) === "preventDeath", "preventDeath") }
      p.safeFall = false
      const b = this.block(Math.floor(p.pos[0]), Math.floor(p.pos[1]) - 1, Math.floor(p.pos[2]))
      this.cb("onBlockStandStart", p.id, Math.floor(p.pos[0]), Math.floor(p.pos[1]) - 1, Math.floor(p.pos[2]), b)
      p.fallFrom = p.pos[1]
    }
  }
  step(n = 1) {
    for (let i = 0; i < n; i++) {
      this.t += 50
      if (this.bot) this.bot()
      for (const p of Object.values(this.players)) if (p.pos[1] > 60) this.physics(p)
      this.setPerTick = 0
      this.cb("tick", 50)
      this.maxSetPerTick = Math.max(this.maxSetPerTick, this.setPerTick)
    }
  }
  secs(n) { this.step(Math.round(n * 20)) }
  until(fn, maxSec, what) {
    for (let i = 0; i < maxSec * 20; i++) { if (fn()) return; this.step() }
    throw new Error("時間切れ: " + what)
  }
  flew(id, re) { return this.fly.some((f) => (id === null || f[0] === id) && re.test(f[1])) }
  said(re) { return this.chat.some((c) => re.test(c[1])) }
}
module.exports = { Sim, NAMES, SETS, SRC }
