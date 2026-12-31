// ============================================================================
// PARKOUR TAG ARENA (パルクール鬼ごっこ)  -  Bloxd.io World Code
//   このファイル全体を World Code に貼り付け、ゲーム内で !buildmap を実行すると遊べる。
//   座標や時間を変えるときは、すぐ下の CFG だけを編集する。
// ============================================================================

// ----------------------------------------------------------------------------
// 1. 設定
// ----------------------------------------------------------------------------
const CFG = {
  // --- 管理者 ---
  admins: [],            // 管理者のプレイヤー名 または dbId。例: ["PlayerName"]
  ownerIsAdmin: true,    // ワールドの所有者を自動で管理者にする

  // --- 主要座標 (変更したら !buildmap をもう一度実行する) ---
  // arena を変えると全体が動く。ほかは arena からのずれ。どれも内側の最小の角で、y は「床の上に立つ高さ」
  arena: { x: 0, y: 120, z: 0 },      // ネオンタワー
  lobby: { dx: 62, dy: 10, dz: 9 },   // ロビー
  box: { dx: 94, dy: 5, dz: 8 },      // クロスボックス (小)
  shaft: { dx: 62, dy: 0, dz: 33 },   // ツインシャフト (最小・縦長)
  practice: { dx: 94, dy: 5, dz: 46 }, // 練習部屋
  // ステージの縦横の倍率 (1 〜 1.5)。1.5 より大きくすると隣の建物と重なるので、上の位置も離すこと
  wide: 1.5,
  // 天井の高さ (床から)。変更したら !buildmap をもう一度実行する。足場より低くはならない
  ceiling: { tower: 30, box: 22, shaft: 34, practice: 26, lobby: 12 },

  // --- 進行 ---
  lang: "ja",            // まだ言語を選んでいない人の言語 ("ja" か "en")
  minPlayers: 2,
  lobbySec: 20,
  introSec: 4,           // ルール名 → 3 → 2 → 1 → START!
  resultSec: 6,
  roomMax: 16,           // 1 部屋の人数の目安。待っている人がこれより多ければ、空いているステージに分ける
  oniPer: { infection: 4, freeze_tag: 3 },   // 何人につき鬼が 1 人か (上限なし)
  bombPer: 4,            // 何人につき爆弾が 1 個か。爆発のたびに、残った人数で決め直す
  modeSec: { infection: 120, hot_potato: 0, freeze_tag: 120, crown_tag: 120 },
  bombSec: 30,
  passLockMs: 1000,      // 爆弾・王冠のやり返し防止

  // --- タッチ判定 ---
  touchDist: 1.25,       // 近距離判定 (水平)
  touchHeight: 1.9,      // 近距離判定 (高さの差)
  oniTouch: 0.25,        // 鬼と爆弾持ちは、判定をこの分だけ広げる

  // --- コイン ---
  coin: { survive: 5, surviveSec: 10, touch: 10, win: 40, join: 10, crown: 3, crownSec: 5 },
  samePairMs: 8000,      // 同じ相手からの報酬は 8 秒に 1 回 (2 人での稼ぎ防止)

  // --- 移動 ---
  oniSpeedLevel: 1,      // 鬼・爆弾持ちに常時付ける Speed 効果の強さ
  runSpeed: 1.5,         // 全員の足の速さ (1 が Bloxd の標準)
  jumpPower: 9,          // 全員のジャンプの強さ (8 が標準)
  airDrag: 0.6,          // 空中での減速 (1 が標準。小さいほど勢いが残る)
  surge: 1.2,            // 空中ジャンプ技を決めた後に、少しの間かかる加速
  surgeMs: 1300,
  comboMs: 3000,         // 技をこの時間内につなぐとコンボが続く
  comboSpeed: 0.03,      // 1 コンボごとに足が速くなる割合 (8 コンボで頭打ち)
  slideSpeed: 17,        // スライディングの速さ
  airControl: 1.6,      // 空中での曲がりやすさ (1 が Bloxd の標準)
  speedFov: 1.6,         // 速く動いたときに視野が広がる強さ (1 が標準)
  bufferMs: 350,         // クールタイムがあと少しのときの先行入力を受け付ける時間
  hookAssist: 0.12,      // フックが外れたとき、近くの壁を探す広さ
  gravity: 20,           // 打ち上げ計算用の重力 (Bloxd の標準値)

  // --- 建築 ---
  buildPerTick: 600,     // 1 tick に置くブロックの上限
  scanPerTick: 3000,     // 1 tick に調べるマスの上限
  chunkWaitMs: 12000,    // 読み込まれないチャンクを待つ時間。過ぎたら飛ばす
}

// ロビーの内部はこの大きさに合わせて設計してある (変更不可)
const LOBBY = 22
const LOBBY_H = Math.max(8, CFG.ceiling.lobby)
const MAP_VERSION = 7

const COL = {
  white: "#ffffff", gray: "#aab4c2", gold: "#ffd34d", red: "#ff4d4d", orange: "#ff9a3d",
  blue: "#4dc3ff", ice: "#a8ecff", green: "#6dff8f", purple: "#c98bff", dark: "#7d8896",
}

// ----------------------------------------------------------------------------
// 2. モードと役割
// ----------------------------------------------------------------------------
const MODES = {
  infection: {
    name: "増え鬼", color: COL.red, icon: "Red Concrete",
    text: "タッチされたら鬼になる。120秒逃げ切れば逃走者の勝ち。",
    start(list) { startOni(list) },
    touch(a, b) {
      if (a.role !== "oni" || b.role !== "runner") return
      credit(a, b, "タッチ成功!", COL.red)
      setRole(b, "oni")
      b.noTouchUntil = now() + 700
      big(b, "鬼になった!", COL.red, 48)
      shake(b, 0.5, 300)
      hitFx(b.pos, "redFirecrackerLarge", "horrorAccent1", 0.8, 1.2)
      tellOthers([a, b], b.name + " が鬼になった", COL.red)
      if (!withRole("runner").length) this.oniWin()
    },
    timeUp() { endMatch(withRole("runner"), "逃走者の勝利!", COL.blue) },
    oniWin() { endMatch(withRole("oni").filter((s) => s.firstOni || s.mTags > 0), "鬼の勝利!", COL.red) },
    left() {
      if (!withRole("runner").length) return this.oniWin()
      if (!withRole("oni").length) newOni(withRole("runner"))
    },
  },

  hot_potato: {
    name: "爆弾鬼ごっこ", color: COL.orange, icon: "Moonstone Explosive",
    text: "爆弾を押し付け合う。" + CFG.bombSec + "秒で爆発して脱落。最後の1人が勝ち。人数が多いほど爆弾が増える。",
    start(list) {
      for (const s of list) setRole(s, "alive")
      if (!M.solo) for (const s of shuffle(list).slice(0, bombCount(list.length))) giveBomb(s)
    },
    begin() { M.roundEndsAt = now() + CFG.bombSec * 1000 },
    touch(a, b) {
      if (a.role !== "bomb" || b.role !== "alive" || now() < a.lockUntil || now() < b.lockUntil) return
      if (M.roundEndsAt - now() < 700) return   // 爆発と同時に渡って、持っていた人が助かるのを防ぐ
      a.lockUntil = b.lockUntil = now() + CFG.passLockMs
      credit(a, b, "爆弾を渡した!", COL.orange)
      setRole(a, "alive")
      boost(a, 1.25, 1000)
      giveBomb(b)
      big(b, "爆弾を渡された!", COL.orange, 48)
      shake(b, 0.5, 300)
      hitFx(b.pos, "orangeFirecrackerSmall", "zapAccent1", 0.8, 1)
      tellOthers([a, b], b.name + " が爆弾持ち!", COL.orange)
    },
    everyTick() {
      if (now() >= M.roundEndsAt) explode()
      else if (!withRole("bomb").length) nextBombs(players())   // 持ち主がいないまま時間だけ進まないように
    },
    left(gone) {
      const rest = withRole("alive").concat(withRole("bomb"))
      if (rest.length <= 1) return endMatch(rest, (rest[0] ? rest[0].name : "") + " の勝利!", COL.orange)
      if (gone.role === "bomb" && !withRole("bomb").length) nextBombs(rest)
      // 全員が爆弾持ちになったら減らす (全員が同時に脱落しないように)
      if (!withRole("alive").length) for (const s of withRole("bomb").slice(bombCount(rest.length))) setRole(s, "alive")
    },
  },

  freeze_tag: {
    name: "氷鬼", color: COL.ice, icon: "Ice",
    text: "タッチされたら氷漬け。味方のタッチで復活。全員凍れば鬼の勝ち。",
    start(list) { startOni(list) },
    touch(a, b, via) {
      if (a.role === "oni" && b.role === "runner") {
        credit(a, b, "氷漬けにした!", COL.ice)
        freeze(b)
        big(b, "氷漬け!", COL.ice, 48)
        hitFx(b.pos, "lightBlueFirecrackerLarge", "glass", 0.9, 0.9)
        tellOthers([a, b], b.name + " が氷漬け", COL.ice)
        if (!withRole("runner").length) this.oniWin()
      } else if (a.role === "runner" && b.role === "frozen") {
        if (via === "near" && now() < b.frozenAt + 600) return   // 凍った瞬間に隣の味方が即救出するのを防ぐ
        unfreeze(b)
        b.safeUntil = now() + 1000
        pay(a, CFG.coin.touch, b, "rescue")
        if (!M.solo) a.st.rescues++
        refund(a)
        big(a, "救出成功!", COL.green, 40)
        big(b, "復活!", COL.green, 48)
        hitFx(b.pos, "limeFirecrackerLarge", "levelup", 0.8, 1.2)
        tellOthers([a, b], a.name + " が " + b.name + " を救出", COL.green)
      }
    },
    timeUp() { endMatch(withRole("runner").concat(withRole("frozen")), "逃走者の勝利!", COL.blue) },
    oniWin() { endMatch(withRole("oni"), "鬼の勝利!", COL.red) },
    left() {
      if (!withRole("oni").length) {
        const free = withRole("runner")
        newOni(free.length ? free : withRole("frozen"))
      }
      if (!withRole("runner").length) this.oniWin()
    },
  },

  crown_tag: {
    name: "王冠争奪戦", color: COL.gold, icon: "Block of Gold",
    text: "王冠を持つと1秒で1ポイント。タッチで奪い取れ。最多得点が勝ち。",
    start(list) {
      for (const s of list) setRole(s, "chaser")
      setRole(pick(list), "crown")
    },
    touch(a, b) {
      if (a.role !== "chaser" || b.role !== "crown" || now() < M.passLockUntil) return
      M.passLockUntil = now() + CFG.passLockMs
      credit(a, b, "王冠を奪った!", COL.gold)
      setRole(b, "chaser")
      setRole(a, "crown")
      a.crownSec = 0
      boost(a, 1.3, 1500)
      big(b, "王冠を奪われた!", COL.red, 48)
      hitFx(a.pos, "yellowFirecrackerLarge", "trumpetFlare", 0.7, 1.2)
      tellOthers([a, b], a.name + " が王冠を奪った", COL.gold)
    },
    everySec() {
      for (const s of withRole("crown")) {
        s.points++
        s.crownSec++
        s.hudDirty = true
        if (!M.solo && s.crownSec % CFG.coin.crownSec === 0) { s.st.earned += CFG.coin.crown; addCoins(s, CFG.coin.crown) }
        sound(s, "exp_collect", 0.35, 1.2)
      }
    },
    timeUp() {
      const all = players()
      const top = Math.max(...all.map((s) => s.points))
      const win = all.filter((s) => s.points === top)
      endMatch(win, win.map((s) => s.name).join(", ").slice(0, 60) + " の勝利!  " + top + "pt", COL.gold)
    },
    left() {
      if (withRole("crown").length) return
      const s = pick(players())
      setRole(s, "crown")
      big(s, "王冠はあなたのもの!", COL.gold, 40)
    },
  },
}
const MODE_KEYS = Object.keys(MODES)

// hat = 頭の上の目印 [ブロック, 大きさ]
const ROLES = {
  lobby: { label: "待機中", color: COL.gray, tag: "" },
  practice: { label: "練習中", color: COL.green, tag: "[練習] " },
  afk: { label: "不参加", color: COL.dark, tag: "[不参加] " },
  oni: { label: "鬼", color: COL.red, tag: "[鬼] ", tint: "#ff3b3b", hat: ["Red Neon", 0.35], goal: "逃走者にタッチしろ!" },
  runner: { label: "逃走者", color: COL.blue, tag: "", goal: "鬼から逃げろ!" },
  frozen: { label: "氷漬け", color: COL.ice, tag: "[氷漬け] ", tint: "#7fdfff", goal: "" },
  bomb: { label: "爆弾持ち (鬼)", color: COL.orange, tag: "[爆弾] ", tint: "#ff8a1f", hat: ["Moonstone Explosive", 0.6], goal: "タッチして爆弾を渡せ!" },
  alive: { label: "逃走者", color: COL.blue, tag: "", goal: "爆弾持ちから逃げろ!" },
  crown: { label: "王冠", color: COL.gold, tag: "[王冠] ", tint: "#ffd34d", hat: ["Block of Gold", 0.45], goal: "王冠を守り抜け!" },
  chaser: { label: "挑戦者", color: COL.white, tag: "", goal: "王冠を奪い取れ!" },
  spec: { label: "観戦", color: COL.dark, tag: "" },
}
const FAST_ROLES = { oni: true, bomb: true }
const SURVIVE_ROLES = { runner: true, alive: true }

// ----------------------------------------------------------------------------
// 3. Kit (cd はクールタイムのミリ秒。use は成功なら true、失敗なら短い理由を返す)
// ----------------------------------------------------------------------------
//   main = 通常能力。cd があれば「アイテム型」(ホットバー 1 番を右クリックで使う)。
//          cd が 0 なら「常時型」(空中でもう一度ジャンプすると出る)。air は着地するまでに使える回数
//   sub  = 右クリックで使うスキル
const KITS = {
  // --- アイテム型 ---
  spider: {
    name: "スパイダー", price: 0, color: COL.red, icon: "Copper Wire", passive: "落下ダメージ無効", noFall: true,
    main: { name: "スパイダー・フック", item: "Copper Wire", cd: 1800, text: "見ている壁へ一気に飛ぶ (22ブロック)。飛行中にもう一度使うと切り離し", use: useHook },
    sub: { name: "ウェブ・トラップ", item: "Cotton", cd: 14000, text: "周囲6ブロックの敵を2.5秒 強スロー", use: useWeb },
  },
  teleporter: {
    name: "テレポーター", price: 250, color: COL.purple, icon: "Moonstone", passive: "なし",
    main: { name: "ショート・ブリンク", item: "Moonstone", cd: 2000, text: "見ている向きへ7ブロック瞬間移動", use: useBlink },
    sub: { name: "スワップ", item: "Teleport Heart", cd: 15000, text: "見ている相手と位置を交換 (18ブロック)", use: useSwap },
  },
  chrono: {
    name: "クロノ", price: 300, color: COL.gold, icon: "Gold Clock", passive: "なし", double: true,   // double = 二段ジャンプができる (説明文には出さない)
    main: { name: "タイムリワインド", item: "Wood Clock", cd: 5000, text: "3秒前の自分の位置へ戻る", use: useRewind },
    sub: { name: "タイムストップ領域", item: "Gold Clock", cd: 15000, text: "周囲7ブロックの敵を2秒 スロー", use: useTimeStop },
  },
  engineer: {
    name: "エンジニア", price: 200, color: COL.blue, icon: "Machine Parts", passive: "なし",
    main: { name: "バウンスパッド", item: "Machine Parts", cd: 2500, text: "足元に5秒残るジャンプ台を出して跳ねる", use: usePad },
    sub: { name: "スピードゲート", item: "Motor", cd: 12000, text: "踏むと3秒加速する床を6秒設置", use: useGate },
  },
  frost: {
    name: "フロスト", price: 250, color: COL.ice, icon: "Ice", passive: "なし",
    main: { name: "アイスブリッジ", item: "Ice", cd: 4500, text: "前へ長い氷の道を4秒かけて大きく加速。地上なら坂、空中なら橋になる", use: useBridge },
    sub: { name: "氷結波", item: "Snow", cd: 14000, text: "前方14ブロックの敵を3.5秒 強スロー", use: useFrostWave },
  },
  guardian: {
    name: "ガーディアン", price: 250, color: COL.blue, icon: "Iron Bar", passive: "なし",
    main: { name: "ガードウォール", item: "Iron Bar", cd: 6000, text: "目の前に横5 高さ4の壁を4.5秒出して道をふさぐ", use: useWall },
    sub: { name: "バリア", item: "Moonstone Fragment", cd: 18000, text: "3.5秒間 タッチを受けず、足も速くなる", use: useBarrier },
  },
  magnet: {
    name: "マグネット", price: 300, color: COL.red, icon: "Rubellite", passive: "なし",
    main: { name: "マグネット・ダッシュ", item: "Rubellite", cd: 4000, text: "見ている相手や仲間へ一気に飛び、2.5秒加速 (26ブロック)", use: useMagnetDash },
    sub: { name: "磁場", item: "Rubellite Fragment", cd: 13000, text: "周囲13ブロックの敵を、追う側なら引き寄せ、逃げる側なら押し返す。さらに1.5秒スロー", use: useField },
  },
  glider: {
    name: "グライダー", price: 250, color: COL.white, icon: "Diamond Fragment", passive: "落下ダメージ無効", noFall: true,
    main: { name: "グライド", item: "Diamond Fragment", cd: 5000, text: "地上でも空中でも飛び立ち、4秒間、見ている向きへ速く滑空する", use: useGlide },
    sub: { name: "上昇気流", item: "Leather", cd: 11000, text: "自分と周囲8ブロックの仲間をとても高く打ち上げ、4秒加速", use: useUpdraft },
  },
  phantom: {
    name: "ファントム", price: 300, color: COL.purple, icon: "Amethite", passive: "なし",
    main: { name: "すり抜けダッシュ", item: "Amethite", cd: 3000, text: "前へ鋭く突進。目の前に壁があれば厚さ7ブロックまで通り抜ける", use: usePhase },
    sub: { name: "分身", item: "Amethite Fragment", cd: 14000, text: "分身を8体残し、自分は3秒 透明になって加速", use: useDecoys },
  },
  thunder: {
    name: "サンダー", price: 300, color: COL.gold, icon: "Gold Bar", passive: "落下ダメージ無効", noFall: true,
    main: { name: "急降下", item: "Gold Bar", cd: 4500, text: "真下へ急降下 (地上なら跳び上がってから)。着地すると4秒大きく加速し、周囲6ブロックの敵を2秒 スロー", use: useDive },
    sub: { name: "落雷", item: "Gold Fragment", cd: 13000, text: "見ている敵とその周囲5ブロックの敵を2.5秒 強スロー (26ブロック)", use: useBolt },
  },
  trapper: {
    name: "罠師", price: 300, color: COL.ice, icon: "Iron Spikes", passive: "移動が速い", speed: 1.12,
    main: { name: "氷の罠", item: "Iron Spikes", cd: 4000, text: "足元に敵には見えない罠を置く (同時に3個、4個目で古い物が消える)。近づいた敵は3秒 光って氷漬けになる", use: useTrap },
    sub: { name: "一斉起爆", item: "Molten Cog", cd: 14000, text: "置いた罠の周囲5ブロックにいる敵を氷漬けにする", use: useTrapBlast },
  },
  portal: {
    name: "ポータル", price: 300, color: COL.blue, icon: "Blue Portal", passive: "なし",
    main: { name: "ポータル設置", item: "Blue Portal", cd: 2500, text: "足元に入口を置き、別の場所にもう1つ置くとつながる (25秒)。入ると自分と味方だけが反対側へ飛び、2.5秒加速", use: usePortal },
    sub: { name: "緊急ワープ", item: "Orange Portal", cd: 12000, text: "どこにいても、いちばん遠い自分のポータルへ飛ぶ。周囲5ブロックの味方も連れていく", use: useRecall },
  },
  flame: {
    name: "フレイム", price: 300, color: COL.orange, icon: "Magma", passive: "なし",
    main: { name: "ファイアラン", item: "Magma", cd: 5500, text: "前へ飛び出して3.5秒 大きく加速し、走った跡に炎を残す。触れた敵は跳ね上がり、2秒スロー", use: useFlame },
    sub: { name: "炎の輪", item: "Red Torch", cd: 14000, text: "自分のまわりを半径4.5ブロックの炎で5秒囲む。通ろうとした敵は跳ね上がり、2秒スロー", use: useFireRing },
  },
  trickster: {
    name: "トリックスター", price: 350, color: COL.green, icon: "Jack o'Lantern", passive: "落下ダメージ無効", noFall: true,
    main: { name: "びっくり技", item: "Jack o'Lantern", cd: 2500, trick: true, text: "使うたびに移動技が入れ替わる (6種類)。次に出る技はアイテムの名前に出る", use: useTrick("main") },
    sub: { name: "びっくりスキル", item: "Carved Pumpkin", cd: 11000, trick: true, text: "使うたびにスキルが入れ替わる (5種類)。加速、透明、バリア、上昇気流、分身", use: useTrick("sub") },
  },
  // --- 常時型 ---
  runner: {
    name: "ランナー", price: 0, color: COL.green, icon: "Raw Voltite", passive: "移動が少し速い", speed: 1.06,
    main: { name: "エアダッシュ", item: "Raw Voltite", cd: 0, air: 1, text: "見ている向きへ高速突進", use: useDash },
    sub: { name: "オーバードライブ", item: "Voltite Cell", cd: 15000, text: "4秒間 大幅に加速", use: useOverdrive },
  },
  jumper: {
    name: "ジャンパー", price: 150, color: COL.green, icon: "Serpentite", passive: "落下ダメージ無効", noFall: true,
    main: { name: "ホップブースト", item: "Serpentite", cd: 0, air: 2, text: "前へ大きく跳ねる3段ジャンプ", use: useHop },
    sub: { name: "スーパージャンプ", item: "Serpentite Fragment", cd: 10000, text: "特大ジャンプ", use: useSuperJump },
  },
  ninja: {
    name: "ニンジャ", price: 200, color: COL.purple, icon: "Iron Fragment", passive: "移動が少し速い", speed: 1.05,
    main: { name: "壁キック / シャドウステップ", item: "Iron Fragment", cd: 0, air: 1, text: "壁際は壁キック (何度でも)、壁が無ければ高速ステップ", use: useStep },
    sub: { name: "煙玉", item: "Coal", cd: 14000, text: "3秒間 透明 + 加速", use: useSmoke },
  },
  blaster: {
    name: "ブラスター", price: 250, color: COL.orange, icon: "Magmasteel", passive: "なし",
    main: { name: "ロケット・ジャンプ", item: "Magmasteel Fragment", cd: 0, air: 1, text: "爆風で前の上空へ飛ぶ", use: useRocket },
    sub: { name: "衝撃波", item: "Magmasteel", cd: 12000, text: "周囲6ブロックの相手を吹き飛ばす", use: useShockwave },
  },
  bouncer: {
    name: "バウンサー", price: 250, color: COL.green, icon: "Sponge", passive: "落下ダメージ無効", noFall: true,
    main: { name: "スーパーバウンド", item: "Sponge", cd: 0, air: 1, text: "下へ急降下し、着地の反動で見ている向きへ高く跳ねる。跳ねている間にまた使える", use: useBall },
    sub: { name: "ボールモード", item: "Pink Concrete", cd: 13000, text: "5秒間 着地するたびに自動で跳ね、着地した周囲4ブロックの敵を1.5秒 スロー", use: useBallMode },
  },
}
const byItem = (k) => k.main.cd > 0
const kitType = (k) => (byItem(k) ? "アイテム型" : "常時型")
const kitText = (k) => (byItem(k) ? "1番のアイテム: " + k.main.name + " (" + k.main.cd / 1000 + "秒)" : "空中でジャンプ: " + k.main.name + " (着地するたび" + k.main.air + "回)") +
  "\n" + k.main.text + "\n" + (byItem(k) ? "2" : "1") + "番のアイテム: " + k.sub.name + " (" + k.sub.cd / 1000 + "秒)\n" + k.sub.text + "\n特性: " + k.passive
const KIT_KEYS = Object.keys(KITS)
const FREE_KITS = KIT_KEYS.filter((k) => KITS[k].price === 0)

// ステージ。plan は 11 章の設計図、座標はステージ内側の角から
//   players = 投票が無いときに選ばれる人数、lead = 鬼や王冠の開始地点、watch = 観戦の開始地点
// 座標は倍率 1 のときのもの (base が 1 辺)。下で CFG.wide 倍に広げる
const STAGES = {
  tower: {
    name: "ネオンタワー", color: COL.blue, icon: "Cyan Concrete", text: "いちばん広いステージ。3階建ての塔と太い柱。5人以上向き。",
    at: {}, base: 40, height: Math.max(22, CFG.ceiling.tower), plan: towerPlan, players: [5, 99], watch: [19.5, 17, 19.5],
    lead: [[19.5, 15, 18.5], [20.5, 15, 21.5], [18.5, 15, 21.5], [21.5, 15, 18.5]],
    spawns: [
      [2.5, 6, 2.5], [37.5, 6, 37.5], [36.5, 0, 3.5], [3.5, 0, 36.5], [20, 6, 1.5], [20, 6, 38.5], [1.5, 11, 20], [38.5, 11, 20],
      [3.5, 0, 14.5], [36.5, 0, 25.5], [25.5, 0, 4.5], [14.5, 0, 35.5], [3.5, 0, 25.5], [36.5, 0, 14.5], [15.5, 0, 6.5], [24.5, 0, 33.5],
    ],
  },
  box: {
    name: "クロスボックス", color: COL.orange, icon: "Orange Concrete", text: "中くらいの箱。橋と台を行き来する接近戦。2〜6人向き。",
    at: CFG.box, base: 24, height: Math.max(14, CFG.ceiling.box), plan: boxPlan, players: [2, 7], watch: [12, 10, 12],
    lead: [[10.5, 10, 10.5], [13.5, 10, 13.5], [10.5, 10, 13.5], [13.5, 10, 10.5]],
    spawns: [
      [1.5, 0, 1.5], [22.5, 0, 22.5], [22.5, 0, 1.5], [1.5, 0, 22.5], [3.5, 9, 1.5], [20.5, 9, 22.5], [20.5, 9, 1.5], [3.5, 9, 22.5],
      [1.5, 7, 11.5], [22.5, 7, 12.5], [6.5, 0, 20.5], [17.5, 0, 3.5], [1.5, 0, 17.5], [22.5, 0, 6.5], [8.5, 0, 1.5], [15.5, 0, 22.5],
    ],
  },
  shaft: {
    name: "ツインシャフト", color: COL.purple, icon: "Purple Concrete", text: "いちばん小さくて高い縦穴。2本のらせん階段を上下に駆ける。2〜4人向き。",
    at: CFG.shaft, base: 20, height: Math.max(26, CFG.ceiling.shaft), plan: shaftPlan, players: [2, 4], watch: [10, 23, 10],
    lead: [[8.5, 23, 8.5], [11.5, 23, 11.5], [8.5, 23, 11.5], [11.5, 23, 8.5]],
    spawns: [
      [1.5, 4, 1.5], [18.5, 4, 18.5], [18.5, 9, 1.5], [1.5, 9, 18.5], [12.5, 7, 9.5], [7.5, 7, 10.5], [9.5, 12, 6.5], [10.5, 12, 13.5],
      [3.5, 0, 9.5], [16.5, 0, 10.5], [9.5, 0, 3.5], [10.5, 0, 16.5], [16.5, 0, 3.5], [3.5, 0, 16.5], [1.5, 14, 1.5], [18.5, 14, 18.5],
    ],
  },
}
const STAGE_KEYS = Object.keys(STAGES)
for (const k of STAGE_KEYS) {
  const g = STAGES[k]
  const grow = (p) => [p[0] * CFG.wide, p[1], p[2] * CFG.wide]
  g.size = Math.round(g.base * CFG.wide)
  g.watch = grow(g.watch)
  g.lead = g.lead.map(grow)
  g.spawns = g.spawns.map(grow)
}

// ----------------------------------------------------------------------------
// 4. 状態と小道具
// ----------------------------------------------------------------------------
const P = {}            // プレイヤーID -> 状態
let rooms = []          // 進行中の試合 (部屋)。1 つのステージに 1 試合まで
let M = null            // いま処理している部屋の試合。inRoom の中だけで値が入る
let tickN = 0
let nextSecAt = 0
let lobbyEndsAt = 0     // 0 = カウントダウンしていない
let votes = { mode: {}, stage: {} }   // それぞれ プレイヤーID -> キー
let stage = STAGES.tower       // いま処理している部屋のステージ
let dummies = []        // 練習部屋の人形
let sessionSeq = 0
let tasks = []          // 予約した処理
let temps = []          // 一時設置したブロック
let traps = []          // 罠師の罠 (ブロックは置かないので、敵の画面には何も出ない)
let trapSeq = 0
let portals = []       // ポータル
let fires = []         // フレイムの炎 (ブロックは置かず、光だけで見せる)
let build = null        // 建築の進行状況
let mapReady = null     // null = 未確認
let mapPartial = false  // 建築で飛ばしたマスがある
let npcIds = {}         // 案内役のキー -> エンティティID
const errs = []
let errCount = 0

// 現在時刻 (ミリ秒)。1 tick に 1 回だけ取得して使い回す
let clock = 0
function now() { return clock || api.now() }

function noteErr(where, e) {
  errCount++
  errs.push(where + ": " + String((e && e.message) || e).slice(0, 160))
  if (errs.length > 12) errs.shift()
}
// API を安全に呼ぶ。演出が 1 つ失敗しても試合の進行は止めない
function call(name, ...args) {
  if (name === "deleteMeshEntity") delete shared[args[0]]
  const s = TEXT_CALLS[name] && P[args[0]]
  if (s && s.lang !== "ja") args = trAll(s.lang, args)   // 文字はすべてここで、受け取る人の言語にする
  try { return api[name](...args) } catch (e) { noteErr(name, e); return undefined }
}
function guard(where, fn, fallback) {
  try { return fn() } catch (e) { noteErr(where, e); return fallback }
}
// 部屋 m の中の処理として fn を実行する (m が無い・もう終わっているなら、部屋の外として)
function inRoom(m, fn) {
  const before = M
  const enter = (k) => { M = k && rooms.indexOf(k) >= 0 ? k : null; if (M) stage = M.stage }
  enter(m)
  try { return fn() } finally { enter(before) }
}
const roomOf = (s) => (s && s.room) || null
// プレイヤー id の操作を、その人がいる部屋の中で処理する
const guardFor = (where, id, fn, fallback) => guard(where, () => inRoom(roomOf(P[id]), fn), fallback)
// ms 後に、今と同じ部屋で実行する。inMatch なら、その試合が終わった時点で取り消す
function later(ms, fn, inMatch) {
  tasks.push({ at: now() + ms, fn, room: M, only: !!inMatch })
}
// later のプレイヤー版。退出したり、試合・練習・ロビーの間を移動したりしたら取り消す
function laterFor(s, ms, fn) {
  const id = s.session
  later(ms, () => { if (P[s.id] === s && s.session === id) fn() })
}
function runTasks() {
  if (!tasks.length) return
  const t = now()
  const due = tasks.filter((k) => k.at <= t)
  if (!due.length) return
  tasks = tasks.filter((k) => k.at > t)
  for (const k of due) {
    if (k.only && rooms.indexOf(k.room) < 0) continue
    guard("task", () => inRoom(k.room, k.fn))
  }
}

const fl = Math.floor
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const pick = (list) => list[fl(Math.random() * list.length)]
function shuffle(list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = fl(Math.random() * (i + 1))
    const t = a[i]; a[i] = a[j]; a[j] = t
  }
  return a
}
const dist3 = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return fl(s / 60) + ":" + String(s % 60).padStart(2, "0")
}
const all = () => Object.keys(P).map((id) => P[id])
// 試合の参加者 (脱落して観戦中の人は含まない)
const players = (m = M) => (m ? m.ids.map((id) => P[id]).filter((s) => s && s.role !== "spec") : [])
const joined = () => (M ? M.ids.map((id) => P[id]).filter(Boolean) : [])
const withRole = (role) => joined().filter((s) => s.role === role)
const inPlay = (s) => !!(s && s.inMatch && s.room && s.room.phase === "play" && s.role !== "spec")
// 能力を使える状態か (試合中か、練習部屋の中)
const playing = (s) => !!s && (s.practice || inPlay(s))
const trainees = () => all().filter((s) => s.practice)
// 能力が届く相手。練習部屋では人形だけ
const targets = (s) => (s.practice ? dummies : players(s.room))

// --- 文字 ---
// --- 言語 ---
// コードの中の文字は日本語で書き、送る直前に LANGS の words で置き換える。
// 数字や名前と組み合わせた文も訳せるように、左から順に「いちばん長く一致する語句」を探す。
// 言語を足すときは LANGS に同じ形で足す (test/run.js が訳し忘れを見つける)
const TEXT_CALLS = { sendMessage: 1, sendFlyingMiddleMessage: 1, setClientOption: 1, setItemSlot: 1, createShopItemForPlayer: 1, configureShopCategoryForPlayer: 1, setDirectionArrow: 1, setOtherEntitySetting: 1 }
const JP = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/
const LANGS = {
  ja: { name: "日本語", text: "画面の文字を日本語にする", done: "言語を日本語にしました" },
  en: { name: "English", text: "画面の文字を英語にする", done: "言語を英語にしました", words: {
    "増え鬼": "Infection",
    "タッチされたら鬼になる。120秒逃げ切れば逃走者の勝ち。": "Get tagged and you become a tagger. Runners win if anyone survives 120s.",
    "タッチ成功!": "Tagged!",
    "鬼になった!": "You are now a tagger!",
    " が鬼になった": " became a tagger",
    "逃走者の勝利!": "Runners win!",
    "鬼の勝利!": "Taggers win!",
    "爆弾鬼ごっこ": "Hot Potato",
    "爆弾を押し付け合う。": "Pass the bomb to someone else. It blows up in ",
    "秒で爆発して脱落。最後の1人が勝ち。人数が多いほど爆弾が増える。": "s and the holder is out. Last one standing wins. More players, more bombs.",
    "爆弾を渡した!": "Bomb passed!",
    "爆弾を渡された!": "You got the bomb!",
    " が爆弾持ち!": " has the bomb!",
    " の勝利!": " wins!",
    "氷鬼": "Freeze Tag",
    "タッチされたら氷漬け。味方のタッチで復活。全員凍れば鬼の勝ち。": "Get tagged and you freeze. A teammate's touch frees you. Taggers win if everyone is frozen.",
    "氷漬けにした!": "Frozen!",
    "氷漬け!": "You are frozen!",
    " が氷漬け": " was frozen",
    "救出成功!": "Rescued!",
    "復活!": "You are free!",
    " が ": " freed ",
    " を救出": "",
    "王冠争奪戦": "Crown Tag",
    "王冠を持つと1秒で1ポイント。タッチで奪い取れ。最多得点が勝ち。": "Hold the crown to earn 1 point per second. Tag to steal it. Most points wins.",
    "王冠を奪った!": "You stole the crown!",
    "王冠を奪われた!": "You lost the crown!",
    " が王冠を奪った": " stole the crown",
    "王冠はあなたのもの!": "The crown is yours!",
    "待機中": "Waiting",
    "練習中": "Practicing",
    "[練習] ": "[Practice] ",
    "不参加": "Sitting out",
    "[不参加] ": "[Sitting out] ",
    "鬼": "Tagger",
    "[鬼] ": "[Tagger] ",
    "逃走者にタッチしろ!": "Tag the runners!",
    "逃走者": "Runner",
    "鬼から逃げろ!": "Run from the taggers!",
    "氷漬け": "Frozen",
    "[氷漬け] ": "[Frozen] ",
    "爆弾持ち (鬼)": "Bomb holder",
    "[爆弾] ": "[Bomb] ",
    "タッチして爆弾を渡せ!": "Tag someone to pass the bomb!",
    "爆弾持ちから逃げろ!": "Run from the bomb holder!",
    "王冠": "Crown",
    "[王冠] ": "[Crown] ",
    "王冠を守り抜け!": "Protect the crown!",
    "挑戦者": "Challenger",
    "王冠を奪い取れ!": "Steal the crown!",
    "観戦": "Spectator",
    "スパイダー": "Spider",
    "落下ダメージ無効": "No fall damage",
    "スパイダー・フック": "Spider Hook",
    "見ている壁へ一気に飛ぶ (22ブロック)。飛行中にもう一度使うと切り離し": "Zip to the wall you are looking at (22 blocks). Use again in flight to let go",
    "ウェブ・トラップ": "Web Trap",
    "周囲6ブロックの敵を2.5秒 強スロー": "Heavily slows enemies within 6 blocks for 2.5s",
    "テレポーター": "Teleporter",
    "なし": "None",
    "ショート・ブリンク": "Short Blink",
    "見ている向きへ7ブロック瞬間移動": "Teleport 7 blocks where you are looking",
    "スワップ": "Swap",
    "見ている相手と位置を交換 (18ブロック)": "Swap places with the player you are looking at (18 blocks)",
    "クロノ": "Chrono",
    "タイムリワインド": "Time Rewind",
    "3秒前の自分の位置へ戻る": "Return to where you were 3s ago",
    "タイムストップ領域": "Time Stop Zone",
    "周囲7ブロックの敵を2秒 スロー": "Slows enemies within 7 blocks for 2s",
    "エンジニア": "Engineer",
    "バウンスパッド": "Bounce Pad",
    "足元に5秒残るジャンプ台を出して跳ねる": "Drop a jump pad that lasts 5s and bounce off it",
    "スピードゲート": "Speed Gate",
    "踏むと3秒加速する床を6秒設置": "Place a floor for 6s that speeds you up for 3s",
    "フロスト": "Frost",
    "アイスブリッジ": "Ice Bridge",
    "前へ長い氷の道を4秒かけて大きく加速。地上なら坂、空中なら橋になる": "Lay a long ice path for 4s and speed up a lot. A ramp from the ground, a bridge in the air",
    "氷結波": "Frost Wave",
    "前方14ブロックの敵を3.5秒 強スロー": "Heavily slows enemies up to 14 blocks ahead for 3.5s",
    "ガーディアン": "Guardian",
    "ガードウォール": "Guard Wall",
    "目の前に横5 高さ4の壁を4.5秒出して道をふさぐ": "Block the way with a wall 5 wide and 4 high for 4.5s",
    "バリア": "Barrier",
    "3.5秒間 タッチを受けず、足も速くなる": "Cannot be tagged for 3.5s, and you run faster",
    "マグネット": "Magnet",
    "マグネット・ダッシュ": "Magnet Dash",
    "見ている相手や仲間へ一気に飛び、2.5秒加速 (26ブロック)": "Fly to the player you are looking at, then speed up for 2.5s (26 blocks)",
    "磁場": "Magnetic Field",
    "周囲13ブロックの敵を、追う側なら引き寄せ、逃げる側なら押し返す。さらに1.5秒スロー": "Pulls enemies within 13 blocks when chasing, pushes them away when running. Also slows them for 1.5s",
    "グライダー": "Glider",
    "グライド": "Glide",
    "地上でも空中でも飛び立ち、4秒間、見ている向きへ速く滑空する": "Take off from the ground or the air and glide fast where you look for 4s",
    "上昇気流": "Updraft",
    "自分と周囲8ブロックの仲間をとても高く打ち上げ、4秒加速": "Launches you and teammates within 8 blocks very high, and speeds you up for 4s",
    "ファントム": "Phantom",
    "すり抜けダッシュ": "Phase Dash",
    "前へ鋭く突進。目の前に壁があれば厚さ7ブロックまで通り抜ける": "Dash forward. Passes through walls up to 7 blocks thick",
    "分身": "Decoys",
    "分身を8体残し、自分は3秒 透明になって加速": "Leaves 8 decoys while you turn invisible and speed up for 3s",
    "サンダー": "Thunder",
    "急降下": "Dive",
    "真下へ急降下 (地上なら跳び上がってから)。着地すると4秒大きく加速し、周囲6ブロックの敵を2秒 スロー": "Dive straight down (jumps first if on the ground). Landing speeds you up a lot for 4s and slows enemies within 6 blocks for 2s",
    "落雷": "Lightning",
    "見ている敵とその周囲5ブロックの敵を2.5秒 強スロー (26ブロック)": "Heavily slows the enemy you are looking at and enemies within 5 blocks of them for 2.5s (26 blocks)",
    "罠師": "Trapper",
    "移動が速い": "Fast runner",
    "氷の罠": "Ice Trap",
    "足元に敵には見えない罠を置く (同時に3個、4個目で古い物が消える)。近づいた敵は3秒 光って氷漬けになる": "Place a trap enemies cannot see (up to 3; a 4th replaces the oldest). Enemies who come close glow and freeze for 3s",
    "一斉起爆": "Trigger All",
    "置いた罠の周囲5ブロックにいる敵を氷漬けにする": "Freezes enemies within 5 blocks of your traps",
    "ランナー": "Sprinter",   // 逃走者 (Runner) と区別する
    "移動が少し速い": "Slightly faster",
    "エアダッシュ": "Air Dash",
    "見ている向きへ高速突進": "Dash fast where you are looking",
    "オーバードライブ": "Overdrive",
    "4秒間 大幅に加速": "Big speed boost for 4s",
    "ジャンパー": "Jumper",
    "ホップブースト": "Hop Boost",
    "前へ大きく跳ねる3段ジャンプ": "A triple jump that leaps far forward",
    "スーパージャンプ": "Super Jump",
    "特大ジャンプ": "A huge jump",
    "ニンジャ": "Ninja",
    "壁キック / シャドウステップ": "Wall Kick / Shadow Step",
    "壁際は壁キック (何度でも)、壁が無ければ高速ステップ": "Kick off walls (unlimited). With no wall, a quick step instead",
    "煙玉": "Smoke Bomb",
    "3秒間 透明 + 加速": "Invisible and faster for 3s",
    "ブラスター": "Blaster",
    "ロケット・ジャンプ": "Rocket Jump",
    "爆風で前の上空へ飛ぶ": "Blast yourself up and forward",
    "衝撃波": "Shockwave",
    "周囲6ブロックの相手を吹き飛ばす": "Blows away players within 6 blocks",
    "アイテム型": "Item",
    "常時型": "Always on",
    "1番のアイテム: ": "Slot 1: ",
    "2番のアイテム: ": "Slot 2: ",
    "秒)": "s)",
    "空中でジャンプ: ": "Jump in the air: ",
    " (着地するたび": " (per landing: ",
    "回)": "x)",
    "特性: ": "Passive: ",
    "ネオンタワー": "Neon Tower",
    "いちばん広いステージ。3階建ての塔と太い柱。5人以上向き。": "The largest stage. A three-story tower and thick pillars. Best with 5 or more.",
    "クロスボックス": "Cross Box",
    "中くらいの箱。橋と台を行き来する接近戦。2〜6人向き。": "A mid-size box. Close-range chases over bridges and platforms. Best with 2 to 6.",
    "ツインシャフト": "Twin Shaft",
    "いちばん小さくて高い縦穴。2本のらせん階段を上下に駆ける。2〜4人向き。": "The smallest and tallest stage. Race up and down two spiral stairs. Best with 2 to 4.",
    "新人": "Rookie",
    "最初から持っている称号": "Everyone starts with this title",
    "初勝利": "First Win",
    "1回勝つ": "Win once",
    "歴戦の猛者": "Veteran",
    "10回勝つ": "Win 10 times",
    "鬼ごっこ王": "King of Tag",
    "50回勝つ": "Win 50 times",
    "常連": "Regular",
    "30試合に参加する": "Play 30 matches",
    "追跡者": "Tracker",
    "合計25回タッチする": "Tag 25 times in total",
    "鬼神": "Tag Demon",
    "合計100回タッチする": "Tag 100 times in total",
    "一網打尽": "Clean Sweep",
    "1試合で5回タッチする": "Tag 5 times in one match",
    "逃走の達人": "Escape Artist",
    "増え鬼・氷鬼で5回逃げ切る": "Survive Infection or Freeze Tag 5 times",
    "氷の救世主": "Ice Savior",
    "氷漬けの味方を10回救う": "Free frozen teammates 10 times",
    "爆弾処理班": "Bomb Squad",
    "爆弾鬼ごっこで3回勝つ": "Win Hot Potato 3 times",
    "ノータッチ": "Untouched",
    "3人以上の爆弾鬼ごっこで、一度も爆弾を持たずに勝つ": "Win Hot Potato with 3 or more players without ever holding the bomb",
    "王冠の支配者": "Crown Ruler",
    "王冠争奪戦で3回勝つ": "Win Crown Tag 3 times",
    "連勝街道": "On a Roll",
    "3連勝する": "Win 3 in a row",
    "不敗神話": "Undefeated",
    "5連勝する": "Win 5 in a row",
    "大富豪": "Tycoon",
    "試合で合計2000コイン稼ぐ": "Earn 2000 coins in matches",
    "Kitコレクター": "Kit Collector",
    "すべてのKitを手に入れる": "Own every kit",
    "称号獲得: ": "New title: ",
    " が称号【": " earned the title [",
    "】を獲得!": "]!",
    "】の条件: ": "] requires: ",
    "称号を【": "Title set to [",
    "】に変更": "]",
    "【": "[",
    "】": "]",
    "記録を読み込めませんでした。入り直すと直ることがあります。": "Could not load your data. Rejoining may fix it.",
    " コイン": " coins",
    "能力リセット!": "Ability reset!",
    "スキル短縮!": "Skill ready sooner!",
    "参加しない": "Sitting out",
    "空き部屋待ち": "Waiting for a free room",
    "勝利数ランキング": "Most Wins",
    "タッチ数ランキング": "Most Tags",
    "勝利数1位": "Most wins",
    "タッチ数1位": "Most tags",
    "回タッチ": " tags",
    "勝": " wins",
    "あなた: ": "You: ",
    "圏外": "not in the top 10",
    "位": ".",
    "ランキング": "Ranking",
    "ポータル設置": "Place Portal",
    "ポータルを置いていない": "You have no portal",
    "ポータルがつながった!": "Portals linked!",
    "ポータル": "Portal",
    "足元に入口を置き、別の場所にもう1つ置くとつながる (25秒)。入ると自分と味方だけが反対側へ飛び、2.5秒加速": "Place a portal at your feet, then a second one elsewhere to link them (25s). Only you and your allies can go through, with a 2.5s speed boost",
    "緊急ワープ!": "Emergency Warp!",
    "緊急ワープ": "Emergency Warp",
    "どこにいても、いちばん遠い自分のポータルへ飛ぶ。周囲5ブロックの味方も連れていく": "Warp from anywhere to your farthest portal. Allies within 5 blocks come along",
    "もう1つ置くとつながる": "Place one more to link",
    "出口がふさがっている": "The exit is blocked",
    "ほかの場所で使おう": "Use it somewhere else",
    "フレイム": "Flame",
    "ファイアラン": "Fire Run",
    "前へ飛び出して3.5秒 大きく加速し、走った跡に炎を残す。触れた敵は跳ね上がり、2秒スロー": "Burst forward with a big 3.5s speed boost and leave fire behind you. Enemies that touch it are knocked up and slowed for 2s",
    "炎の輪!": "Ring of Fire!",
    "炎の輪": "Ring of Fire",
    "自分のまわりを半径4.5ブロックの炎で5秒囲む。通ろうとした敵は跳ね上がり、2秒スロー": "Surround yourself with fire (radius 4.5) for 5s. Enemies that cross it are knocked up and slowed for 2s",
    "あちち!": "Ouch, hot!",
    " が炎に触れた!": " touched the fire!",
    "トリックスター": "Trickster",
    "びっくり技": "Surprise Move",
    "びっくりスキル": "Surprise Skill",
    "使うたびに移動技が入れ替わる (6種類)。次に出る技はアイテムの名前に出る": "A different movement ability every time (6 kinds). The item name shows what comes next",
    "使うたびにスキルが入れ替わる (5種類)。加速、透明、バリア、上昇気流、分身": "A different skill every time (5 kinds): speed, invisibility, barrier, updraft, decoys",
    " 次: ": " - Next: ",
    "次: ": "Next: ",
    "バウンサー": "Bouncer",
    "スーパーバウンド": "Super Bounce",
    "下へ急降下し、着地の反動で見ている向きへ高く跳ねる。跳ねている間にまた使える": "Slam down, then bounce high toward where you look. Use it again while bouncing",
    "ボールモード!": "Ball Mode!",
    "ボールモード": "Ball Mode",
    "5秒間 着地するたびに自動で跳ね、着地した周囲4ブロックの敵を1.5秒 スロー": "For 5s you bounce on every landing and slow enemies within 4 blocks for 1.5s",
    "ドスン!": "Thud!",
    "バウンド": "Bounce",
    "試合中の部屋": "Rooms in play",
    "試合中": "In play",
    " は試合中です。ほかのステージを選んでください": " is in play. Choose another stage",
    "空いているステージがありません": "No stage is free",
    "人 / 爆弾 x": " / bombs x",
    "爆弾持ちは ": "Bomb holders: ",
    "人!": "!",
    "脱落 - 観戦中  (4番: ロビー  5番: 練習部屋)": "You are out - spectating  (slot 4: lobby  slot 5: practice)",
    "試合中はロビーへ戻れません": "You cannot return to the lobby during a match",
    "モード": "Mode",
    "練習部屋": "Practice Room",
    "次の試合": "Next match",
    "練習部屋  試合開始まで ": "Practice Room  Match starts in ",
    "試合への参加 OFF": "Joining matches: OFF",
    "まもなく": "Starting soon",
    "爆発まで ": "Explodes in ",
    "秒": "s",
    "ステージ": "Stage",
    "残り時間": "Time",
    "人数": "Players",
    "逃走者 ": "Runners ",
    " / 鬼 ": " / Taggers ",
    " / 氷漬け ": " / Frozen ",
    "生存": "Alive",
    "人": " players",
    "ポイント": "Points",
    "首位": "Leader",
    "終了": "Over",
    "ロビー": "Lobby",
    "モード投票": "Mode Vote",
    "ステージ投票": "Stage Vote",
    "称号": "Title",
    "試合開始まで ": "Match starts in ",
    "役割": "Role",
    "コイン": " coins",
    "コイン  ": "Coins  ",
    "コイン ": "Coins ",
    "氷漬け - 味方のタッチで復活": "Frozen - a teammate's touch frees you",
    "マップ建築中 ": "Building map ",
    "マップ準備中": "Preparing map",
    "あと": "Need ",
    "人で開始": " more to start",
    "装備中": "Equipped",
    "装備する": "Equip",
    "コインで買う": " coins to buy",
    "使用中": "In use",
    "付ける": "Use",
    "このKitに替える": "Switch to this kit",
    "このKitで練習": "Practice with this kit",
    "票": " votes",
    "投票済み": "Voted",
    "投票する": "Vote",
    " に投票!": " - voted!",
    " がモード「": " voted for mode \"",
    " がステージ「": " voted for stage \"",
    "」に投票 (": "\" (",
    "なし (おまかせ)": "None (auto)",
    "なし (ランダム)": "None (random)",
    " はあと ": " needs ",
    " コイン必要です": " more coins",
    " を手に入れた!": " unlocked!",
    " を装備": " equipped",
    "装備の変更は次の試合から反映されます": "Your new kit will be used from the next match",
    "  あと ": "  ready in ",
    "右クリック: ": "Right-click: ",
    "空中でもう一度ジャンプ!": "Jump again in the air!",
    "[ 壁キック ]": "[ Wall Kick ]",
    "[ フック ]": "[ Hook ]",
    "フックが届かない": "Out of hook range",
    "近くに敵がいない": "No enemies nearby",
    "クモの巣!": "Webbed!",
    "人を捕らえた!": " caught!",
    "オーバードライブ!": "Overdrive!",
    "透明化!": "Invisible!",
    "ここには置けない": "Cannot place it here",
    "前に敵がいない": "No enemies ahead",
    "凍えて動きにくい!": "You are chilled!",
    "人を凍えさせた!": " chilled!",
    "バリア!": "Barrier!",
    "視線の先に相手がいない": "You are not looking at a player",
    "引き寄せられた!": "Pulled in!",
    "押し返された!": "Pushed away!",
    "人を引き寄せた!": " pulled in!",
    "人を押し返した!": " pushed away!",
    "上昇気流!": "Updraft!",
    "分身!": "Decoys!",
    "視線の先に敵がいない": "You are not looking at an enemy",
    "落雷!": "Lightning!",
    "人に落雷!": " struck by lightning!",
    " に落雷!": " struck by lightning!",
    "床の上で使おう": "Use it on the floor",
    "罠を設置 (": "Trap placed (",
    "罠": "Trap",
    "、": ", ",
    " が罠にかかった!": " hit your trap!",
    "罠にかかった! 氷漬け": "You hit a trap! Frozen",
    "罠を置いていない": "You have no traps",
    "罠の近くに敵がいない": "No enemies near your traps",
    "人を氷漬けにした!": " frozen!",
    "ここでは使えない": "Cannot use it here",
    "スワップ!": "Swap!",
    " と入れ替わった!": " swapped places with you!",
    "まだ戻れない": "Cannot rewind yet",
    "戻る場所がふさがっている": "That spot is blocked",
    "時間が遅くなった!": "Time slowed down!",
    "人の時間を止めた!": " slowed!",
    "近くに相手がいない": "No players nearby",
    "吹き飛ばされた!": "Blown away!",
    "人を吹き飛ばした!": " blown away!",
    "スピードアップ!": "Speed up!",
    "あなたが新しい鬼!": "You are the new tagger!",
    " が新しい鬼になった": " is the new tagger",
    "あなたが爆弾持ち!": "You have the bomb!",
    "爆発! 脱落...": "Boom! You are out...",
    " が爆発した!": " blew up!",
    "観戦モード: ジャンプ 2 回で飛べます。4番のアイテムでロビー、5番で練習部屋へ行けます": "Spectating: double-tap jump to fly. Item 4 returns to the lobby, item 5 goes to the practice room",
    "ステージ: ": "Stage: ",
    "あなたは ": "Role: ",
    "1人なので練習モードです (コインと勝敗なし)": "You are alone, so this is practice (no coins or wins)",
    "能力を試そう": "Try your abilities",
    "空中でもう一度ジャンプ: ": "Jump again in the air: ",
    "練習終了": "Practice over",
    "勝者: ": "Winners: ",
    " が退出": " left",
    "人数不足で終了": "Not enough players",
    "渡す相手": "Pass to",
    "救出": "Rescue",
    "残り30秒!": "30 seconds left!",
    "Kitショップ": "Kit Shop",
    "右クリックで開く": "Right-click to open",
    "右クリックで入る": "Right-click to enter",
    "右クリックで戻る": "Right-click to return",
    "試合への参加: ": "Joining matches: ",
    "右クリックで切り替え。OFF の間は、練習部屋にいても試合に呼ばれない": "Right-click to switch. While OFF you are not pulled into matches, even in the practice room",
    "次の試合から参加しません。もう一度切り替えると戻ります": "You will sit out from the next match. Switch again to rejoin",
    "次の試合から参加します": "You will join from the next match",
    "練習人形 A": "Dummy A",
    "練習人形 B": "Dummy B",
    "動く人形": "Moving Dummy",
    "試合中は入れません": "You cannot enter during a match",
    "マップの準備中です": "The map is being prepared",
    " に変更": " selected",
    "能力のアイテムは右クリックで使います。常時型のKitは、空中でもう一度ジャンプすると移動技が出ます。Kitは持っていない物も選べます。": "Right-click to use ability items. Always-on kits use their move when you jump again in the air. You can try kits you do not own. ",
    "試合への参加はOFFなので、ここにいられます。": "Joining matches is OFF, so you can stay here.",
    "試合が始まると自動で移動します。ずっと練習したいときは、5番のアイテムで参加をOFFにしてください。": "You will be moved when a match starts. To keep practicing, turn joining OFF with the item in slot 5.",
    "Kitを変える": "Change Kit",
    "ロビーへ戻る": "Back to Lobby",
    "氷漬け ": "Frozen ",
    "鈍足 ": "Slowed ",
    "近づくとタッチの練習": "Come close to practice tagging",
    "タッチ!": "Tag!",
    "Kitと称号を見る": "View kits and titles",
    "投票所": "Voting",
    "モードとステージに投票": "Vote for mode and stage",
    "練習部屋に入る": "Enter the practice room",
    "すでに建築中です (": "Already building (",
    "試合中は建築できません。!stop で終了してください": "Cannot build during a match. End it with !stop",
    "マップを建築しています。少し待ってください。": "Building the map. Please wait a moment.",
    "一部のチャンクが読み込まれず、": "Some chunks did not load, so ",
    " マスを飛ばしました。もう一度 !buildmap を実行してください。": " blocks were skipped. Run !buildmap again.",
    "マップ完成! (": "Map complete! (",
    " ブロックを設置)": " blocks placed)",
    "マップが見つかりません。!buildmap を実行してください。": "Map not found. Run !buildmap.",
    "右クリック": "Right-click",
    "名前": "Name",
    "勝利": "Wins",
    "タッチ": "Tags",
    "PARKOUR TAG ARENA へようこそ。アイテムかNPCを右クリックすると、Kit・投票・称号・練習部屋を使えます。": "Welcome to PARKOUR TAG ARENA. Right-click an item or NPC to use kits, voting, titles and the practice room.",
    "マップが未建築です。!buildmap を実行してください。": "The map is not built yet. Run !buildmap.",
    "着地失敗!": "Bad landing!",
    "!shop  Kitショップ   !vote <モード>  !stage <ステージ>  投票   !kit <Kit>  装備   !title  称号   !practice [Kit]  練習部屋の出入り   !lobby  ロビーへ戻る   !stats  記録   !rank  ランキング   !afk  試合への参加の切り替え   !lang  言語": "!shop  kit shop   !vote <mode>  !stage <stage>  vote   !kit <kit>  equip   !title  titles   !practice [kit]  enter or leave practice   !lobby  back to lobby   !stats  your stats   !rank  ranking   !afk  join or sit out   !lang  language",
    "モード: ": "Modes: ",
    "ステージ: 1": "Stages: 1",
    "管理者: !buildmap  !start [モード] [ステージ]  !stop  !coins [名前] <数>  !debug": "Admin: !buildmap  !start [mode] [stage]  !stop  !coins [name] <amount>  !debug",
    "   勝利 ": "   Wins ",
    "   タッチ ": "   Tags ",
    "   最高 ": "   Best streak ",
    "連勝   Kit ": "   Kits ",
    "   称号 ": "   Titles ",
    "先に !buildmap でマップを作ってください": "Build the map first with !buildmap",
    "参加できるプレイヤーがいません": "No players can join",
    "試合中ではありません": "No match is running",
    "管理者が試合を中止しました": "An admin stopped the match",
    "使い方: !coins [名前] <数>": "Usage: !coins [name] <amount>",
    " はいません": " is not here",
    " のコイン: ": "'s coins: ",
    "管理者だけが使えるコマンドです": "Only admins can use this command",
    "!help でコマンド一覧を表示します": "Type !help for the command list",
    "コンボ: 走りながらしゃがむとスライディング、滑っている間にジャンプで大ジャンプ、着地した瞬間のジャンプで加速。違う技を3秒以内につなぐほど速くなり、5コンボごとに能力がすぐ使えます。": "Combo: crouch while running to slide, jump during a slide for a big leap, and jump right as you land to speed up. Chain different moves within 3s to get faster. Every 5 combo your ability is ready again.",
    "スライディング": "Slide",
    "スライドジャンプ": "Slide Jump",
    "ジャストジャンプ": "Perfect Jump",
    "二段ジャンプ": "Double Jump",
    "ジャンプ台": "Jump Pad",
    "ギリギリ回避": "Close Call",
    "ギリギリ回避!": "Close call!",
    "コンボマスター": "Combo Master",
    "試合で15コンボつなぐ": "Reach a 15 combo in a match",
    "最高コンボ: ": "Best combo: ",
    "  自己ベスト更新!": "  New personal best!",
    "  (自己ベスト ": "  (personal best ",
    "   最高コンボ ": "   Best combo ",
    "言語 / Language": "Language",
    "右クリックで言語を選ぶ": "Right-click to choose a language",
    "選択中": "Selected",
    "この言語にする": "Use this language",
    "画面の文字を日本語にする": "Show all text in Japanese",
    "画面の文字を英語にする": "Show all text in English",
    "言語を日本語にしました": "Language set to Japanese",
    "言語を英語にしました": "Language set to English",
  } },
}
// 最初の文字ごとに、長い順に並べておく
for (const k in LANGS) {
  const L = LANGS[k]
  L.index = {}
  L.cache = {}
  L.cached = 0
  for (const w in L.words || {}) (L.index[w[0]] = L.index[w[0]] || []).push(w)
  for (const c in L.index) L.index[c].sort((a, b) => b.length - a.length)
}
function tr(lang, str) {
  const L = LANGS[lang]
  if (!L || !L.words || !JP.test(str)) return str
  if (L.cache[str] !== undefined) return L.cache[str]
  let out = ""
  for (let i = 0; i < str.length;) {
    const w = (L.index[str[i]] || []).filter((k) => str.startsWith(k, i))[0]
    out += w === undefined ? str[i] : L.words[w]
    i += w === undefined ? 1 : w.length
  }
  // 「コイン」のように数字の後ろに付く語が先頭に来たら、見出しの形にする
  if (JP.test(str[0]) && out[0] === " ") out = out[1].toUpperCase() + out.slice(2)
  if (++L.cached > 1500) { L.cache = {}; L.cached = 0 }
  return (L.cache[str] = out)
}
function trAll(lang, v) {
  if (typeof v === "string") return tr(lang, v)
  if (Array.isArray(v)) return v.map((e) => trAll(lang, e))
  if (!v || typeof v !== "object") return v
  const o = {}
  for (const k in v) o[k] = trAll(lang, v[k])
  return o
}
// 名札など、全員が見る文字。まず全員に送り、日本語以外の人にはその人の言語で送り直す
const shared = {}
function share(id, key, value) {
  call("setTargetedPlayerSettingForEveryone", id, key, value, true)
  if (!JP.test(JSON.stringify(value))) { if (shared[id]) delete shared[id][key]; return }
  shared[id] = shared[id] || {}
  shared[id][key] = value
  for (const o of all()) if (o.lang !== "ja") call("setOtherEntitySetting", o.id, id, key, value)
}
function showShared(s) {
  for (const id in shared) for (const key in shared[id]) call("setOtherEntitySetting", s.id, id, key, shared[id][key])
}
function setLang(s, lang) {
  if (!LANGS[lang]) return
  s.lang = lang
  s.langSet = true
  savePlayer(s)
  // いま出ている文字をすべて出し直す
  labels(s)
  refreshShops(s)
  for (const k in s.opts) {
    if (JP.test(s.opts[k])) call("setClientOption", s.id, k, JSON.parse(s.opts[k]))
  }
  showShared(s)
  if (playing(s)) {
    if (byItem(KITS[s.mKit])) giveItem(s, "main")
    giveItem(s, "sub")
  }
  if (s.practice) practiceTools(s)
  else if (!s.inMatch && mapReady) lobbyItems(s)
  s.hudDirty = true
  small(s, LANGS[lang].done, COL.green)
  sound(s, "rpgMetalClick", 0.6, 1.2)
}
function refreshLangShop(s) {
  Object.keys(LANGS).forEach((key, i) => {
    const on = s.lang === key
    call("createShopItemForPlayer", s.id, "language", key, {
      image: "Book", canBuy: !on || !s.langSet, isSelected: on, sortPriority: 9 - i, customTitle: LANGS[key].name, buyButtonText: on && s.langSet ? "選択中" : "この言語にする", description: LANGS[key].text,
    })
  })
}
function refreshShops(s) {
  refreshKitShop(s)
  refreshVoteShop(s)
  refreshTitleShop(s)
  refreshRankShop(s)
  refreshPracticeShop(s)
  refreshLangShop(s)
}

function txt(str, color, size, bold) {
  const style = { color: color || COL.white }
  if (size) style.fontSize = size + "px"
  if (bold) style.fontWeight = "bold"
  return { str: String(str), style }
}
const say = (s, str, color) => call("sendMessage", s.id, [txt(str, color)])
const sayAll = (str, color) => { for (const s of all()) say(s, str, color) }
// ほかの部屋で試合中の人には出さない
const sayHere = (str, color) => { for (const s of all()) if (!s.inMatch || s.room === M) say(s, str, color) }
// 人形 (dummy) には画面も音も無いので何もしない
const big = (s, str, color, size, life) => s.dummy || call("sendFlyingMiddleMessage", s.id, [txt(str, color, size || 40, true)], 100, life || 1300)
const small = (s, str, color) => s.dummy || call("sendFlyingMiddleMessage", s.id, [txt(str, color || COL.white, 24, true)], 60, 900)
function tellOthers(except, str, color) {
  for (const s of joined()) if (except.indexOf(s) < 0) small(s, str, color)
}

// --- 音と演出 ---
const sound = (s, name, vol, rate) => call("playSound", s.id, name, vol, rate)
const soundAt = (pos, name, vol, rate, far) => call("broadcastSound", name, vol, rate, { playerIdOrPos: pos, maxHearDist: far || 30, refDistance: 6 })
const soundMatch = (name, vol, rate) => { for (const s of joined()) sound(s, name, vol, rate) }
const shake = (s, power, ms) => s.dummy || call("shakePlayerCamera", s.id, power, ms)
function preset(id, pos, r) {
  const k = r || 0.6
  call("playParticleEffect", { presetId: id, pos1: [pos[0] - k, pos[1], pos[2] - k], pos2: [pos[0] + k, pos[1] + k * 2, pos[2] + k] })
}
function burst(pos, tex, n, color, o) {
  o = o || {}
  const r = o.r || 0.3
  const pw = o.power || 3
  const c = color.concat([1])
  call("playParticleEffect", {
    dir1: o.dir1 || [-1, -0.2, -1], dir2: o.dir2 || [1, 1, 1],
    pos1: [pos[0] - r, pos[1], pos[2] - r], pos2: [pos[0] + r, pos[1] + (o.h || r), pos[2] + r],
    texture: tex, minLifeTime: 0.2, maxLifeTime: o.life || 0.6, minEmitPower: pw * 0.5, maxEmitPower: pw,
    minSize: (o.size || 0.3) * 0.6, maxSize: o.size || 0.3, manualEmitCount: n, gravity: [0, o.g || 0, 0],
    colorGradients: [{ timeFraction: 0, minColor: c, maxColor: c }],
    velocityGradients: [{ timeFraction: 0, factor: 1, factor2: 1 }], blendMode: 1,
  })
}
function hitFx(pos, presetId, snd, vol, rate) {
  preset(presetId, [pos[0], pos[1] + 0.8, pos[2]])
  soundAt(pos, snd, vol, rate, 40)
}

// 広がる輪
function ring(pos, radius, color, tex, size) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    const c = Math.cos(a), n = Math.sin(a)
    burst([pos[0] + c * radius, pos[1] + 0.2, pos[2] + n * radius], tex, 4, color, { r: 0.2, power: 4, size: size || 0.4, dir1: [c * 0.6, 0, n * 0.6], dir2: [c * 1.4, 0.5, n * 1.4] })
  }
}
// 上へ立ちのぼる光の柱
const beam = (pos, color, n, h) => burst(pos, "glint", n || 40, color, { r: 0.5, h: h || 3, power: 6, size: 0.45, life: 0.9, dir1: [-0.1, 0.6, -0.1], dir2: [0.1, 1.4, 0.1] })
// 移動の軌跡。ms の間、通った場所に粒を残す
function trail(s, ms, tex, color, size) { s.trail = { until: now() + ms, tex, color, size: size || 0.4 } }
function tickTrail(s) {
  const k = s.trail
  if (!k) return
  if (k.until < now() || s.role === "frozen") { s.trail = null; return }
  burst([s.pos[0], s.pos[1] + 0.2, s.pos[2]], k.tex, 6, k.color, { r: 0.3, h: 1.4, power: 0.5, size: k.size, life: 0.7 })
}
// その場に半透明の残像を残す
function ghost(pos, ms) {
  const e = call("attemptCreateMeshEntity", "Person", { size: 1, pose: "standing" }, "")
  if (!e) return
  call("setPosition", e, pos[0], pos[1], pos[2])
  call("setTargetedPlayerSettingForEveryone", e, "opacity", 0.45, true)
  call("setTargetedPlayerSettingForEveryone", e, "canAttack", false, true)
  later(ms, () => call("deleteMeshEntity", e))
}

// --- 地形 ---
const solid = (x, y, z) => call("getBlockSolidity", fl(x), fl(y), fl(z)) !== false
// 体 (幅 0.6, 高さ 1.8) がブロックに埋まらない場所か
function bodyFree(p) {
  for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) for (const dy of [0.01, 0.95, 1.81]) {
    if (solid(p[0] + dx, p[1] + dy, p[2] + dz)) return false
  }
  return true
}
// s がいる場所 (ステージか練習部屋) の内側か
const zoneOf = (s) => (s.practice ? ROOM : s.room ? s.room.stage : stage)
function inArena(p, m, zone) {
  zone = zone || stage
  const a = at(zone.at, 0, 0, 0)
  const n = zone.size - m
  return p[0] >= a[0] + m && p[0] <= a[0] + n && p[2] >= a[2] + m && p[2] <= a[2] + n && p[1] >= a[1] - 0.6 + Math.min(m, 0) && p[1] <= a[1] + zone.height - 1.8 - Math.min(m, 0)
}
// 視線の先で最初に当たる固体ブロックを探す
function rayBlock(o, d, max) {
  let x = fl(o[0]), y = fl(o[1]), z = fl(o[2])
  const step = d.map((v) => (v > 0 ? 1 : -1))
  const inv = d.map((v) => (Math.abs(v) < 1e-6 ? Infinity : Math.abs(1 / v)))
  const next = [0, 1, 2].map((i) => (inv[i] === Infinity ? Infinity : (d[i] > 0 ? fl(o[i]) + 1 - o[i] : o[i] - fl(o[i])) * inv[i]))
  let t = 0
  let face = [0, 0, 0]
  for (let i = 0; i < 80; i++) {
    const k = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2
    t = next[k]
    if (t > max) return null
    next[k] += inv[k]
    if (k === 0) x += step[0]; else if (k === 1) y += step[1]; else z += step[2]
    face = [0, 0, 0]
    face[k] = -step[k]
    if (solid(x, y, z)) return { x, y, z, face, dist: t, pos: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t] }
  }
  return null
}
function look(s) {
  const f = call("getPlayerFacingInfo", s.id)
  const d = f && f.dir
  if (!d) return [0, 0, 1]
  const n = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1
  return [d[0] / n, d[1] / n, d[2] / n]
}
function flat(d) {
  const n = Math.sqrt(d[0] * d[0] + d[2] * d[2])
  return n < 0.01 ? [0, 0, 0] : [d[0] / n, 0, d[2] / n]
}

// ----------------------------------------------------------------------------
// 5. プレイヤーの状態と保存
// ----------------------------------------------------------------------------
const DB = { coins: "pta_coins", wins: "pta_wins", tags: "pta_tags", kits: "pta_kits", kit: "pta_kit", stats: "pta_stats", title: "pta_title", lang: "pta_lang" }
const STAT_KEYS = ["games", "rescues", "escapes", "bombWins", "crownWins", "cleanBomb", "bestTags", "streak", "bestStreak", "earned", "bestCombo"]
const newStats = () => STAT_KEYS.reduce((o, k) => { o[k] = 0; return o }, {})

// 称号。value が need 以上になると獲得する (記録から毎回計算するので、獲得済みの一覧は保存しない)
const TITLES = [
  { key: "rookie", name: "新人", color: COL.gray, need: 0, text: "最初から持っている称号", value: () => 0 },
  { key: "first", name: "初勝利", color: COL.white, need: 1, text: "1回勝つ", value: (s) => s.wins },
  { key: "veteran", name: "歴戦の猛者", color: COL.blue, need: 10, text: "10回勝つ", value: (s) => s.wins },
  { key: "king", name: "鬼ごっこ王", color: COL.gold, need: 50, text: "50回勝つ", value: (s) => s.wins },
  { key: "regular", name: "常連", color: COL.green, need: 30, text: "30試合に参加する", value: (s) => s.st.games },
  { key: "hunter", name: "追跡者", color: COL.orange, need: 25, text: "合計25回タッチする", value: (s) => s.tags },
  { key: "demon", name: "鬼神", color: COL.red, need: 100, text: "合計100回タッチする", value: (s) => s.tags },
  { key: "storm", name: "一網打尽", color: COL.red, need: 5, text: "1試合で5回タッチする", value: (s) => s.st.bestTags },
  { key: "escape", name: "逃走の達人", color: COL.blue, need: 5, text: "増え鬼・氷鬼で5回逃げ切る", value: (s) => s.st.escapes },
  { key: "savior", name: "氷の救世主", color: COL.ice, need: 10, text: "氷漬けの味方を10回救う", value: (s) => s.st.rescues },
  { key: "bomber", name: "爆弾処理班", color: COL.orange, need: 3, text: "爆弾鬼ごっこで3回勝つ", value: (s) => s.st.bombWins },
  { key: "clean", name: "ノータッチ", color: COL.green, need: 1, text: "3人以上の爆弾鬼ごっこで、一度も爆弾を持たずに勝つ", value: (s) => s.st.cleanBomb },
  { key: "crown", name: "王冠の支配者", color: COL.gold, need: 3, text: "王冠争奪戦で3回勝つ", value: (s) => s.st.crownWins },
  { key: "combo", name: "コンボマスター", color: COL.orange, need: 15, text: "試合で15コンボつなぐ", value: (s) => s.st.bestCombo },
  { key: "streak", name: "連勝街道", color: COL.purple, need: 3, text: "3連勝する", value: (s) => s.st.bestStreak },
  { key: "invincible", name: "不敗神話", color: COL.purple, need: 5, text: "5連勝する", value: (s) => s.st.bestStreak },
  { key: "rich", name: "大富豪", color: COL.gold, need: 2000, text: "試合で合計2000コイン稼ぐ", value: (s) => s.st.earned },
  { key: "collector", name: "Kitコレクター", color: COL.green, need: KIT_KEYS.length, text: "すべてのKitを手に入れる", value: (s) => s.kits.length },
]
const titleOf = (key) => TITLES.filter((t) => t.key === key)[0]
const earnedTitles = (s) => TITLES.filter((t) => t.value(s) >= t.need).map((t) => t.key)
// 新しく条件を満たした称号を知らせる。まだ「新人」なら自動で付ける
function checkTitles(s, delay) {
  const got = earnedTitles(s).filter((k) => s.titles.indexOf(k) < 0)
  if (!got.length) return
  s.titles = s.titles.concat(got)
  if (s.title === "rookie") s.title = got[got.length - 1]
  applyLook(s)
  got.forEach((k, i) => later((delay || 0) + i * 1500, () => {
    if (P[s.id] !== s) return
    const t = titleOf(k)
    big(s, "称号獲得: " + t.name, t.color, 44, 2500)
    sound(s, "trumpetFlare", 0.7, 1.1)
    beam(s.pos, [255, 215, 90], 50)
    preset("yellowFirecrackerLarge", s.pos)
    sayAll(s.name + " が称号【" + t.name + "】を獲得!", t.color)
  }))
  if (!s.inMatch) refreshTitleShop(s)
}
function chooseTitle(s, key) {
  const t = titleOf(key)
  if (!t) return
  if (s.titles.indexOf(key) < 0) return say(s, "【" + t.name + "】の条件: " + t.text + " (" + Math.min(t.value(s), t.need) + "/" + t.need + ")", COL.gray)
  s.title = key
  sound(s, "rpgMetalClick", 0.6, 1.3)
  small(s, "称号を【" + t.name + "】に変更", t.color)
  savePlayer(s)
  applyLook(s)
  refreshTitleShop(s)
  s.hudDirty = true
}

function newPlayer(id) {
  return {
    id, name: String(call("getEntityName", id) || "Player"), dbId: call("getPlayerDbId", id) || "",
    coins: 0, wins: 0, tags: 0, kits: FREE_KITS.slice(), kit: "spider",
    lang: LANGS[CFG.lang] ? CFG.lang : "ja", langSet: false,
    title: "rookie", titles: ["rookie"], st: newStats(), saved: {}, canSave: false, prev: null,
    afk: false, joinAt: 0, inMatch: false, room: null, role: "lobby", pos: call("getPosition", id) || [0, 0, 0],
    opts: {}, look: {}, move: {}, hold: null, hudText: "", hudDirty: true, board: "", flash: "", flashUntil: 0,
    lastAlt: 0, cdMsgAt: 0, creative: false, bouncedAt: 0, flingId: 0,
    ready: false, arrow: false, shopAt: 0, ...freshMatchState("spider"),
  }
}
// 空中ジャンプの状態。airUsed = 着地してからの空中ジャンプ回数、airMoves = そのうち移動技に使った回数
const freshAir = () => ({ airTicks: 0, airUsed: 0, airMoves: 0, offGround: false, wall: null, wallAt: 0, velY: 0, jumpedAt: 0, flungAt: 0, floatUntil: 0 })
// 試合・練習・ロビーに入るたびに初期化する値
function freshMatchState(kit) {
  return {
    session: ++sessionSeq, practice: false, mKit: kit, cd: { main: 0, sub: 0 }, cooling: { main: false, sub: false },
    boostUntil: 0, boostMul: 1, slowUntil: 0, slowMul: 1, invisUntil: 0, glideUntil: 0, wrap: null, trail: null, buffer: "", hookUntil: 0, hadBomb: false, lockUntil: 0,
    noTouchUntil: 0, safeUntil: 0, frozenAt: 0, anchor: null,
    mTags: 0, points: 0, crownSec: 0, survive: 0, firstOni: false, paid: {},
    hist: [], kickAt: 0, dive: 0, floatId: 0, surgeUntil: 0, ...freshAir(),
    inPortal: false, burnUntil: 0, fireAt: null, ball: 0, ballUntil: 0, ballAt: 0, trick: {},
    combo: 0, comboUntil: 0, comboLast: "", comboSame: 0, comboBest: 0, landedAt: 0, slideAt: 0, slideDir: null, crouched: false, dangerAt: 0, dodgedAt: 0,
    lookDir: [0, 0, 1],
  }
}

function loadPlayer(s) {
  try {
    const num = (v) => { const n = Math.floor(Number(v)); return n > 0 ? n : 0 }
    s.coins = num(api.getPlayerDbValue(s.id, DB.coins))
    s.wins = num(api.getPlayerDbValue(s.id, DB.wins))
    s.tags = num(api.getPlayerDbValue(s.id, DB.tags))
    const own = String(api.getPlayerDbValue(s.id, DB.kits) || "").split(",")
    s.kits = KIT_KEYS.filter((k) => KITS[k].price === 0 || own.indexOf(k) >= 0)
    const kit = api.getPlayerDbValue(s.id, DB.kit)
    s.kit = s.kits.indexOf(kit) >= 0 ? kit : "spider"
    const st = guard("stats", () => JSON.parse(api.getPlayerDbValue(s.id, DB.stats) || "{}"), {}) || {}
    for (const k of STAT_KEYS) s.st[k] = num(st[k])
    s.titles = earnedTitles(s)
    const title = api.getPlayerDbValue(s.id, DB.title)
    s.title = s.titles.indexOf(title) >= 0 ? title : "rookie"
    const lang = api.getPlayerDbValue(s.id, DB.lang)
    if (LANGS[lang]) { s.lang = lang; s.langSet = true }
    s.canSave = true
    s.saved = saveData(s)
  } catch (e) {
    noteErr("load", e)   // 読めなかった記録を 0 で上書きしないよう、保存も止める
    say(s, "記録を読み込めませんでした。入り直すと直ることがあります。", COL.red)
  }
}
const saveData = (s) => ({ coins: s.coins, wins: s.wins, tags: s.tags, kits: s.kits.join(","), kit: s.kit, stats: JSON.stringify(s.st), title: s.title, lang: s.langSet ? s.lang : "" })
// --- ランキング: 勝利数とタッチ数の上位 10 人。ワールドに保存するので、いない人も残る ---
const RANK_SIZE = 10
const RANKS = {
  wins: { page: "rankWins", title: "勝利数ランキング", first: "勝利数1位", unit: "勝", color: COL.gold },
  tags: { page: "rankTags", title: "タッチ数ランキング", first: "タッチ数1位", unit: "回タッチ", color: COL.orange },
}
const ranking = { wins: null, tags: null }   // [ID, 名前, 値] を多い順に並べた物。null = まだ読んでいない
function loadRanking() {
  for (const k in RANKS) {
    if (ranking[k]) continue
    const raw = api.getLobbyDbValue("pta_rank_" + k)   // 読めないときは例外で止まり、記録を空で上書きしない
    const list = guard("rank", () => JSON.parse(raw || "[]"), [])
    ranking[k] = (Array.isArray(list) ? list : []).filter((e) => Array.isArray(e) && e.length === 3 && e[2] > 0)
  }
}
// 全員の今の記録をランキングに反映する。変わったときだけ保存する
function updateRanking() {
  loadRanking()
  let any = false
  for (const k in RANKS) {
    const before = JSON.stringify(ranking[k])
    let list = ranking[k]
    for (const s of all()) {
      if (!s.canSave || !s[k]) continue
      if (!s.dbId) s.dbId = call("getPlayerDbId", s.id)
      if (!s.dbId) continue
      const row = [s.dbId, s.name.slice(0, 16), s[k]]
      const i = list.findIndex((e) => e[0] === s.dbId)
      if (i >= 0) list[i] = row
      else if (list.length < RANK_SIZE || s[k] > Math.min(...list.map((e) => e[2]))) list.push(row)
    }
    list = ranking[k] = list.sort((a, b) => b[2] - a[2]).slice(0, RANK_SIZE)
    const json = JSON.stringify(list)
    if (json === before) continue
    any = true
    call("setLobbyDbValue", "pta_rank_" + k, json)
  }
  if (any) for (const s of all()) if (!s.inMatch) { refreshRankShop(s); s.hudDirty = true }
}
function refreshRankShop(s) {
  for (const k in RANKS) {
    const m = RANKS[k]
    const list = ranking[k] || []
    const mine = s.dbId ? list.findIndex((e) => e[0] === s.dbId) : -1
    const show = (key, image, title, value, on, order) => call("createShopItemForPlayer", s.id, m.page, key, {
      image, canBuy: false, isSelected: on, sortPriority: order, customTitle: title, buyButtonText: value, description: m.title,
    })
    show("me", "Book", "あなた: " + (mine >= 0 ? mine + 1 + "位" : "圏外"), s[k] + m.unit, false, 99)
    for (let i = 0; i < RANK_SIZE; i++) {
      const e = list[i]
      show("r" + i, ["Gold Bar", "Iron Bar", "Copper Wire"][i] || "Coal", i + 1 + "位  " + (e ? e[1] : "-"), e ? e[2] + m.unit : "-", i === mine, RANK_SIZE - i)
    }
  }
}

function savePlayer(s) {
  if (!s.canSave) return
  const d = saveData(s)
  for (const k in d) {
    if (d[k] === s.saved[k]) continue
    try { api.setPlayerDbValue(s.id, DB[k], d[k]); s.saved[k] = d[k] } catch (e) { noteErr("save " + k, e) }
  }
}

function addCoins(s, n) {
  s.coins = Math.max(0, s.coins + n)
  showCoins(s, n)
  if (!s.inMatch) refreshKitShop(s)
}
function showCoins(s, n) {
  s.flash = (n >= 0 ? "+" : "") + n
  s.flashUntil = now() + 1500
  s.hudDirty = true
  call("setCurrencyAmount", s.id, "coins", s.coins)
  if (n > 0) {
    sound(s, "coinsDrop", 0.5, 1 + Math.random() * 0.3)
    small(s, "+" + n + " コイン", COL.gold)
  }
}
// 同じ相手からの報酬は samePairMs に 1 回だけ
function pay(s, n, from, kind) {
  if (M.solo) return
  const key = kind + from.id
  if (s.paid[key] && now() - s.paid[key] < CFG.samePairMs) return
  s.paid[key] = now()
  s.st.earned += n
  addCoins(s, n)
}
function credit(a, b, str, color) {
  a.mTags++
  a.tags++
  big(a, a.mTags > 1 ? str + " x" + a.mTags : str, color, 40)
  sound(a, "exp_levelup", 0.7, 1 + Math.min(a.mTags, 8) * 0.06)
  pay(a, CFG.coin.touch, b, "touch")
  refund(a)
  comboUp(a, "タッチ", 2)
}
// タッチや救出に成功したら、移動技をすぐ使えるようにする。待ち時間の無い Kit は代わりにスキルを早める
function refund(s) {
  const t = now()
  s.airMoves = 0
  if (s.cd.main > t) {
    s.cd.main = t
    small(s, "能力リセット!", COL.green)
  } else if (!KITS[s.mKit].main.cd && s.cd.sub > t) {
    s.cd.sub -= 4000
    small(s, "スキル短縮!", COL.green)
  }
}

function isAdmin(s) {
  if (CFG.admins.indexOf(s.name) >= 0 || (s.dbId && CFG.admins.indexOf(s.dbId) >= 0)) return true
  return !!(CFG.ownerIsAdmin && s.dbId && guard("owner", () => api.ownerDbId === s.dbId, false))
}

// ----------------------------------------------------------------------------
// 6. 見た目と画面表示
// ----------------------------------------------------------------------------
// 値が変わったときだけ API を呼ぶ
function opt(s, key, value) {
  const j = JSON.stringify(value)
  if (s.opts[key] === j) return
  s.opts[key] = j
  call("setClientOption", s.id, key, value)
}
function ent(s, key, value) {
  const j = JSON.stringify(value)
  if (s.look[key] === j) return
  s.look[key] = j
  share(s.id, key, value)
}
function attach(s, node, hat, offset) {
  const j = JSON.stringify(hat || null)
  if ((s.look[node] || "null") === j) return
  s.look[node] = j
  if (hat) call("updateEntityNodeMeshAttachment", s.id, node, "BloxdBlock", { blockName: hat[0], size: hat[1] }, offset, [0, 0, 0])
  else call("updateEntityNodeMeshAttachment", s.id, node, null)
}

const kitNow = (s) => KITS[s.inMatch || s.practice ? s.mKit : s.kit]
const roleKey = (s) => (s.role === "lobby" && s.afk ? "afk" : s.role)

function applyLook(s) {
  const r = ROLES[roleKey(s)]
  const hidden = s.invisUntil > now()
  const ice = iced(s)
  ent(s, "nameTagInfo", hidden ? { content: [] } : {
    ...(ice ? { border: { colour: COL.ice, style: "glow" } } : null),
    content: [txt(r.tag + s.name, r.tag ? r.color : COL.white)],
    subtitle: [txt("【" + titleOf(s.title).name + "】 ", titleOf(s.title).color), txt(kitNow(s).name, kitNow(s).color)],
  })
  ent(s, "overlayColour", hidden ? null : ice ? "#7fdfff" : r.tint || null)
  // 見えない間に外した飾りは相手の画面に残ることがあるので、外してから隠し、見えるようにした後にもう一度送る
  const seen = s.role !== "spec"
  if (seen && s.look.canSee === "false") s.look.HeadMesh = s.look.TorsoNode = "?"
  if (seen) ent(s, "canSee", true)
  attach(s, "HeadMesh", hidden ? null : r.hat, [0, 0.95, 0])
  const wrap = s.slowUntil > now() ? s.wrap : null   // クモの巣・時間停止を受けている間の見た目
  attach(s, "TorsoNode", s.role === "frozen" ? ["Ice", [1.15, 2.1, 1.15]] : wrap && [wrap, [1.15, 2, 1.15]], [0, 0, 0])
  if (!seen) ent(s, "canSee", false)
  opt(s, "cameraTint", s.role === "frozen" ? [0.55, 0.85, 1, 0.25] : wrap === "Cobweb" ? [1, 1, 1, 0.2] : wrap === "Snow" || wrap === "Ice" ? [0.6, 0.85, 1, 0.25] : wrap ? [1, 0.8, 0.3, 0.25] : null)
}
function setRole(s, role) {
  s.role = role
  s.hudDirty = true
  call("clearDirectionArrow", s.id, null)
  applyLook(s)
  updateBoard(s)
}

function updateBoard(s) {
  const v = { role: ROLES[roleKey(s)].label, title: titleOf(s.title).name, kit: kitNow(s).name, coins: s.coins, wins: s.wins, tags: s.tags }
  const j = JSON.stringify(v)
  if (j === s.board) return
  s.board = j
  share(s.id, "lobbyLeaderboardValues", v)
  call("setTargetedPlayerSettingForEveryone", s.id, "colorInLobbyLeaderboard", ROLES[roleKey(s)].color, true)
}

function updateHud(s) { inRoom(s.room, () => drawHud(s)) }
function drawHud(s) {
  s.hudDirty = false
  const t = now()
  const rows = []
  const row = (k, v, c) => rows.push(txt(k + "  ", COL.gray), txt(v + "\n", c))
  let top = null
  if (s.practice) {
    const wait = s.afk ? "参加しない" : lobbyStatus()
    const soon = lobbyEndsAt && !s.afk
    row("モード", "練習部屋", COL.green)
    row("次の試合", wait, soon ? COL.green : COL.gray)
    top = [txt(soon ? "練習部屋  試合開始まで " : "練習部屋  ", COL.white, 20, true), txt(s.afk ? "試合への参加 OFF" : wait, soon ? COL.green : COL.gray, 20, true)]
  } else if (M && M.phase !== "result") {
    const mode = MODES[M.mode]
    const bomb = M.mode === "hot_potato" && !M.solo
    const left = M.phase === "intro" ? "まもなく" : bomb ? "爆発まで " + Math.max(0, Math.ceil((M.roundEndsAt - t) / 1000)) + "秒" : mmss(M.endsAt - t)
    const hot = M.phase === "play" && (bomb ? M.roundEndsAt : M.endsAt) - t <= 10000
    row("モード", mode.name, mode.color)
    row("ステージ", stage.name, stage.color)
    row("残り時間", left, hot ? COL.red : COL.white)
    const n = (r) => withRole(r).length
    if (M.mode === "infection") row("人数", "逃走者 " + n("runner") + " / 鬼 " + n("oni"), COL.white)
    if (M.mode === "freeze_tag") row("人数", "逃走者 " + n("runner") + " / 氷漬け " + n("frozen") + " / 鬼 " + n("oni"), COL.white)
    if (M.mode === "hot_potato") row("生存", players().length + "人 / 爆弾 x" + n("bomb"), COL.white)
    if (M.mode === "crown_tag") {
      if (s.inMatch) row("ポイント", s.points + "pt", COL.gold)
      const best = players().sort((a, b) => b.points - a.points)[0]
      if (best) row("首位", best.name.slice(0, 16) + " " + best.points + "pt", COL.white)
    }
    top = [txt(mode.name + "  ", mode.color, 20, true), txt(left, hot ? COL.red : COL.white, 20, true)]
  } else if (M) {
    row("モード", MODES[M.mode].name, MODES[M.mode].color)
    row("残り時間", "終了", COL.white)
  } else {
    row("モード", "ロビー", COL.white)
    row("残り時間", lobbyStatus(), lobbyEndsAt ? COL.green : COL.gray)
    if (rooms.length) row("試合中の部屋", rooms.length + " / " + STAGE_KEYS.length, COL.white)
    row("モード投票", leading("mode"), COL.white)
    row("ステージ投票", leading("stage"), COL.white)
    for (const k in RANKS) {
      const e = (ranking[k] || [])[0]
      if (e) row(RANKS[k].first, e[1] + " " + e[2], RANKS[k].color)
    }
    row("称号", titleOf(s.title).name, titleOf(s.title).color)
    top = [txt(lobbyEndsAt ? "試合開始まで " : "", COL.white, 20, true), txt(lobbyStatus(), lobbyEndsAt ? COL.green : COL.gray, 20, true)]
  }
  const r = ROLES[roleKey(s)]
  row("役割", r.label, r.color)
  row("Kit", kitNow(s).name, kitNow(s).color)
  rows.push(txt("コイン  ", COL.gray), txt(s.coins, COL.gold))
  if (s.flashUntil > t) rows.push(txt("  " + s.flash, COL.green, 20, true))
  const text = [txt("PARKOUR TAG ARENA\n", COL.gold, 18, true)].concat(rows)
  const j = JSON.stringify([text, top])
  if (j !== s.hudText) {
    s.hudText = j
    opt(s, "RightInfoText", text)
    opt(s, "middleTextTop", top || "")
  }
  opt(s, "middleTextUpper", s.role === "frozen" && M && M.phase === "play" ? [txt("氷漬け - 味方のタッチで復活", COL.ice, 24, true)] : s.role === "spec" && M && M.phase === "play" ? [txt("脱落 - 観戦中  (4番: ロビー  5番: 練習部屋)", COL.gray, 24, true)] : "")
  updateBoard(s)
}
function lobbyStatus() {
  if (build) return "マップ建築中 " + buildPercent() + "%"
  if (!mapReady) return "マップ準備中"
  if (!freeStages().length) return "空き部屋待ち"
  if (lobbyEndsAt) return Math.max(0, Math.ceil((lobbyEndsAt - now()) / 1000)) + "秒"
  return "あと" + Math.max(1, CFG.minPlayers - waiting().length) + "人で開始"
}

// ----------------------------------------------------------------------------
// 7. ショップと投票
// ----------------------------------------------------------------------------
function refreshKitShop(s) {
  KIT_KEYS.forEach((key, i) => {
    const k = KITS[key]
    const own = s.kits.indexOf(key) >= 0
    const on = s.kit === key
    const short = k.price - s.coins
    call("createShopItemForPlayer", s.id, "kit", key, {
      image: k.icon, canBuy: !on && (own || short <= 0), isSelected: on, sortPriority: KIT_KEYS.length - i,
      customTitle: k.name + " [" + kitType(k) + "]" + (own ? "" : "  " + k.price + "コイン"),
      buyButtonText: on ? "装備中" : own ? "装備する" : short > 0 ? "あと" + short + "コイン" : k.price + "コインで買う",
      description: kitText(k),
    })
  })
}
function refreshTitleShop(s) {
  TITLES.forEach((t, i) => {
    const own = s.titles.indexOf(t.key) >= 0
    const on = s.title === t.key
    call("createShopItemForPlayer", s.id, "title", t.key, {
      image: own ? "Star Alloy" : "Coal", canBuy: own && !on, isSelected: on, sortPriority: TITLES.length - i,
      customTitle: [txt(t.name, own ? t.color : COL.dark)], buyButtonText: on ? "使用中" : own ? "付ける" : Math.min(t.value(s), t.need) + " / " + t.need,
      description: t.text,
    })
  })
}

// 練習部屋で使う Kit。持っていない Kit も試せる
function refreshPracticeShop(s) {
  KIT_KEYS.forEach((key, i) => {
    const k = KITS[key]
    const on = s.practice && s.mKit === key
    call("createShopItemForPlayer", s.id, "practice", key, {
      image: k.icon, canBuy: !on, isSelected: on, sortPriority: KIT_KEYS.length - i, customTitle: k.name,
      buyButtonText: on ? "練習中" : s.practice ? "このKitに替える" : "このKitで練習",
      description: kitText(k),
    })
  })
}

// 投票は「モード」と「ステージ」の 2 種類。ショップかコマンドで行う
const BALLOTS = { mode: { label: "モード", list: MODES }, stage: { label: "ステージ", list: STAGES } }
// list を渡すと、その人たちの票だけ数える
const voteCount = (kind, key, list) => Object.keys(votes[kind]).filter((id) => P[id] && votes[kind][id] === key && (!list || list.indexOf(P[id]) >= 0)).length
// 試合に使っていないステージ
const freeStages = () => STAGE_KEYS.filter((k) => !rooms.some((m) => m.stage === STAGES[k]))
const isBusy = (kind, key) => kind === "stage" && !!STAGES[key] && freeStages().indexOf(key) < 0
function refreshVoteShop(s) {
  for (const kind in BALLOTS) {
    const keys = Object.keys(BALLOTS[kind].list)
    keys.forEach((key, i) => {
      const m = BALLOTS[kind].list[key]
      const mine = votes[kind][s.id] === key
      const busy = isBusy(kind, key)
      call("createShopItemForPlayer", s.id, kind, key, {
        image: m.icon, canBuy: !mine && !busy, isSelected: mine, sortPriority: keys.length - i,
        customTitle: m.name + "  " + (busy ? "試合中" : voteCount(kind, key) + "票"), buyButtonText: busy ? "試合中" : mine ? "投票済み" : "投票する", description: m.text,
      })
    })
  }
}
function votesChanged() {
  for (const o of all()) { refreshVoteShop(o); o.hudDirty = true }
}
function vote(s, kind, key) {
  const m = BALLOTS[kind].list[key]
  if (!m || votes[kind][s.id] === key) return
  if (isBusy(kind, key)) return say(s, m.name + " は試合中です。ほかのステージを選んでください", COL.red)
  votes[kind][s.id] = key
  votesChanged()
  sound(s, "harp_pling", 0.7, 1.2)
  small(s, m.name + " に投票!", m.color)
  sayHere(s.name + " が" + BALLOTS[kind].label + "「" + m.name + "」に投票 (" + voteCount(kind, key) + "票)", COL.gray)
}
// 最多得票のキー (同数なら複数)。0 票なら空
function topKeys(kind, list) {
  const keys = kind === "stage" ? freeStages() : MODE_KEYS
  const n = keys.map((k) => voteCount(kind, k, list))
  const max = Math.max(0, ...n)
  return max ? keys.filter((k, i) => n[i] === max) : []
}
function leading(kind) {
  const top = topKeys(kind)
  if (!top.length) return kind === "stage" ? "なし (おまかせ)" : "なし (ランダム)"
  return top.map((k) => BALLOTS[kind].list[k].name).slice(0, 2).join(" / ") + "  " + voteCount(kind, top[0]) + "票"
}
function decideMode(list) {
  const top = topKeys("mode", list)
  return pick(top.length ? top : MODE_KEYS)
}
// 空いているステージから選ぶ。投票が無ければ、人数にいちばん合う広さにする
function decideStage(list) {
  const top = topKeys("stage", list)
  if (top.length) return pick(top)
  const n = (list || waiting()).length
  const off = (k) => Math.max(0, STAGES[k].players[0] - n, n - STAGES[k].players[1])
  const free = freeStages()
  const best = Math.min(...free.map(off))
  return pick(free.filter((k) => off(k) === best))
}
function chooseKit(s, key) {
  const k = KITS[key]
  if (!k) return
  if (s.kits.indexOf(key) < 0) {
    if (s.coins < k.price) return say(s, k.name + " はあと " + (k.price - s.coins) + " コイン必要です", COL.red)
    s.kits.push(key)
    s.kit = key
    addCoins(s, -k.price)
    sound(s, "cashRegister", 0.7, 1)
    big(s, k.name + " を手に入れた!", COL.gold, 36)
  } else {
    s.kit = key
    sound(s, "rpgMetalClick", 0.6, 1.1)
    small(s, k.name + " を装備", k.color)
  }
  if (s.inMatch) say(s, "装備の変更は次の試合から反映されます", COL.gray)
  if (s.practice) enterPractice(s, key)
  savePlayer(s)
  refreshKitShop(s)
  applyLook(s)
  checkTitles(s)
  s.hudDirty = true
}
function openShop(s, category) {
  if (now() - s.shopAt < 300) return
  s.shopAt = now()
  if (s.inMatch) { refreshKitShop(s); refreshRankShop(s) }
  call("openShop", s.id, false, category)
}

// ----------------------------------------------------------------------------
// 8. 移動の状態 (速度・効果・固定)
// ----------------------------------------------------------------------------
function boost(s, mul, ms) { s.boostMul = mul; s.boostUntil = now() + ms }
// 罠の氷漬け。凍結鬼ごっこの氷漬け (役割) とは別で、時間がたつと溶ける
const iced = (s) => s.slowMul === 0 && s.slowUntil > now()
function slow(s, mul, ms, wrap) {
  if (iced(s)) return   // 弱いスローで氷が早く溶けないように
  s.slowMul = mul
  s.slowUntil = now() + ms
  s.wrap = wrap || null
  preset("slownessInner", s.pos, 0.6)
  if (s.dummy) return
  applyLook(s)
}
// いまの状態から速度と効果を決めて、変わったものだけ反映する
function syncMove(s) {
  const t = now()
  const stuck = !!s.hold || s.role === "frozen" || iced(s)
  const boosted = s.boostUntil > t
  const slowed = s.slowUntil > t
  const invis = s.invisUntil > t
  const kit = kitNow(s)
  const active = s.practice || s.inMatch
  let mul = CFG.runSpeed * (active && s.role !== "spec" ? kit.speed || 1 : 1)
  if (s.surgeUntil > t) mul *= CFG.surge
  if (boosted) mul *= s.boostMul
  if (s.combo) mul = Math.max(mul, Math.min(mul * (1 + Math.min(s.combo, 8) * CFG.comboSpeed), 3))   // ほかの加速と重なっても速くなりすぎない
  if (slowed) mul *= s.slowMul
  opt(s, "speedMultiplier", stuck ? 0.001 : Math.round(mul * 1000) / 1000)
  opt(s, "jumpAmount", stuck ? 0.001 : slowed && s.slowMul < 0.4 ? 5 : CFG.jumpPower)
  opt(s, "airFrictionScale", !stuck && s.glideUntil > t ? 0 : active ? CFG.airDrag : 1)
  effect(s, "Speed", !stuck && active && (boosted || FAST_ROLES[s.role]) ? CFG.oniSpeedLevel : 0)
  opt(s, "airAccScale", active && !stuck ? CFG.airControl : 1)
  const a = effect(s, "Slowness", slowed ? 1 : 0)
  const b = effect(s, "Invisible", invis ? 1 : 0)
  if (a || b) applyLook(s)
}
function effect(s, name, level) {
  if ((s.move[name] || 0) === level) return false
  s.move[name] = level
  if (level) call("applyEffect", s.id, name, null, { inbuiltLevel: level })
  else call("removeEffect", s.id, name)
  return true
}
function holdAt(s, pos, untilLoaded) {
  s.hold = { pos, untilLoaded: !!untilLoaded, since: now() }
  teleport(s, pos)
  syncMove(s)
}
function release(s) { s.hold = null; syncMove(s) }

function keepHold(s) {
  const h = s.hold
  if (h.untilLoaded && now() - h.since > 500) {
    const f = [fl(h.pos[0]), fl(h.pos[1]) - 1, fl(h.pos[2])]
    if (call("isBlockInLoadedChunk", ...f)) return call("getBlock", ...f) !== "Air" ? release(s) : rooms.length ? undefined : mapLost()   // 試合中なら、読み込みの遅れとみなして待つ
  }
  if (dist3(s.pos, h.pos) > 0.4) {
    call("setPosition", s.id, h.pos[0], h.pos[1], h.pos[2])
    call("setVelocity", s.id, 0, 0, 0)
  }
}
// 氷漬け: 落下はするが、横には動けない
function keepFrozen(s) {
  if (Math.abs(s.pos[0] - s.anchor[0]) + Math.abs(s.pos[2] - s.anchor[2]) < 0.5) return
  call("setPosition", s.id, s.anchor[0], s.pos[1], s.anchor[2])
  call("setVelocity", s.id, 0, 0, 0)
}

function teleport(s, p) {
  if (s.dummy) return moveDummy(s, p)
  s.flingId++
  s.glideUntil = s.hookUntil = 0
  s.flungAt = now()
  s.pos = p.slice()
  s.prev = null
  if (s.role === "frozen") s.anchor = p.slice()
  call("preventFallDamageNextGrounding", s.id)
  call("setPosition", s.id, p[0], p[1], p[2])
}
// 速度を与えて飛ばす。keep 回だけ打ち直し、glide ミリ秒は空気抵抗を切って、途中で失速しないようにする
function fling(s, v, keep, glide, hurt) {
  if (s.dummy) { s.vel = v.slice(); s.homeAt = now() + 3000; return }
  const id = ++s.flingId
  s.hookUntil = 0
  s.flungAt = now()
  s.glideUntil = now() + (glide || 300)
  opt(s, "airFrictionScale", 0)
  if (!hurt) call("preventFallDamageNextGrounding", s.id)
  call("setVelocity", s.id, v[0], v[1], v[2])
  for (let i = 1; i <= (keep || 0); i++) {
    laterFor(s, i * 50, () => {
      if (s.flingId === id && playing(s) && s.role !== "frozen") call("setVelocity", s.id, v[0], v[1] - CFG.gravity * i * 0.05, v[2])
    })
  }
}

function freeze(s) {
  s.anchor = s.pos.slice()
  s.frozenAt = now()
  s.flingId++
  s.boostUntil = s.invisUntil = s.slowUntil = s.burnUntil = s.ball = s.ballUntil = 0
  setRole(s, "frozen")
  call("setVelocity", s.id, 0, 0, 0)
  syncMove(s)
}
function unfreeze(s) {
  s.anchor = null
  setRole(s, "runner")
  syncMove(s)
}

// ----------------------------------------------------------------------------
// 9. 能力
// ----------------------------------------------------------------------------
// アイテムで使う能力 (右クリック・R と F キー・画面のボタン)
function useItem(s, slot) {
  const t = now()
  const held = t - s.lastAlt < 220   // 押しっぱなし・二重の通知
  s.lastAlt = t
  if (!playing(s) || s.hold || s.role === "frozen" || iced(s)) return
  // フックで飛んでいる途中にもう一度使うと、糸を切って上へ跳ねる
  if (slot === "main" && t < s.hookUntil) {
    if (!held) releaseHook(s)
    return
  }
  if (t < s.cd[slot]) {
    if (held) return
    if (s.cd[slot] - t <= CFG.bufferMs) { s.buffer = slot; return }   // 先行入力: 使えるようになった瞬間に発動
    coolingMsg(s, slot)
    return
  }
  s.buffer = ""
  fire(s, slot, held)
}
function coolingMsg(s, slot) {
  if (now() - s.cdMsgAt < 400) return
  s.cdMsgAt = now()
  small(s, KITS[s.mKit][slot].name + "  あと " + ((s.cd[slot] - now()) / 1000).toFixed(1) + "秒", COL.gray)
  sound(s, "uiClick", 0.3, 0.7)
}
// 能力を実行する。使えなかったら false
function fire(s, slot, quiet) {
  const t = now()
  const a = KITS[s.mKit][slot]
  s.lookDir = look(s)
  s.pos = call("getPosition", s.id) || s.pos
  const ok = a.use(s, s.lookDir)
  if (ok !== true) {
    if (!quiet && ok) { small(s, ok, COL.gray); sound(s, "uiClick", 0.3, 0.7) }
    return false
  }
  if (slot === "main") s.surgeUntil = t + CFG.surgeMs
  if (!a.cd) { comboUp(s, a.name); return true }
  s.cd[slot] = t + a.cd
  s.cooling[slot] = true
  giveItem(s, slot)
  if (slot === "main" || !byItem(KITS[s.mKit])) call("initiateMiddleScreenBar", s.id, a.cd)
  comboUp(s, a.name)   // 待ち時間を付けた後に数える (5 コンボ目なら、いま使った能力もすぐ戻る)
  return true
}
// アイテム型は 1 番が通常能力で 2 番がスキル。常時型は 1 番がスキル
function giveItem(s, slot) {
  const k = KITS[s.mKit]
  const cooling = s.cooling[slot]
  call("setItemSlot", s.id, slot === "sub" && byItem(k) ? 1 : 0, k[slot].item, null, {
    customDisplayName: k[slot].name + (k[slot].trick ? " 次: " + trickOf(s, slot).name : ""), customDescription: "右クリック: " + k[slot].text + (byItem(k) ? "" : "\n空中でジャンプ: " + k.main.text),
    customAttributes: { bar: { fraction: cooling ? 0.05 : 1, colour: cooling ? COL.red : COL.green } },
  })
}

// --- 空中ジャンプで出る移動技 (常時型の通常能力と、クロノの二段ジャンプ) ---
function canMove(s) {
  const t = now()
  if (s.role === "frozen" || s.hold || iced(s)) return false
  if (t - s.ballAt < 250) return false                   // 跳ね返った直後のジャンプで、勢いを消さない
  if (t < s.hookUntil) return true                       // フックの切り離し
  if (byItem(KITS[s.mKit])) return !!KITS[s.mKit].double && s.airMoves < 1
  if (s.wall && t - s.kickAt > 180) return true          // 壁キックは何度でも
  return s.airMoves < KITS[s.mKit].main.air
}
// 足が地面に着いているか (ジャンプした瞬間の判定用)
function onGround(s) {
  const p = call("getPosition", s.id) || s.pos
  for (const dx of [-0.29, 0.29]) for (const dz of [-0.29, 0.29]) {
    // 足の高さにもブロックがある列は、床ではなく密着している壁
    if (solid(p[0] + dx, p[1] - 0.25, p[2] + dz) && !solid(p[0] + dx, p[1] + 0.3, p[2] + dz)) return true
  }
  return false
}
// 使える間だけ空中ジャンプを 1 回分許可する。使えないときに普通の空中ジャンプが出ないようにするため
const allowJump = (s) => opt(s, "airJumpCount", s.airUsed + (canMove(s) ? 1 : 0))
function tickAir(s) {
  const t = now()
  const st = call("getBlockCoordinatesPlayerStandingOn", s.id)
  // 上に 2 段以上続く列は、足場ではなく密着している壁
  if (st && st.some((b) => !solid(b[0], b[1] + 1, b[2]) || !solid(b[0], b[1] + 2, b[2]))) {
    if (s.dive) diveLand(s)
    if (s.ball || s.ballUntil > t) ballLand(s)
    if (s.airTicks >= 6) s.landedAt = t
    const f = t - s.flungAt < 250 ? { floatUntil: s.floatUntil } : null   // 地上から飛び立った直後は、まだ立っていると返ることがある
    Object.assign(s, freshAir(), f, f && { flungAt: s.flungAt })
    return allowJump(s)
  }
  if (t < s.floatUntil && s.floatId === s.flingId && s.role !== "frozen" && !s.hold && tickN % 2 === 0) glideStep(s)
  s.airTicks++
  if (s.mKit === "ninja" && tickN % 2 === 0) {
    if (tickN % 4 === 0) s.lookDir = look(s)
    const n = findWall(s)
    if (n) { s.wall = n; s.wallAt = t } else if (t - s.wallAt > 300) s.wall = null   // 離れた直後も少しだけ受け付ける
  }
  // 空中ジャンプの通知が来なかったときの予備: 空中で急に上向きの速度が付いたら、ジャンプしたとみなす
  const v = call("getVelocity", s.id)
  const y = v ? v[1] : 0
  // ニンジャは壁から壁へすぐ跳ぶので、壁キックの勢い (13.5) と見分けたうえで早めに受け付ける
  const kick = s.mKit === "ninja" && y < 11.8
  const wait = kick ? 100 : 300
  if (s.airTicks > 3 && y - s.velY > (kick ? 2.5 : 4) && y > CFG.jumpPower * 0.6 && t - s.flungAt > wait && t - s.jumpedAt > wait && !onGround(s)) airJump(s)
  s.velY = y
  allowJump(s)
}
function onJump(s) {
  if (!playing(s) || s.hold || s.role === "frozen" || iced(s)) return
  // 通知が少し遅れて届き、もう足が離れていることがある。離れた直後の最初のジャンプは、地面からのジャンプとして扱う
  if (now() - s.ballAt < 250) return
  const first = s.airTicks <= 2 && !s.offGround
  if (first || onGround(s)) {
    // 着地を見る前に次のジャンプが届くこともあるので、長く空中にいた直後も着地の瞬間とみなす
    const just = s.airTicks >= 6 || now() - s.landedAt < 250
    Object.assign(s, freshAir(), { offGround: true, landedAt: 0 })
    groundJump(s, just)
    allowJump(s)
  } else if (now() - s.jumpedAt > 60) airJump(s)
}
const COMBO_HELP = "コンボ: 走りながらしゃがむとスライディング、滑っている間にジャンプで大ジャンプ、着地した瞬間のジャンプで加速。違う技を3秒以内につなぐほど速くなり、5コンボごとに能力がすぐ使えます。"
// --- コンボ: 全 Kit 共通。技をつなぐほど足が速くなり、音が上がっていく ---
const COMBO_NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19]   // 半音の数。耳に痛くない高さで止める
function comboUp(s, label, n) {
  const t = now()
  if (s.dummy || !playing(s)) return
  if (s.comboUntil < t) s.combo = 0
  s.comboSame = label === s.comboLast ? s.comboSame + 1 : 0
  s.comboLast = label
  // 同じ技の繰り返しで増えるのは 3 まで、時間が延びるのは 4 回まで。別の技をはさむとまた増える
  if (s.comboSame < 4) s.comboUntil = t + CFG.comboMs
  if (s.combo < 3 || s.comboSame < 2) {
    const before = s.combo
    s.combo += n || 1
    s.comboBest = Math.max(s.comboBest, s.combo)
    sound(s, "harp_pling", 0.4, 0.7 * Math.pow(2, COMBO_NOTES[Math.min(s.combo, COMBO_NOTES.length) - 1] / 12))
    if (Math.floor(s.combo / 5) > Math.floor(before / 5)) comboBonus(s)
  }
  if (s.combo >= 4 && s.invisUntil < t && (!s.trail || s.trail.until < t + 300)) trail(s, 1200, "glint", s.combo >= 8 ? [255, 215, 90] : [120, 230, 255], 0.4)
  comboHud(s)
}
// 5 コンボごとのごほうび: 能力がすぐ使える
function comboBonus(s) {
  refund(s)
  big(s, s.combo + " COMBO!", s.combo >= 10 ? COL.gold : COL.green, 44, 900)
  ring(s.pos, 1.1, s.combo >= 10 ? [255, 215, 90] : [120, 255, 180], "glint", 0.5)
  shake(s, 0.12, 120)
  sound(s, "exp_levelup", 0.45, 1.1)
}
function comboHud(s) {
  const n = s.combo > 1 ? Math.ceil((s.comboUntil - now()) / CFG.comboMs * 10) : 0
  const c = s.combo >= 10 ? COL.gold : s.combo >= 5 ? COL.green : COL.white
  opt(s, "middleTextLower", n > 0 ? [txt(s.combo + " COMBO", c, 24 + Math.min(s.combo, 10), true), txt("  " + s.comboLast + "\n", COL.gray, 16), txt("■".repeat(n), c, 10), txt("■".repeat(10 - n), COL.dark, 10)] : "")
}
function tickCombo(s) {
  if (s.combo && (s.comboUntil < now() || s.role === "frozen")) {
    s.combo = 0
    s.comboLast = ""
    comboHud(s)
  } else if (s.combo > 1 && tickN % 4 === 0) comboHud(s)
}
// 走りながらしゃがむとスライディング。空中でしゃがんだまま着地してもよい
function tickSlide(s) {
  const down = call("isPlayerCrouching", s.id) === true
  if (!down) { s.crouched = false; return }
  if (s.crouched || s.airTicks > 0 || s.hold || s.role === "frozen" || iced(s) || now() - s.slideAt < 1000) return
  s.crouched = true
  const v = call("getVelocity", s.id) || [0, 0, 0]
  if (Math.sqrt(v[0] * v[0] + v[2] * v[2]) < 5) return
  s.slideAt = now()
  s.slideDir = flat(v)
  const k = CFG.slideSpeed
  fling(s, [s.slideDir[0] * k, 0, s.slideDir[2] * k], 6, 350)
  trail(s, 450, "generic_2", [210, 215, 225], 0.5)
  soundAt(s.pos, "drumSwish1", 0.4, 1.2)
  comboUp(s, "スライディング")
}
// 地面からのジャンプ。滑っている間なら大きく跳び、着地した瞬間なら勢いが続く
function groundJump(s, just) {
  const t = now()
  if (s.slideDir && t - s.slideAt < 700) {
    const d = s.slideDir
    s.slideDir = null
    fling(s, [d[0] * CFG.slideSpeed, 11.5, d[2] * CFG.slideSpeed], 1, 450)
    ring(s.pos, 0.8, [220, 235, 255], "glint", 0.45)
    soundAt(s.pos, "sweep6", 0.5, 1.4)
    return comboUp(s, "スライドジャンプ")
  }
  const v = just && call("getVelocity", s.id)
  if (!v || Math.sqrt(v[0] * v[0] + v[2] * v[2]) < 4) return
  s.surgeUntil = Math.max(s.surgeUntil, t + 700)
  burst(s.pos, "glint", 8, [255, 255, 255], { r: 0.5, h: 0.2, power: 3, size: 0.35, life: 0.4 })
  comboUp(s, "ジャストジャンプ")
}
// 追う側に 2.6 ブロックまで迫られてから逃げ切ると、コンボが 2 増える
const DODGES = { runner: "oni", alive: "bomb", crown: "chaser" }
function tickDodge() {
  const t = now()
  for (const s of players()) {
    if (!DODGES[s.role]) { s.dangerAt = 0; continue }
    const near = withRole(DODGES[s.role]).reduce((m, o) => (iced(o) ? m : Math.min(m, dist3(o.pos, s.pos))), 99)
    if (near < 2.6 && s.safeUntil < t) s.dangerAt = t
    else if (s.dangerAt && t - s.dangerAt > 1500) s.dangerAt = 0
    else if (s.dangerAt && near > 4.5) {
      s.dangerAt = 0
      if (t - s.dodgedAt < 3000) continue
      s.dodgedAt = t
      small(s, "ギリギリ回避!", COL.gold)
      comboUp(s, "ギリギリ回避", 2)
    }
  }
}
function airJump(s) {
  s.airUsed++
  s.jumpedAt = now()
  if (canMove(s)) moveTech(s)
  allowJump(s)
}
function moveTech(s) {
  if (now() < s.hookUntil) return releaseHook(s)
  s.airMoves++
  if (KITS[s.mKit].double) return doubleJump(s)
  fire(s, "main", false)
}
function doubleJump(s) {
  const v = call("getVelocity", s.id) || [0, 0, 0]
  fling(s, [v[0] * 1.1, 11, v[2] * 1.1], 0, 400)
  ring(s.pos, 0.7, [255, 215, 90], "glint", 0.45)
  soundAt(s.pos, "drumSwish1", 0.6, 1.5)
  comboUp(s, "二段ジャンプ")
}
// R キー・画面のボタン
function moveButton(s) {
  if (byItem(KITS[s.mKit])) return useItem(s, "main")
  if (!playing(s) || s.hold || s.role === "frozen" || iced(s)) return
  if (onGround(s)) return small(s, "空中でもう一度ジャンプ!", COL.gray)
  if (canMove(s)) moveTech(s)
  allowJump(s)
}
// 能力まわりの毎 tick の処理 (試合と練習部屋で共通)
function tickKit(s) {
  checkCooldowns(s)
  if (!playing(s)) return
  tickTrail(s)
  if (tickN % 4 === 0) aimHint(s)
  tickAir(s)
  if (tickN % 2 === 0) tickSlide(s)
  tickCombo(s)
  if (s.burnUntil > now()) leaveFire(s)
  if (s.mKit === "chrono" && tickN % 5 === 0) {
    s.hist.push({ t: now(), p: s.pos.slice() })
    while (s.hist.length > 16) s.hist.shift()
  }
}
function checkCooldowns(s) {
  for (const slot of ["main", "sub"]) {
    if (!s.cooling[slot] || now() < s.cd[slot]) continue
    s.cooling[slot] = false
    giveItem(s, slot)
    sound(s, slot === "main" ? "uiClick" : "harp_pling", 0.35, 1.5)
    if (s.buffer === slot && s.role !== "frozen") { s.buffer = ""; fire(s, slot, true) }
    if (!playing(s)) return
  }
}

// 味方かどうか。爆弾鬼ごっこと王冠争奪戦は全員が敵
function allied(a, b) {
  if (a === b) return true
  if (a.practice) return !b.dummy
  if (!a.room || (a.room.mode !== "infection" && a.room.mode !== "freeze_tag")) return false
  return (a.role === "oni") === (b.role === "oni")
}
const around = (s, r, test) => targets(s).filter((o) => o !== s && o.role !== "frozen" && dist3(o.pos, s.pos) <= r && test(o))
const foes = (s, r) => around(s, r, (o) => !allied(s, o) && o.safeUntil < now())

// --- スパイダー ---
const eyeOf = (s) => [s.pos[0], s.pos[1] + 1.5, s.pos[2]]
// まっすぐ届かなければ、少しずらした向きも試す (狙いの補助)
function findHook(s, d) {
  const eye = eyeOf(s)
  const k = CFG.hookAssist
  const side = [-d[2] * k, 0, d[0] * k]
  for (const o of [[0, 0, 0], [0, k, 0], [0, -k, 0], side, [-side[0], 0, -side[2]]]) {
    const v = [d[0] + o[0], d[1] + o[1], d[2] + o[2]]
    const n = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    const hit = rayBlock(eye, v.map((x) => x / n), 22)
    if (hit) return hit
  }
  return null
}
// 照準の横に、壁キックできるか・フックが届くか・スワップや落雷の相手が誰かを出す
function aimHint(s) {
  const slot = { spider: "main", ninja: "main", teleporter: "sub", magnet: "main", thunder: "sub" }[s.mKit]
  if (!slot) return
  let hint = ""
  if (s.role !== "frozen" && !s.hold) {
    if (s.mKit === "ninja") { if (s.wall && s.airTicks > 2) hint = [txt("[ 壁キック ]", COL.purple, 16, true)] } else if (s.mKit === "spider") { if (s.cd.main <= now() && findHook(s, look(s))) hint = [txt("[ フック ]", COL.green, 16, true)] } else if (s.cd[slot] <= now()) {
      const o = findSwap(s, look(s))
      if (o && !(slot === "sub" && s.mKit === "thunder" && allied(s, o))) hint = [txt("[ " + o.name.slice(0, 16) + " ]", COL.purple, 16, true)]
    }
  }
  opt(s, "crosshairText", hint)
}
function releaseHook(s) {
  const v = call("getVelocity", s.id) || [0, 0, 0]
  fling(s, [v[0], Math.max(v[1], 0) * 0.5 + 11, v[2]], 0, 450)
  ring(s.pos, 0.6, [255, 255, 255], "glint")
  soundAt(s.pos, "sweep6", 0.7, 1.6)
}
function useHook(s, d) {
  const eye = eyeOf(s)
  const hit = findHook(s, d)
  if (!hit) return "フックが届かない"
  let goal = [hit.pos[0] + hit.face[0] * 0.7, hit.pos[1] - 0.5, hit.pos[2] + hit.face[2] * 0.7]
  let ledge = false
  if (hit.face[1] > 0) goal = [hit.pos[0], hit.y + 1.4, hit.pos[2]]
  else if (hit.face[1] < 0) goal[1] = hit.y - 2.1
  else {
    // 縁の近くに当たったら、その上に着地させる
    for (let k = 0; k <= 2 && !ledge; k++) {
      const top = [hit.x + 0.5, hit.y + k + 2.1, hit.z + 0.5]
      if (inArena(top, 0, zoneOf(s)) && !solid(hit.x, hit.y + k + 1, hit.z) && !solid(hit.x, hit.y + k + 2, hit.z)) { goal = top; ledge = true }
    }
  }
  const aim = (left) => {
    const g = CFG.gravity
    return [(goal[0] - s.pos[0]) / left, (goal[1] - s.pos[1]) / left + 0.5 * g * left, (goal[2] - s.pos[2]) / left]
  }
  const from = s.pos.slice()
  const time = clamp(dist3(from, goal) / 34, 0.26, 0.7)
  const v = aim(time)
  fling(s, v, 1, time * 1000)
  s.hookUntil = now() + time * 1000
  const id = s.flingId
  const mine = () => P[s.id] === s && s.flingId === id && playing(s) && s.role !== "frozen"
  // 途中で予定の軌道から大きく外れていたら、残り時間で狙い直す
  laterFor(s, time * 500, () => {
    if (!mine()) return
    const t = time / 2
    const plan = [from[0] + v[0] * t, from[1] + v[1] * t - 0.5 * CFG.gravity * t * t, from[2] + v[2] * t]
    if (dist3(plan, s.pos) > 2.5) { const w = aim(Math.max(0.25, t)); call("setVelocity", s.id, w[0], w[1], w[2]) }
  })
  // 縁に着いたら勢いを落として乗りやすくする。手前で止まっていたら、上へ乗り上げさせる
  const f = flat([goal[0] - from[0], 0, goal[2] - from[2]])
  if (ledge) laterFor(s, time * 1000, () => {
    if (!mine()) return
    const short = (goal[0] - s.pos[0]) * f[0] + (goal[2] - s.pos[2]) * f[2]
    if (short < 0.8) call("setVelocity", s.id, v[0] * 0.35, clamp(v[1] - CFG.gravity * time, -4, 5), v[2] * 0.35)
    else if (short < 3.5 && Math.abs(s.pos[1] - goal[1]) < 3) call("setVelocity", s.id, f[0] * 6, clamp((goal[1] - s.pos[1]) * 4, 5, 11), f[2] * 6)
  })

  // 見た目: 刺さった場所とプレイヤーを線でつなぎ、軌跡に光を置く
  const rope = call("attemptCreateMeshEntity", "Box", { width: 0.5, height: 0.5, depth: 0.5, diffuseColor: [255, 90, 90], emissiveColor: [255, 60, 60], lineToEId: s.id }, "")
  if (rope) {
    call("setPosition", rope, hit.pos[0], hit.pos[1], hit.pos[2])
    later(time * 1000 + 100, () => call("deleteMeshEntity", rope))
  }
  for (let i = 1; i <= 8; i++) {
    const k = i / 8
    burst([eye[0] + (hit.pos[0] - eye[0]) * k, eye[1] + (hit.pos[1] - eye[1]) * k, eye[2] + (hit.pos[2] - eye[2]) * k], "glint", 5, [255, 170, 170], { r: 0.15, power: 1, size: 0.4 })
  }
  preset("redFirecrackerSmall", hit.pos)
  burst(hit.pos, "square_particle", 24, [255, 255, 255], { power: 6, size: 0.25 })
  ring(s.pos, 0.7, [255, 120, 120], "glint")
  trail(s, time * 1000 + 200, "glint", [255, 110, 110], 0.45)
  soundAt(s.pos, "bow", 0.8, 1.3)
  soundAt(hit.pos, "rpgMetalClick", 0.7, 1)
  return true
}
function useWeb(s) {
  const list = foes(s, 6)
  if (!list.length) return "近くに敵がいない"
  for (let i = 0; i < 3; i++) laterFor(s, i * 90, () => ring(s.pos, 1.5 + i * 2, [245, 245, 255], "square_particle", 0.35))
  burst([s.pos[0], s.pos[1] + 0.8, s.pos[2]], "square_particle", 80, [240, 240, 240], { r: 1, power: 14, size: 0.3, life: 0.6 })
  preset("whiteFirecrackerLarge", s.pos)
  soundAt(s.pos, "cryptWhoosh", 0.9, 1.3)
  for (const o of list) {
    slow(o, 0.3, 2500, "Cobweb")
    burst(o.pos, "square_particle", 40, [250, 250, 250], { r: 0.7, h: 2, power: 1, size: 0.3, life: 1.6 })
    shake(o, 0.4, 250)
    big(o, "クモの巣!", COL.white, 36)
  }
  big(s, list.length + "人を捕らえた!", COL.white, 32)
  return true
}

// --- ランナー ---
function useDash(s, d) {
  const y = clamp(d[1], -0.3, 0.8)
  const h = Math.sqrt(1 - y * y)
  const f = flat(d)
  fling(s, [f[0] * h * 26, y * 16 + 5, f[2] * h * 26], 2, 400)
  burst([s.pos[0], s.pos[1] + 0.8, s.pos[2]], "z-particle", 36, [120, 255, 170], { r: 0.5, power: 8, size: 0.45, dir1: [-f[0] - 0.4, 0, -f[2] - 0.4], dir2: [-f[0] + 0.4, 0.5, -f[2] + 0.4] })
  ring(s.pos, 0.8, [140, 255, 190], "glint")
  preset("speedOuter", s.pos)
  preset("limeFirecrackerSmall", s.pos)
  trail(s, 550, "z-particle", [110, 255, 160], 0.5)
  shake(s, 0.15, 120)
  soundAt(s.pos, "sweep6", 0.8, 1.2)
  return true
}
function useOverdrive(s) {
  boost(s, 1.55, 4000)
  big(s, "オーバードライブ!", COL.green, 40)
  beam(s.pos, [120, 255, 160], 50)
  ring(s.pos, 1.2, [120, 255, 160], "glint", 0.6)
  preset("limeFirecrackerLarge", s.pos)
  trail(s, 4000, "z-particle", [90, 255, 140], 0.55)
  for (let i = 0; i < 8; i++) laterFor(s, i * 500, () => { if (playing(s)) preset("speedInner", s.pos) })
  shake(s, 0.3, 250)
  soundAt(s.pos, "futureStrangePulse", 0.8, 1.4)
  soundAt(s.pos, "zapAccent2", 0.6, 1.3)
  return true
}

// --- ジャンパー ---
function useHop(s, d) {
  const f = flat(d)
  fling(s, [f[0] * 15, 11, f[2] * 15], 1, 450)
  preset("jumpBoostOuter", s.pos)
  ring(s.pos, 0.7, [150, 255, 120], "bubble")
  burst(s.pos, "arrow", 14, [150, 255, 120], { r: 0.6, power: 5, size: 0.4, dir1: [-0.2, 0.8, -0.2], dir2: [0.2, 1.4, 0.2] })
  trail(s, 450, "bubble", [150, 255, 120])
  soundAt(s.pos, "drumSwish1", 0.8, 1.4)
  return true
}
function useSuperJump(s, d) {
  const f = flat(d)
  const k = clamp(1 - d[1], 0, 1) * 7   // 真上を見ていれば真上、前を見ていれば斜め前
  fling(s, [f[0] * k * 1.6, 23, f[2] * k * 1.6], 1, 900)
  preset("jumpBoostInner", s.pos)
  preset("limeFirecrackerLarge", s.pos)
  preset("stomp", s.pos, 1.2)
  ring(s.pos, 0.8, [150, 255, 120], "glint", 0.6)
  laterFor(s, 100, () => ring(s.pos, 1.6, [200, 255, 170], "glint", 0.5))
  beam(s.pos, [150, 255, 120], 70, 5)
  trail(s, 1100, "arrow", [170, 255, 130], 0.5)
  shake(s, 0.4, 250)
  soundAt(s.pos, "bigDrumSwish1", 0.9, 1.2)
  return true
}

// --- ニンジャ ---
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
// 前後左右 1.5 ブロック以内の壁を探し、跳ね返る向きを返す
function findWall(s) {
  let best = null
  let score = 9
  for (const [dx, dz] of SIDES) {
    let last = ""
    for (const d of [0.5, 0.85, 1.2, 1.5]) {
      const x = s.pos[0] + dx * d, z = s.pos[2] + dz * d
      const cell = fl(x) + "," + fl(z)
      if (cell === last) continue
      last = cell
      if (!solid(x, s.pos[1] + 0.3, z) && !solid(x, s.pos[1] + 1.3, z)) continue
      const v = d - 0.3 * (s.lookDir[0] * dx + s.lookDir[2] * dz)   // 両側が壁なら、見ている側を優先
      if (v < score) { score = v; best = [-dx, -dz] }
      break
    }
  }
  return best
}
function wallKick(s, n) {
  const f = flat(s.lookDir)
  const along = f[0] * n[0] + f[2] * n[1]
  const tx = f[0] - n[0] * along, tz = f[2] - n[1] * along   // 壁に沿った向きの勢いは残す
  s.kickAt = now()
  s.airMoves = 0   // 壁を蹴ると、ステップがもう一度使える
  s.wall = null
  fling(s, [n[0] * 12.5 + tx * 11, 13.5, n[1] * 12.5 + tz * 11], 1, 450)
  burst([s.pos[0] - n[0] * 0.5, s.pos[1] + 0.3, s.pos[2] - n[1] * 0.5], "generic_2", 26, [200, 160, 255], { power: 6, size: 0.4 })
  ring([s.pos[0] - n[0] * 0.5, s.pos[1] + 0.2, s.pos[2] - n[1] * 0.5], 0.5, [210, 170, 255], "glint")
  trail(s, 450, "soul_0", [180, 120, 255])
  soundAt(s.pos, "drumSwish2", 0.8, 1.3)
}
function useStep(s, d) {
  const n = findWall(s) || s.wall
  if (n && now() - s.kickAt > 180) { wallKick(s, n); return true }
  const f = flat(d)
  fling(s, [f[0] * 24, 4, f[2] * 24], 2, 350)
  ghost(s.pos, 450)
  const from = s.pos.slice()
  laterFor(s, 100, () => { if (dist3(from, s.pos) > 1) ghost(s.pos, 400) })
  burst([s.pos[0], s.pos[1] + 0.8, s.pos[2]], "generic_2", 30, [120, 80, 170], { r: 0.4, h: 1.2, power: 3, size: 0.5 })
  trail(s, 400, "soul_0", [150, 90, 230])
  soundAt(s.pos, "rpgCloth1", 0.8, 1.2)
  return true
}
function useSmoke(s) {
  s.invisUntil = now() + 3000
  boost(s, 1.3, 3000)
  const from = s.pos.slice()
  for (let i = 0; i < 3; i++) later(i * 180, () => burst([from[0], from[1] + 0.6, from[2]], "generic_2", 60, i % 2 ? [120, 90, 150] : [90, 90, 100], { r: 0.8 + i * 0.6, h: 1.6, power: 4, size: 1.6, life: 1.8 }))
  ghost(from, 900)   // 煙の中に残像を残して、逃げた方向を隠す
  preset("purpleFirecrackerSmall", from)
  soundAt(s.pos, "extinguisherSpray", 0.7, 1.2)
  big(s, "透明化!", COL.purple, 36)
  return true
}
// --- フロスト ---
const nearCell = (o, c) => Math.abs(o.pos[0] - c[0] - 0.5) < 0.85 && Math.abs(o.pos[2] - c[2] - 0.5) < 0.85 && o.pos[1] > c[1] - 1.9 && o.pos[1] < c[1] + 0.98
// 人のいないマスだけに、しばらくすると消えるブロックを置く。1 つも置けなければ false
function placeSolid(s, cells, block, ms) {
  const free = cells.filter((c, i) => cells.findIndex((e) => e.join() === c.join()) === i && isAir(...c) && inArena([c[0] + 0.5, c[1], c[2] + 0.5], 0.3, zoneOf(s)) && !targets(s).concat(s).some((o) => nearCell(o, c)))
  if (free.length) placeTemp(free, block, ms, { kind: "wall", practice: s.practice })
  return free.length > 0
}
function useBridge(s, d) {
  const f = flat(d)
  const ground = onGround(s)
  const y = ground ? fl(s.pos[1] + 0.05) : fl(s.pos[1]) - 1
  const cells = []
  for (let i = 0; i < 13; i++) for (const w of [-0.5, 0.5]) {
    const k = i + (ground ? 1.3 : 0)
    cells.push([fl(s.pos[0] + f[0] * k - f[2] * w), y + (ground ? fl(i / 2) : 0), fl(s.pos[2] + f[2] * k + f[0] * w)])
  }
  if (!placeSolid(s, cells, "Ice", 4000)) return "ここには置けない"
  boost(s, 1.5, 3500)
  for (const i of [2, 9, 16, 24]) burst([cells[i][0] + 0.5, cells[i][1] + 1.1, cells[i][2] + 0.5], "square_particle", 16, [190, 235, 255], { r: 0.8, power: 2, size: 0.3 })
  trail(s, 3500, "glint", [180, 235, 255], 0.5)
  soundAt(s.pos, "glass1", 0.6, 1.3)
  return true
}
function useFrostWave(s, d) {
  const f = flat(d)
  const list = foes(s, 14).filter((o) => {
    const v = flat([o.pos[0] - s.pos[0], 0, o.pos[2] - s.pos[2]])
    return v[0] * f[0] + v[2] * f[2] > 0.6
  })
  if (!list.length) return "前に敵がいない"
  const from = s.pos.slice()
  for (let i = 1; i <= 7; i++) later(i * 45, () => burst([from[0] + f[0] * i * 2, from[1] + 0.6, from[2] + f[2] * i * 2], "square_particle", 26, [190, 235, 255], { r: i * 0.6, h: 1.2, power: 3, size: 0.4 }))
  soundAt(from, "snow1", 1, 0.8)
  soundAt(from, "glass2", 0.6, 1)
  for (const o of list) {
    slow(o, 0.2, 3500, "Snow")
    ring(o.pos, 0.7, [190, 235, 255], "glint")
    big(o, "凍えて動きにくい!", COL.ice, 36)
  }
  big(s, list.length + "人を凍えさせた!", COL.ice, 32)
  return true
}

// --- ガーディアン ---
function useWall(s, d) {
  const alongX = Math.abs(d[0]) > Math.abs(d[2])
  const x = fl(s.pos[0]) + (alongX ? (d[0] > 0 ? 2 : -2) : 0), z = fl(s.pos[2]) + (alongX ? 0 : d[2] > 0 ? 2 : -2), y = fl(s.pos[1] + 0.05)
  const cells = []
  for (let w = -2; w <= 2; w++) for (let h = 0; h < 4; h++) cells.push([x + (alongX ? 0 : w), y + h, z + (alongX ? w : 0)])
  if (!placeSolid(s, cells, "Light Blue Glass", 4500)) return "ここには置けない"
  burst([x + 0.5, y + 2, z + 0.5], "square_particle", 60, [120, 200, 255], { r: 2.2, h: 1, power: 3, size: 0.35 })
  soundAt([x, y, z], "stone1", 0.9, 0.9)
  return true
}
function useBarrier(s) {
  s.safeUntil = Math.max(s.safeUntil, now() + 3500)
  boost(s, 1.35, 3500)
  big(s, "バリア!", COL.blue, 40)
  for (let i = 0; i < 14; i++) laterFor(s, i * 250, () => { if (playing(s)) ring(s.pos, 0.9, [110, 200, 255], "glint", 0.5) })
  beam(s.pos, [110, 200, 255], 40)
  soundAt(s.pos, "magicAccent2", 0.7, 1.1)
  return true
}

// --- マグネット ---
function useMagnetDash(s, d) {
  const o = findSwap(s, d)
  if (!o) return "視線の先に相手がいない"
  const time = clamp(dist3(s.pos, o.pos) / 38, 0.25, 0.7)
  const v = [0, 1, 2].map((i) => (o.pos[i] - s.pos[i]) / time + (i === 1 ? 0.5 * CFG.gravity * time : 0))
  fling(s, v, 1, time * 1000)
  boost(s, 1.45, 2500)
  trail(s, 2500, "glint", [255, 90, 140], 0.5)
  ring(s.pos, 0.8, [255, 90, 140], "glint")
  ring(o.pos, 0.8, [255, 90, 140], "glint")
  soundAt(s.pos, "sweep6", 0.8, 0.9)
  return true
}
function useField(s) {
  const list = foes(s, 13)
  if (!list.length) return "近くに敵がいない"
  const pull = s.practice || s.role === "oni" || s.role === "bomb" || s.role === "chaser"
  const from = s.pos.slice()
  for (let i = 0; i < 4; i++) later(i * 70, () => ring(from, pull ? 12 - i * 3 : 1 + i * 3, [255, 90, 140], "glint", 0.6))
  soundAt(from, "futureStrangePulse", 0.7, 0.8)
  for (const o of list) {
    const v = flat([o.pos[0] - from[0], 0, o.pos[2] - from[2]])
    const k = pull ? -clamp(dist3(o.pos, from) * 2.2, 5, 24) : 24
    fling(o, [v[0] * k, 8, v[2] * k], 1, 400, true)
    slow(o, 0.5, 1500)
    trail(o, 500, "glint", [255, 90, 140], 0.5)
    big(o, pull ? "引き寄せられた!" : "押し返された!", COL.red, 36)
  }
  big(s, list.length + "人を" + (pull ? "引き寄せた!" : "押し返した!"), COL.red, 32)
  return true
}

// --- グライダー ---
function useGlide(s, d) {
  const f = flat(d)
  fling(s, [f[0] * 21, onGround(s) ? 17 : 10, f[2] * 21], 1, 4000)   // 地上からは高く飛び立つ
  s.floatId = s.flingId   // ほかの力で飛ばされたら滑空をやめる
  s.floatUntil = now() + 4000
  ring(s.pos, 0.9, [235, 245, 255], "glint", 0.5)
  trail(s, 4000, "glint", [225, 240, 255], 0.5)
  soundAt(s.pos, "drumSwish1", 0.7, 0.9)
  return true
}
// 落ち始めたら、ゆっくり下りながら見ている向きへ進める
function glideStep(s) {
  const v = call("getVelocity", s.id)
  if (!v || v[1] > -1.5) return
  const f = flat(look(s))
  call("setVelocity", s.id, f[0] * 20, -1.5, f[2] * 20)
  call("preventFallDamageNextGrounding", s.id)
}
function useUpdraft(s) {
  for (const o of around(s, 8, (e) => !e.dummy && allied(s, e)).concat(s)) {
    const v = call("getVelocity", o.id) || [0, 0, 0]
    fling(o, [v[0], 26, v[2]], 1, 700)
    boost(o, 1.4, 4000)
    beam(o.pos, [225, 240, 255], 40, 3)
    trail(o, 700, "arrow", [225, 240, 255], 0.5)
    if (o !== s) big(o, "上昇気流!", COL.white, 32)
  }
  soundAt(s.pos, "bigDrumSwish1", 0.9, 1)
  return true
}

// --- ファントム ---
function usePhase(s, d) {
  const f = flat(d)
  const spot = (k) => [s.pos[0] + f[0] * k, s.pos[1], s.pos[2] + f[2] * k]
  let wall = 0
  for (let k = 0.5; k <= 3.5 && !wall; k += 0.5) if (!bodyFree(spot(k))) wall = k
  let to = null
  for (let k = wall + 0.5; wall && k <= wall + 7.5 && !to; k += 0.25) if (inArena(spot(k), 0.35, zoneOf(s)) && bodyFree(spot(k))) to = spot(k)
  ghost(s.pos, 500)
  soundAt(s.pos, "warperPhase1", 0.7, 1.6)
  if (to) {
    teleport(s, to)
    ring(to, 0.8, [200, 130, 255], "glint")
  }
  fling(s, [f[0] * (to ? 20 : 31), 6, f[2] * (to ? 20 : 31)], to ? 0 : 2, 350)
  trail(s, 500, "soul_0", [200, 130, 255])
  return true
}
function useDecoys(s) {
  s.invisUntil = now() + 3000
  boost(s, 1.45, 3000)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const p = [s.pos[0] + Math.cos(a) * 2.5, s.pos[1], s.pos[2] + Math.sin(a) * 2.5]
    if (inArena(p, 0.35, zoneOf(s)) && bodyFree(p)) ghost(p, 3000)
  }
  ghost(s.pos, 3000)
  burst([s.pos[0], s.pos[1] + 0.8, s.pos[2]], "soul_0", 60, [200, 130, 255], { r: 1.5, h: 1, power: 4, size: 0.6 })
  soundAt(s.pos, "warperPhase2", 0.8, 1.3)
  big(s, "分身!", COL.purple, 36)
  return true
}

// --- サンダー ---
function useDive(s, d) {
  const f = flat(d)
  const drop = () => {
    fling(s, [f[0] * 9, -28, f[2] * 9], 0, 200)
    s.dive = now()
  }
  if (onGround(s)) {
    fling(s, [f[0] * 12, 15, f[2] * 12], 1, 350)
    laterFor(s, 350, () => { if (playing(s) && s.role !== "frozen" && !s.hold) drop() })
  } else drop()
  trail(s, 800, "z-particle", [255, 230, 90], 0.5)
  soundAt(s.pos, "sweep6", 0.8, 0.8)
  return true
}
function diveLand(s) {
  const fresh = now() - s.dive < 3000
  s.dive = 0
  if (!fresh || s.role === "frozen") return
  boost(s, 1.6, 4000)
  for (const o of foes(s, 6)) slow(o, 0.35, 2000)
  preset("stomp", s.pos, 2.2)
  for (let i = 0; i < 4; i++) laterFor(s, i * 60, () => ring(s.pos, 1 + i * 1.6, [255, 230, 90], "glint", 0.5))
  trail(s, 4000, "z-particle", [255, 230, 90], 0.5)
  shake(s, 0.3, 200)
  soundAt(s.pos, "zapAccent1", 0.6, 1.1)
}
function useBolt(s, d) {
  const o = findSwap(s, d)
  if (!o || allied(s, o) || o.role === "frozen" || o.safeUntil > now()) return "視線の先に敵がいない"
  // 狙った敵から、近くの敵へも伝わる
  const hit = foes(s, 40).filter((e) => e === o || dist3(e.pos, o.pos) <= 5)
  for (const e of hit) {
    slow(e, 0.15, 2500, "Yellow Glass")
    for (let i = 0; i < 3; i++) later(i * 80, () => beam(e.pos, [255, 240, 120], 50, 6))
    preset("yellowFirecrackerLarge", e.pos)
    shake(e, 0.6, 350)
    big(e, "落雷!", COL.gold, 40)
  }
  soundAt(o.pos, "zapAccent2", 0.9, 0.9)
  big(s, hit.length > 1 ? hit.length + "人に落雷!" : o.name.slice(0, 16) + " に落雷!", COL.gold, 32)
  return true
}

// --- 罠師 ---
const trapsOf = (s) => traps.filter((g) => g.owner === s)
// p の真下 6 ブロックまでにある床の高さ。無ければ null
function floorUnder(p) {
  let y = fl(p[1] + 0.05)
  for (let i = 0; i < 6 && !solid(p[0], y - 1, p[2]); i++) y--
  return solid(p[0], y - 1, p[2]) && !solid(p[0], y, p[2]) ? y : null
}
function useTrap(s) {
  const y = floorUnder(s.pos)
  if (y === null) return "床の上で使おう"
  const mine = trapsOf(s)
  if (mine.length >= 3) dropTraps([mine[0]])
  traps.push({ id: "trap" + ++trapSeq, owner: s, practice: s.practice, pos: [s.pos[0], y, s.pos[2]], readyAt: now() + 600, seen: [] })
  small(s, "罠を設置 (" + trapsOf(s).length + "/3)", COL.ice)   // 音と演出は本人だけ。敵に場所を知らせない
  sound(s, "rpgMetalClick", 0.7, 0.8)
  tickTraps(true)
  return true
}
function dropTraps(list) {
  for (const g of list) for (const o of g.seen) if (P[o.id] === o) call("clearDirectionArrow", o.id, g.id)
  traps = traps.filter((g) => list.indexOf(g) < 0)
}
// 罠の効く相手。氷が溶けた直後は、続けて凍らない
const trapFoes = (g, r) => targets(g.owner).filter((o) => o !== g.owner && !allied(g.owner, o) && o.role !== "frozen" && o.safeUntil < now() && !((o.iceSafe || 0) > now()) &&
  Math.sqrt((o.pos[0] - g.pos[0]) ** 2 + (o.pos[2] - g.pos[2]) ** 2) <= r && o.pos[1] > g.pos[1] - 1.5 && o.pos[1] < g.pos[1] + Math.max(2.8, r - 1))
function tickTraps(show) {
  // 持ち主がいなくなった・試合が終わった・Kit を変えた罠は片付ける
  dropTraps(traps.filter((g) => P[g.owner.id] !== g.owner || !playing(g.owner) || g.practice !== g.owner.practice || g.owner.mKit !== "trapper"))
  for (const g of traps) {
    if (show === true || tickN % 10 === 0) {
      // 目印は本人と味方の画面だけに出す。途中で敵になった人からは消す
      for (const o of g.practice ? [g.owner] : players(g.owner.room)) {
        const i = g.seen.indexOf(o)
        if (allied(g.owner, o)) {
          call("setDirectionArrow", o.id, g.id, [g.pos[0], g.pos[1] + 0.3, g.pos[2]], "罠", true, { color: COL.ice })
          if (i < 0) g.seen.push(o)
        } else if (i >= 0) { g.seen.splice(i, 1); call("clearDirectionArrow", o.id, g.id) }
      }
    }
    if (g.readyAt > now() || (!g.practice && g.owner.room.phase !== "play")) continue
    const list = trapFoes(g, 2.5)
    if (list.length) springTrap(g, list)
  }
}
function springTrap(g, list) {
  dropTraps([g])
  for (const o of list) iceUp(o)
  ring(g.pos, 2.5, [150, 230, 255], "glint", 0.6)
  preset("lightBlueFirecrackerLarge", g.pos)
  soundAt(g.pos, "glass1", 1, 0.8)
  big(g.owner, list.map((o) => o.name.slice(0, 12)).slice(0, 2).join("、") + " が罠にかかった!", COL.ice, 32)
  sound(g.owner, "exp_collect", 0.7, 1.3)
}
function iceUp(o) {
  o.slowUntil = 0
  if (!o.dummy) {
    o.flingId++   // 飛んでいる途中の動きを止める
    o.boostUntil = o.invisUntil = o.hookUntil = o.floatUntil = o.dive = o.burnUntil = o.ball = o.ballUntil = 0
    o.buffer = ""
    call("setVelocity", o.id, 0, 0, 0)
  } else o.vel = null
  slow(o, 0, 3000, "Ice")
  o.iceSafe = now() + 4500
  if (!o.dummy) syncMove(o)
  big(o, "罠にかかった! 氷漬け", COL.ice, 40)
  shake(o, 0.4, 250)
  // 溶けるまで光り続けて、居場所が遠くからも分かる
  for (let i = 0; i < 10; i++) later(i * 300, () => {
    if (!iced(o)) return
    beam(o.pos, [150, 230, 255], 24, 5)
    ring(o.pos, 0.9, [190, 240, 255], "glint", 0.5)
    if (i % 2 === 0) preset("glowingOuter", o.pos)
  })
}
function useTrapBlast(s) {
  const mine = trapsOf(s)
  if (!mine.length) return "罠を置いていない"
  let n = 0
  for (const g of mine) {
    const list = trapFoes(g, 5)
    if (list.length) { n += list.length; springTrap(g, list) }
  }
  if (!n) return "罠の近くに敵がいない"
  big(s, n + "人を氷漬けにした!", COL.ice, 36)
  return true
}

// 置いた物の持ち主が、置いたときと同じ試合・練習にいて、Kit も変えていないか
const ownerHere = (g, kit) => P[g.owner.id] === g.owner && playing(g.owner) && g.session === g.owner.session && g.owner.mKit === kit
const flatDist = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2)

// --- ポータル ---
const portalsOf = (s) => portals.filter((g) => g.owner === s && g.session === s.session)
const PORTAL_RGB = [[80, 170, 255], [255, 160, 60]]
function usePortal(s) {
  const y = floorUnder(s.pos)
  const pos = [s.pos[0], y, s.pos[2]]
  if (y === null || !bodyFree(pos)) return "床の上で使おう"
  const mine = portalsOf(s)
  if (mine.length >= 2) portals = portals.filter((g) => g !== mine[0])
  const old = mine[mine.length - 1]
  const until = now() + 25000
  if (old) old.until = until
  portals.push({ owner: s, session: s.session, pos, color: old ? 1 - old.color : 0, until })
  s.inPortal = true   // 置いた人は上に立っているので、一度出るまで飛ばない
  small(s, old ? "ポータルがつながった!" : "もう1つ置くとつながる", COL.blue)
  ring(pos, 1, PORTAL_RGB[old ? 1 - old.color : 0], "glint", 0.6)
  soundAt(pos, "warperPhase1", 0.6, 1.2)
  return true
}
function warp(o, to) {
  if (!bodyFree(to.pos)) { small(o, "出口がふさがっている", COL.gray); return false }
  const from = o.pos.slice()
  ghost(from, 400)
  teleport(o, [to.pos[0], to.pos[1] + 0.02, to.pos[2]])
  o.inPortal = true
  boost(o, 1.4, 2500)
  for (const p of [from, to.pos]) { ring(p, 1, PORTAL_RGB[to.color], "glint", 0.6); beam(p, PORTAL_RGB[to.color], 30, 3) }
  soundAt(from, "warperPhase2", 0.6, 1.4)
  soundAt(to.pos, "warperPhase2", 0.7, 1.4)
  return true
}
function useRecall(s) {
  const mine = portalsOf(s).sort((a, b) => dist3(b.pos, s.pos) - dist3(a.pos, s.pos))
  if (!mine.length) return "ポータルを置いていない"
  if (dist3(mine[0].pos, s.pos) < 2.5) return "ほかの場所で使おう"
  const pals = around(s, 5, (o) => !o.dummy && !o.practice && allied(s, o))
  if (!warp(s, mine[0])) return "出口がふさがっている"
  boost(s, 1.5, 3000)
  for (const o of pals) if (!iced(o) && !o.hold && warp(o, mine[0])) big(o, "緊急ワープ!", COL.blue, 32)
  big(s, "緊急ワープ!", COL.blue, 36)
  return true
}
function tickPortals() {
  portals = portals.filter((g) => g.until > now() && ownerHere(g, "portal"))
  if (tickN % 6 === 0) for (const g of portals) ring(g.pos, 0.9, PORTAL_RGB[g.color], "glint", 0.45)
  for (const o of all()) {
    if (!playing(o) || o.role === "frozen" || o.hold || iced(o)) continue
    const at = portals.filter((g) => (o === g.owner || (!o.practice && o.room === g.owner.room && allied(g.owner, o))) &&
      flatDist(o.pos, g.pos) < 1.1 && o.pos[1] > g.pos[1] - 0.6 && o.pos[1] < g.pos[1] + 1.8)[0]
    if (!at) { o.inPortal = false; continue }
    if (o.inPortal) continue
    o.inPortal = true
    const to = portalsOf(at.owner).filter((g) => g !== at)[0]
    if (to) warp(o, to)
  }
}

// --- フレイム ---
function addFire(s, p, ms) {
  const y = floorUnder(p)
  if (y === null || !inArena([p[0], y, p[2]], 0.2, zoneOf(s))) return
  const mine = fires.filter((g) => g.owner === s)
  if (mine.length >= 40) fires = fires.filter((g) => g !== mine[0])
  fires.push({ owner: s, session: s.session, pos: [p[0], y, p[2]], until: now() + ms })
}
function useFlame(s, d) {
  const f = flat(d)
  fling(s, [f[0] * 24, 6, f[2] * 24], 2, 350)
  boost(s, 1.5, 3500)
  s.burnUntil = now() + 3500
  s.fireAt = null
  preset("orangeFirecrackerLarge", s.pos)
  trail(s, 3500, "pixel_puff_6", [255, 130, 40], 0.5)
  soundAt(s.pos, "cannonFire1", 0.4, 1.6)
  return true
}
// 走った跡に、少しずつ間をあけて炎を置く
function leaveFire(s) {
  if (s.fireAt && dist3(s.fireAt, s.pos) < 1.5) return
  s.fireAt = s.pos.slice()
  addFire(s, s.pos, 4000)
}
function useFireRing(s) {
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    addFire(s, [s.pos[0] + Math.cos(a) * 4.5, s.pos[1] + 1, s.pos[2] + Math.sin(a) * 4.5], 5000)
  }
  ring(s.pos, 4.5, [255, 150, 50], "pixel_puff_6", 0.8)
  preset("redFirecrackerLarge", s.pos)
  shake(s, 0.3, 200)
  soundAt(s.pos, "cannonFire2", 0.6, 1.3)
  big(s, "炎の輪!", COL.orange, 36)
  return true
}
function tickFires() {
  fires = fires.filter((g) => g.until > now() && ownerHere(g, "flame"))
  fires.forEach((g, i) => {
    if ((tickN + i) % 8 === 0) burst([g.pos[0], g.pos[1] + 0.2, g.pos[2]], "pixel_puff_6", 7, i % 2 ? [255, 90, 30] : [255, 180, 50], { r: 0.45, h: 0.5, power: 2, size: 0.55, life: 0.6, dir1: [-0.1, 0.8, -0.1], dir2: [0.1, 1.4, 0.1] })
    for (const o of targets(g.owner)) {
      if ((o.burnSafe || 0) > now() || allied(g.owner, o) || o.role === "frozen" || o.safeUntil > now() || iced(o)) continue
      if (flatDist(o.pos, g.pos) < 1.1 && o.pos[1] > g.pos[1] - 0.6 && o.pos[1] < g.pos[1] + 1.5) burn(o, g)
    }
  })
}
function burn(o, g) {
  o.burnSafe = now() + 2000
  const v = flat([o.pos[0] - g.pos[0], 0, o.pos[2] - g.pos[2]])
  fling(o, [(v[0] || 0) * 5, 9, (v[2] || 0) * 5], 1, 300, true)
  slow(o, 0.4, 2000)
  preset("orangeFirecrackerSmall", o.pos)
  trail(o, 1500, "pixel_puff_6", [255, 130, 40], 0.5)
  soundAt(o.pos, "firecracker1", 0.5, 1.2)
  big(o, "あちち!", COL.orange, 40)
  shake(o, 0.4, 250)
  small(g.owner, o.name.slice(0, 16) + " が炎に触れた!", COL.orange)
}

// --- トリックスター ---
// ほかの Kit の、狙う相手がいなくても使える技だけを集めた物
const TRICKS = {
  main: [["runner", "main"], ["jumper", "sub"], ["blaster", "main"], ["teleporter", "main"], ["phantom", "main"], ["glider", "main"]],
  sub: [["runner", "sub"], ["ninja", "sub"], ["guardian", "sub"], ["glider", "sub"], ["phantom", "sub"]],
}
// 次に出る技
function trickOf(s, slot) {
  const list = TRICKS[slot]
  if (s.trick[slot] === undefined) s.trick[slot] = fl(Math.random() * list.length)
  const [kit, part] = list[s.trick[slot]]
  return KITS[kit][part]
}
function useTrick(slot) {
  return (s, d) => {
    const ok = trickOf(s, slot).use(s, d)
    if (ok !== true) return ok
    const n = TRICKS[slot].length
    s.trick[slot] = (s.trick[slot] + 1 + fl(Math.random() * (n - 1))) % n   // 同じ技は続かない
    small(s, "次: " + trickOf(s, slot).name, COL.green)
    return true
  }
}

// --- バウンサー ---
function useBall(s, d) {
  const f = flat(d)
  fling(s, [f[0] * 12, -26, f[2] * 12], 0, 250)
  s.ball = now()
  trail(s, 600, "bubble", [255, 235, 90], 0.45)
  soundAt(s.pos, "sweep6", 0.6, 1)
  return true
}
function useBallMode(s, d) {
  const f = flat(d)
  s.ballUntil = now() + 5000
  fling(s, [f[0] * 16, 13, f[2] * 16], 1, 450)
  big(s, "ボールモード!", COL.green, 36)
  preset("bouncinessOuter", s.pos)
  soundAt(s.pos, "bigDrumSwish2", 0.7, 1.5)
  return true
}
// 着地したときに跳ね返る。急降下からなら高く、ボールモードなら敵をひるませる
function ballLand(s) {
  const t = now()
  const drop = s.ball && t - s.ball < 3000
  const mode = s.ballUntil > t && t - s.flungAt > 250   // 跳ねた直後は、まだ立っていると返ることがある
  s.ball = 0
  if ((!drop && !mode) || s.role === "frozen" || s.hold || iced(s)) return
  s.ballAt = t
  s.lookDir = look(s)
  const f = flat(s.lookDir)
  fling(s, [f[0] * 17, drop ? 17 : 13, f[2] * 17], 1, 500)
  preset("bouncinessInner", s.pos)
  ring(s.pos, 0.8, [255, 235, 90], "bubble", 0.5)
  burst(s.pos, "bubble", 16, [255, 235, 90], { power: 7, size: 0.4, dir1: [-0.6, 0.6, -0.6], dir2: [0.6, 1.2, 0.6] })
  trail(s, 500, "bubble", [255, 235, 90], 0.45)
  soundAt(s.pos, "bigDrumSwish2", 0.6, drop ? 1.5 : 1.8)
  comboUp(s, "バウンド")
  if (s.ballUntil <= t) return
  const list = foes(s, 4)
  for (const o of list) { slow(o, 0.45, 1500); big(o, "ドスン!", COL.gold, 36); shake(o, 0.5, 250) }
  if (list.length) { preset("stomp", s.pos, 2); ring(s.pos, 4, [255, 235, 90], "glint", 0.6) }
}

// --- テレポーター ---
function useBlink(s, d) {
  let to = null
  for (let r = 7; r >= 1.5 && !to; r -= 0.5) {
    for (const up of [0, 0.5, 1]) {
      const p = [s.pos[0] + d[0] * r, s.pos[1] + d[1] * r + up, s.pos[2] + d[2] * r]
      if (up && d[1] > 0.3) break
      if (fl(p[1] + 0.02) > fl(p[1])) p[1] = fl(p[1]) + 1   // 床にわずかに埋まるのを防ぐ
      if (inArena(p, 0.35, zoneOf(s)) && bodyFree(p)) { to = p; break }
    }
  }
  if (!to) return "ここでは使えない"
  const from = s.pos.slice()
  ghost(from, 500)
  preset("purpleFirecrackerLarge", from)
  for (let i = 0; i <= 5; i++) {
    const k = i / 5
    burst([from[0] + (to[0] - from[0]) * k, from[1] + 0.9 + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k], "soul_0", 7, [190, 120, 255], { r: 0.25, power: 1, size: 0.5 })
  }
  soundAt(from, "warperPhase1", 0.8, 1.3)
  teleport(s, to)
  const f = flat(d)
  fling(s, [f[0] * 13, 4, f[2] * 13], 0, 350)
  ring(to, 0.7, [220, 170, 255], "glint")
  beam(to, [210, 150, 255], 30, 2)
  trail(s, 250, "soul_0", [190, 120, 255])
  return true
}
function findSwap(s, d) {
  const reach = s.mKit === "teleporter" ? 18 : 26
  let best = null
  let near = 99
  for (const o of targets(s)) {
    if (o === s) continue
    const v = [o.pos[0] - s.pos[0], o.pos[1] + 0.9 - s.pos[1] - 1.5, o.pos[2] - s.pos[2]]
    const along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]
    if (along <= 0 || along > reach || along >= near) continue
    const off = Math.sqrt(Math.max(0, v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - along * along))
    if (off <= 1.6 + 0.12 * along) { best = o; near = along }
  }
  return best
}
function useSwap(s, d) {
  const best = findSwap(s, d)
  if (!best) return "視線の先に相手がいない"
  const a = s.pos.slice()
  const b = best.pos.slice()
  teleport(s, b)
  teleport(best, a)
  for (const o of [s, best]) {
    o.noTouchUntil = Math.max(o.noTouchUntil, now() + 400)   // 入れ替わった瞬間のタッチ事故を防ぐ
    preset("magentaFirecrackerLarge", o.pos)
    ring(o.pos, 0.9, [255, 130, 255], "glint", 0.5)
    beam(o.pos, [255, 120, 255], 50, 4)
    shake(o, 0.5, 300)
  }
  ghost(a, 600)
  ghost(b, 600)
  for (let i = 0; i <= 8; i++) {
    const k = i / 8
    burst([a[0] + (b[0] - a[0]) * k, a[1] + 1 + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], "soul_0", 6, [255, 130, 255], { r: 0.2, power: 1, size: 0.5 })
  }
  big(s, "スワップ!", COL.purple, 40)
  big(best, s.name + " と入れ替わった!", COL.purple, 32)
  soundAt(a, "warperPhase2", 0.8, 1)
  soundAt(b, "warperPhase2", 0.8, 1)
  return true
}

// --- クロノ ---
function useRewind(s) {
  const t = now() - 3000
  let h = null
  for (const e of s.hist) if (e.t <= t || !h) h = e
  if (!h || now() - h.t < 1000) return "まだ戻れない"
  let to = h.p.slice()
  if (!bodyFree(to)) to[1] += 1
  if (!bodyFree(to)) return "戻る場所がふさがっている"
  // 通ってきた道を光らせ、途中に残像を並べる
  s.hist.filter((e) => e.t >= h.t).forEach((e, i) => {
    burst([e.p[0], e.p[1] + 0.9, e.p[2]], "glint", 9, [255, 220, 110], { size: 0.5, power: 1, h: 0.8 })
    if (i % 4 === 0) ghost(e.p, 700)
  })
  preset("yellowFirecrackerLarge", s.pos)
  soundAt(s.pos, "pulseFromTheDark", 0.7, 1.6)
  teleport(s, to)
  call("setVelocity", s.id, 0, 0, 0)
  preset("yellowFirecrackerLarge", to)
  ring(to, 0.9, [255, 215, 90], "glint", 0.5)
  beam(to, [255, 215, 90], 40)
  shake(s, 0.3, 200)
  soundAt(to, "magicAccent1", 0.7, 1.2)
  s.hist = []
  return true
}
function useTimeStop(s) {
  const list = foes(s, 7)
  if (!list.length) return "近くに敵がいない"
  const from = s.pos.slice()
  for (let i = 0; i < 4; i++) later(i * 80, () => ring(from, 1 + i * 2, [255, 215, 90], "glint", 0.6))
  burst([from[0], from[1] + 0.5, from[2]], "glint", 120, [255, 215, 90], { r: 5, h: 3, power: 0.6, size: 0.5, life: 2 })
  preset("yellowFirecrackerLarge", from)
  soundAt(from, "suspenseRiser", 0.7, 1.8)
  soundAt(from, "pulseFromTheDark", 0.7, 0.8)
  for (const o of list) {
    slow(o, 0.4, 2000, "Yellow Glass")
    ring(o.pos, 0.7, [255, 215, 90], "glint")
    big(o, "時間が遅くなった!", COL.gold, 36)
  }
  big(s, list.length + "人の時間を止めた!", COL.gold, 32)
  return true
}

// --- ブラスター ---
function useRocket(s, d) {
  const f = flat(d)
  fling(s, [f[0] * 17, 16.5 + Math.max(0, d[1]) * 3, f[2] * 17], 1, 600)
  preset("orangeFirecrackerLarge", s.pos)
  preset("redFirecrackerLarge", s.pos)
  preset("stomp", s.pos, 1.5)
  burst(s.pos, "pixel_puff_6", 50, [255, 140, 40], { r: 0.6, power: 9, size: 0.8, life: 0.7 })
  ring(s.pos, 1, [255, 170, 60], "pixel_puff_6", 0.6)
  trail(s, 800, "pixel_puff_6", [255, 130, 40], 0.6)
  shake(s, 0.5, 300)
  soundAt(s.pos, "cannonFire1", 0.8, 1.2)
  return true
}
function useShockwave(s) {
  const list = around(s, 6, (o) => o.safeUntil < now())
  if (!list.length) return "近くに相手がいない"
  const from = s.pos.slice()
  preset("stomp", from, 3)
  preset("orangeFirecrackerLarge", from, 1.5)
  for (let i = 0; i < 4; i++) later(i * 60, () => ring(from, 1 + i * 1.7, [255, 150, 60], "pixel_puff_6", 0.8))
  burst([from[0], from[1] + 0.4, from[2]], "pixel_puff_6", 80, [255, 150, 60], { r: 1, power: 16, size: 0.8, life: 0.6, dir2: [1, 0.3, 1] })
  shake(s, 0.5, 350)
  soundAt(from, "cannonFire2", 1, 0.9)
  soundAt(from, "hauntedHorrorImpact", 0.6, 1.4)
  for (const o of list) {
    let v = flat([o.pos[0] - s.pos[0], 0, o.pos[2] - s.pos[2]])
    if (!v[0] && !v[2]) v = flat(s.lookDir)
    fling(o, [v[0] * 15, 10, v[2] * 15], 1, 300, true)
    trail(o, 700, "pixel_puff_6", [255, 170, 80], 0.6)
    preset("orangeFirecrackerSmall", o.pos)
    big(o, "吹き飛ばされた!", COL.orange, 36)
    shake(o, 0.7, 400)
  }
  big(s, list.length + "人を吹き飛ばした!", COL.orange, 32)
  return true
}

// --- エンジニア ---
const isAir = (x, y, z) => call("getBlock", x, y, z) === "Air"
function placeTemp(cells, block, ms, extra) {
  const put = cells.filter((c) => isAir(c[0], c[1], c[2]))
  for (const c of put) call("setBlock", c[0], c[1], c[2], block)
  temps.push({ room: M, cells: put, block, until: now() + ms, ...extra })
}
function removeTemp(t) {
  for (const c of t.cells) if (call("getBlock", c[0], c[1], c[2]) === t.block) call("setBlock", c[0], c[1], c[2], "Air")
}
function usePad(s) {
  const x = fl(s.pos[0]), z = fl(s.pos[2])
  let y = fl(s.pos[1] + 0.05)
  if (isAir(x, y - 1, z) && y - 1 >= at(zoneOf(s).at, 0, 0, 0)[1]) y--   // 空中なら足の下に置く
  if (!isAir(x, y, z) || !inArena([x + 0.5, y, z + 0.5], 0, zoneOf(s)) || solid(x, y + 1, z) || solid(x, y + 2, z)) return "ここには置けない"
  placeTemp([[x, y, z]], "Block of Emerald", 5000, { kind: "pad", practice: s.practice, x: x + 0.5, y: y + 1, z: z + 0.5 })
  // そのマスに立っている人 (自分も含む) は上に乗せて、そのまま打ち上げる
  for (const o of s.practice ? trainees() : players()) {
    if (Math.abs(o.pos[0] - x - 0.5) < 0.8 && Math.abs(o.pos[2] - z - 0.5) < 0.8 && o.pos[1] > y - 1.7 && o.pos[1] < y + 1 && o.role !== "frozen") {
      teleport(o, [o.pos[0], y + 1.05, o.pos[2]])
      bounce(o)
    }
  }
  bounce(s)
  return true
}
function bounce(s) {
  if (now() - s.bouncedAt < 400 || s.role === "frozen" || s.hold) return
  s.bouncedAt = now()
  const v = call("getVelocity", s.id) || [0, 0, 0]
  fling(s, [v[0] * 1.2, 19, v[2] * 1.2], 1, 500)
  preset("jumpBoostInner", s.pos)
  preset("greenFirecrackerSmall", s.pos)
  ring(s.pos, 0.7, [90, 255, 150], "glint", 0.5)
  burst(s.pos, "arrow", 26, [90, 255, 150], { power: 9, size: 0.5, dir1: [-0.2, 1, -0.2], dir2: [0.2, 1.5, 0.2] })
  trail(s, 700, "arrow", [90, 255, 150], 0.45)
  soundAt(s.pos, "bigDrumSwish2", 0.8, 1.4)
  comboUp(s, "ジャンプ台")
}
function useGate(s) {
  const x = fl(s.pos[0]), z = fl(s.pos[2])
  let y = fl(s.pos[1] + 0.05)
  for (let i = 0; i < 4 && !solid(x, y - 1, z); i++) y--
  const cells = []
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    if (inArena([x + dx + 0.5, y, z + dz + 0.5], 0, zoneOf(s)) && isAir(x + dx, y, z + dz) && solid(x + dx, y - 1, z + dz)) cells.push([x + dx, y, z + dz])
  }
  if (!cells.length) return "床の上で使おう"
  placeTemp(cells, "Yellow Carpet", 6000, { kind: "gate", practice: s.practice, owner: s.id, x: x + 0.5, y, z: z + 0.5 })
  preset("speedInner", [x + 0.5, y, z + 0.5], 1.5)
  preset("yellowFirecrackerLarge", [x + 0.5, y, z + 0.5])
  ring([x + 0.5, y, z + 0.5], 1.6, [255, 225, 90], "glint", 0.5)
  soundAt(s.pos, "futureStrangePulse", 0.7, 1.2)
  return true
}
function tickTemps() {
  const t = now()
  for (const g of temps) {
    if (g.until <= t) { removeTemp(g); g.done = true; continue }
    if (g.kind === "wall" || (!g.practice && (!g.room || g.room.phase !== "play"))) continue
    // 置いてある間、光を出し続けて場所を知らせる
    if (tickN % 5 === 0) burst([g.x, g.y + 0.1, g.z], g.kind === "pad" ? "arrow" : "z-particle", 8, g.kind === "pad" ? [90, 255, 150] : [255, 225, 90], { r: g.kind === "pad" ? 0.4 : 1.4, power: 3, size: 0.35, life: 0.8, dir1: [0, 0.8, 0], dir2: [0, 1.3, 0] })
    const owner = g.kind === "gate" ? P[g.owner] : null
    for (const s of g.practice ? trainees() : players(g.room)) {
      const h = s.pos[1] - g.y
      if (g.kind === "pad" && Math.abs(s.pos[0] - g.x) < 0.8 && Math.abs(s.pos[2] - g.z) < 0.8 && h > -0.15 && h < 0.3) bounce(s)
      if (owner && Math.abs(s.pos[0] - g.x) < 1.7 && Math.abs(s.pos[2] - g.z) < 1.7 && h > -0.2 && h < 1.2 && allied(owner, s)) {
        if (s.boostUntil < t) { small(s, "スピードアップ!", COL.gold); sound(s, "exp_collect", 0.6, 1.5); trail(s, 3000, "z-particle", [255, 225, 90]) }
        if (s.boostUntil < t + 2800) boost(s, Math.max(1.4, s.boostUntil > t ? s.boostMul : 0), 3000)
      }
    }
  }
  if (temps.some((g) => g.done)) temps = temps.filter((g) => !g.done)
}
// この部屋の試合で置いた物を片付ける (練習部屋の物は時間で消える)
function clearTemps() {
  for (const g of temps) if (g.room === M) removeTemp(g)
  temps = temps.filter((g) => g.room !== M)
}

// ----------------------------------------------------------------------------
// 10. 試合の進行
// ----------------------------------------------------------------------------
const waiting = () => all().filter((s) => !s.inMatch && !s.afk && s.ready)
const at = (o, lx, ly, lz) => [CFG.arena.x + (o.dx || 0) + lx, CFG.arena.y + (o.dy || 0) + ly, CFG.arena.z + (o.dz || 0) + lz]
const ap = (lx, ly, lz) => at(stage.at, lx, ly, lz)          // 今のステージの中の座標
const lp = (lx, ly, lz) => at(CFG.lobby, lx, ly, lz)          // ロビーの中の座標

const LOBBY_SPAWN = [11, 0, 16.5]

// n 人に対して per 人に 1 つの割合 (四捨五入、最低 1、全員にはしない)
const oneIn = (n, per) => clamp(Math.round(n / (per || 4)), 1, Math.max(1, n - 1))
const bombCount = (n) => oneIn(n, CFG.bombPer)
function startOni(list) {
  for (const s of list) setRole(s, "runner")
  if (M.solo) return
  const n = oneIn(list.length, CFG.oniPer[M.mode])
  for (const s of shuffle(list).slice(0, n)) { s.firstOni = true; setRole(s, "oni") }
}
function newOni(from) {
  const s = pick(from)
  if (!s) return
  s.anchor = null
  s.firstOni = true
  setRole(s, "oni")
  syncMove(s)
  big(s, "あなたが新しい鬼!", COL.red, 48)
  tellOthers([s], s.name + " が新しい鬼になった", COL.red)
  soundMatch("horrorAccent1", 0.6, 1.2)
}
function giveBomb(s) {
  setRole(s, "bomb")
  s.hadBomb = true
  s.invisUntil = 0
}
// 残りの人数に合わせた数の爆弾を配り直して、次の回を始める
function nextBombs(list) {
  const got = shuffle(list).slice(0, bombCount(list.length))
  M.roundEndsAt = now() + CFG.bombSec * 1000
  for (const s of got) {
    giveBomb(s)
    s.lockUntil = now() + CFG.passLockMs
    big(s, "あなたが爆弾持ち!", COL.orange, 48)
  }
  tellOthers(got, got.length > 1 ? "爆弾持ちは " + got.length + "人!" : got[0].name + " が爆弾持ち!", COL.orange)
}
function explode() {
  const out = withRole("bomb")
  for (const s of out) { s.role = "spec"; s.hudDirty = true }   // 先に全員を脱落させる。この後の演出が失敗しても、生き残ることはない
  for (const s of out) guard("explode", () => {
    const p = s.pos
    setRole(s, "spec")
    preset("redFirecrackerLarge", p, 1)
    preset("orangeFirecrackerLarge", p, 1.5)
    preset("stomp", p, 2)
    soundAt(p, "cannonFire", 1, 0.8, 60)
    for (const o of players()) if (dist3(o.pos, p) < 10) shake(o, 0.6, 400)
    spectate(s)
    big(s, "爆発! 脱落...", COL.red, 48, 1800)
  })
  if (out.length) tellOthers(out, out.map((s) => s.name.slice(0, 16)).slice(0, 4).join("、") + " が爆発した!", COL.red)
  const rest = players()
  if (rest.length <= 1) return endMatch(rest, (rest[0] ? rest[0].name : "") + " の勝利!", COL.orange)
  nextBombs(rest)
}
function spectate(s) {
  s.boostUntil = s.slowUntil = s.invisUntil = 0
  call("clearInventory", s.id)
  opt(s, "customButtons", [])
  opt(s, "fallDamage", false)
  opt(s, "airJumpCount", 0)
  opt(s, "canFly", true)
  teleport(s, ap(...stage.watch))
  syncMove(s)
  // 能力の連打で間違って押さないように、直前まで使っていた 1・2 番は空けておく
  call("setItemSlot", s.id, 3, "Red Concrete", null, { customDisplayName: "ロビーへ戻る", customDescription: "右クリックで戻る" })
  call("setItemSlot", s.id, 4, "Iron Sword", null, { customDisplayName: "練習部屋", customDescription: "右クリックで入る" })
  opt(s, "highlightedHotbarSlots", [3, 4])
  say(s, "観戦モード: ジャンプ 2 回で飛べます。4番のアイテムでロビー、5番で練習部屋へ行けます", COL.gray)
}

// 待っている人の部屋を作って始める。多すぎるときは空いているステージに分け、同じモードに投票した人をまとめる
function startRooms() {
  const list = shuffle(waiting()).sort((a, b) => MODE_KEYS.indexOf(votes.mode[a.id]) - MODE_KEYS.indexOf(votes.mode[b.id]))
  const n = Math.min(freeStages().length, Math.ceil(list.length / CFG.roomMax))
  for (let i = 0; i < n; i++) {
    const part = list.slice(fl((i * list.length) / n), fl(((i + 1) * list.length) / n))
    guard("start", () => startMatch(decideMode(part), decideStage(part), part))
  }
  clearVotes()
}
function clearVotes() {
  votes = { mode: {}, stage: {} }
  votesChanged()
}
// list の人で、空いているステージ stageKey の試合を始める
function startMatch(key, stageKey, list) {
  if (!mapReady || build || !list.length || freeStages().indexOf(stageKey) < 0) return false
  const m = {
    stage: STAGES[stageKey], mode: key, phase: "intro", ids: list.map((s) => s.id), solo: list.length < 2,
    playAt: now() + CFG.introSec * 1000, endsAt: 0, roundEndsAt: 0, passLockUntil: 0, warned: false, count: list.length,
  }
  lobbyEndsAt = 0
  rooms.push(m)
  inRoom(m, () => openMatch(list))
  return true
}
function openMatch(list) {
  const mode = MODES[M.mode]
  for (const s of list) {
    quitPractice(s)
    Object.assign(s, freshMatchState(s.kit))
    s.inMatch = true
    s.room = M
    s.creative = call("getClientOption", s.id, "creative") === true
  }
  mode.start(list)
  const lead = shuffle(stage.lead)
  const spots = shuffle(stage.spawns)
  let a = 0, b = 0
  for (const s of list) {
    const top = FAST_ROLES[s.role] || s.role === "crown"
    enterArena(s, top ? lead[a++ % lead.length] : spots[b++ % spots.length], top)
    const r = ROLES[s.role]
    big(s, mode.name, mode.color, 56, 1500)
    small(s, "ステージ: " + stage.name, stage.color)
    if (s.st.games < 3) say(s, COMBO_HELP, COL.green)   // 慣れるまでの 3 試合だけ
    laterFor(s, 500, () => big(s, "あなたは " + r.label, r.color, 40, 1500))
  }
  if (M.solo) say(list[0], "1人なので練習モードです (コインと勝敗なし)", COL.gray)
  for (let i = 3; i >= 1; i--) {
    later((CFG.introSec - i) * 1000, () => {
      if (M.phase !== "intro") return
      for (const s of joined()) { big(s, String(i), COL.white, 64, 800); sound(s, "game_start_countdown_0" + (4 - i), 0.5, 1) }
    }, true)
  }
}
// Kit の能力アイテム・ボタン・体の設定を渡す
function armKit(s, key) {
  if (s.practice && key) {
    s.flingId++
    Object.assign(s, { mKit: key, cd: { main: 0, sub: 0 }, cooling: { main: false, sub: false }, buffer: "", hookUntil: 0, hist: [], boostUntil: 0, invisUntil: 0, surgeUntil: 0, trail: null }, freshAir())
  }
  const kit = KITS[s.mKit]
  opt(s, "fallDamage", !kit.noFall)
  opt(s, "airJumpCount", 0)
  opt(s, "crosshairText", "")
  opt(s, "customButtons", [
    { id: "main", icon: kit.main.item, keycode: "KeyR", description: kit.main.name },
    { id: "sub", icon: kit.sub.item, keycode: "KeyF", description: kit.sub.name },
  ])
  call("clearInventory", s.id)
  if (byItem(kit)) giveItem(s, "main")
  giveItem(s, "sub")
  call("setSelectedInventorySlotI", s.id, 0)
}
function readyBody(s) {
  if (s.creative) call("setClientOption", s.id, "creative", false)
  lockItems(s, true)
  opt(s, "canFly", false)
  opt(s, "movementBasedFovScale", CFG.speedFov)
  call("setHealth", s.id, 100)
}
function enterArena(s, spot, top) {
  readyBody(s)
  armKit(s)
  opt(s, "highlightedHotbarSlots", byItem(KITS[s.mKit]) ? [0, 1] : [0])
  const p = ap(spot[0], spot[1], spot[2])
  holdAt(s, p)
  // 外周にいる人は中央を、タワーの上にいる人は外側を見下ろす
  const c = ap(stage.size / 2, 0, stage.size / 2)
  const out = top ? -1 : 1
  call("setCameraDirection", s.id, [(c[0] - p[0]) * out || 0.1, out < 0 ? -0.6 : 0, (c[2] - p[2]) * out || 0.1])
}
function beginPlay() {
  const t = now()
  const mode = MODES[M.mode]
  M.phase = "play"
  M.endsAt = t + (CFG.modeSec[M.mode] || (M.solo ? 120 : 36000)) * 1000
  if (mode.begin) mode.begin()
  for (const s of joined()) {
    release(s)
    s.hudDirty = true
    big(s, "START!", COL.gold, 64, 1000)
    sound(s, "game_start_countdown_final", 0.6, 1)
    const r = ROLES[s.role]
    laterFor(s, 700, () => small(s, r.goal || "能力を試そう", r.color))
    const kit = KITS[s.mKit]
    laterFor(s, 1900, () => small(s, (byItem(kit) ? "1番のアイテム: " : "空中でもう一度ジャンプ: ") + kit.main.name, kit.color))
    laterFor(s, 3100, () => small(s, (byItem(kit) ? "2" : "1") + "番のアイテム: " + kit.sub.name, kit.color))
    laterFor(s, 6000, () => opt(s, "highlightedHotbarSlots", []))
  }
}

function endMatch(winners, title, color) {
  if (!M || M.phase === "result") return
  M.phase = "result"
  M.resultUntil = now() + CFG.resultSec * 1000
  clearTemps()
  const solo = M.solo
  for (const s of joined()) {
    const won = winners.indexOf(s) >= 0
    call("clearDirectionArrow", s.id, null)
    s.boostUntil = s.slowUntil = s.invisUntil = 0
    s.hold = null
    const escaped = s.role === "runner"
    if (s.role === "frozen") { s.anchor = null; s.role = "runner"; applyLook(s) }
    opt(s, "highlightedHotbarSlots", [])
    syncMove(s)
    s.hudDirty = true
    if (solo) { big(s, "練習終了", COL.white, 48, 2500); continue }
    big(s, title, color, 48, 3000)
    laterFor(s, 600, () => big(s, won ? "WIN!" : "LOSE", won ? COL.gold : COL.gray, 56, 2500))
    if (won) {
      s.wins++
      const fire = ["yellow", "red", "lightBlue", "lime", "magenta"]
      fire.forEach((c, i) => laterFor(s, i * 450, () => preset(c + "FirecrackerLarge", [s.pos[0] + Math.random() * 3 - 1.5, s.pos[1] + 1.5, s.pos[2] + Math.random() * 3 - 1.5])))
    }
    sound(s, won ? "crowdCheer" : "lowDrum1", 0.7, 1)
    const coins = CFG.coin.join + (won ? CFG.coin.win : 0)
    recordMatch(s, won, coins, escaped)
    s.coins += coins   // すぐに退出しても消えないように先に加算し、演出だけ遅らせる
    laterFor(s, 1200, () => showCoins(s, coins))
  }
  if (solo) return
  sayHere(MODES[M.mode].name + "  " + title, color)
  if (winners.length) sayHere("勝者: " + winners.map((s) => "【" + titleOf(s.title).name + "】" + s.name).join(", ").slice(0, 300), COL.gold)
}
// 称号用の記録をつける
function recordMatch(s, won, coins, escaped) {
  const k = s.st
  k.games++
  k.earned += coins
  k.bestTags = Math.max(k.bestTags, s.mTags)
  if (s.comboBest > 1) say(s, "最高コンボ: " + s.comboBest + (s.comboBest > k.bestCombo ? "  自己ベスト更新!" : "  (自己ベスト " + k.bestCombo + ")"), COL.gold)
  k.bestCombo = Math.max(k.bestCombo, s.comboBest)
  k.streak = won ? k.streak + 1 : 0
  k.bestStreak = Math.max(k.bestStreak, k.streak)
  if (won) {
    if (escaped && (M.mode === "infection" || M.mode === "freeze_tag")) k.escapes++
    if (M.mode === "crown_tag") k.crownWins++
    if (M.mode === "hot_potato") { k.bombWins++; if (!s.hadBomb && M.count >= 3) k.cleanBomb++ }
  }
  checkTitles(s, 2200)
}
// 参加者全員をロビーへ戻す
function closeMatch() {
  const list = joined()
  clearTemps()
  rooms = rooms.filter((m) => m !== M)
  M = null
  for (const s of list) backToLobby(s)
  votesChanged()
}
function backToLobby(s) {
  if (lobbyEndsAt) lobbyEndsAt = Math.max(lobbyEndsAt, now() + 8000)   // ほかの人が数えている途中なら、戻った人も準備できるように
  s.inMatch = false
  s.room = null
  if (s.creative) call("setClientOption", s.id, "creative", true)
  enterLobby(s)
}
// 脱落した人が、試合の終わりを待たずにロビーへ戻る。参加の報酬と記録は、ここで先に付ける
function leaveSpec(s) {
  if (!M || M.phase !== "play" || s.role !== "spec") return false
  recordMatch(s, false, CFG.coin.join, false)
  s.coins += CFG.coin.join
  M.ids = M.ids.filter((id) => id !== s.id)
  backToLobby(s)
  showCoins(s, CFG.coin.join)
  return true
}
function leaveMatch(s) {
  if (!M || M.ids.indexOf(s.id) < 0) return
  M.ids = M.ids.filter((id) => id !== s.id)
  if (!M.ids.length) return closeMatch()
  if (M.phase === "result" || M.solo || s.role === "spec") return
  tellOthers([], s.name + " が退出", COL.gray)
  if (M.mode !== "hot_potato" && M.ids.length < 2) return endMatch([], "人数不足で終了", COL.gray)
  MODES[M.mode].left(s)
}

function tryTouch(a, b, via) {
  if (!a || !b || a === b || !inPlay(a) || !inPlay(b) || a.room !== b.room) return
  const t = now()
  if (a.role === "frozen" || iced(a) || t < a.noTouchUntil || t < b.safeUntil) return
  MODES[M.mode].touch(a, b, via)
}
// タッチできる組み合わせだけ距離を調べる
const TOUCHERS = { oni: ["runner"], runner: ["frozen"], bomb: ["alive"], chaser: ["crown"] }
// 1 tick の間にすれ違った場合も当たりにする (高速で通り抜けて外れるのを防ぐ)
function closeEnough(a, b) {
  const p = [0, 1, 2].map((i) => a.pos[i] - b.pos[i])
  const q = a.prev && b.prev ? [0, 1, 2].map((i) => a.prev[i] - b.prev[i]) : p
  const v = [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
  const n = v[0] * v[0] + v[2] * v[2]
  const k = n > 0.0001 && n < 16 ? clamp(-(q[0] * v[0] + q[2] * v[2]) / n, 0, 1) : 1
  const x = q[0] + v[0] * k, y = q[1] + v[1] * k, z = q[2] + v[2] * k
  const more = FAST_ROLES[a.role] ? CFG.oniTouch : 0   // a がタッチする側
  const r = CFG.touchDist + more
  return x * x + z * z <= r * r && Math.abs(y) <= CFG.touchHeight + more
}
function touchNear() {
  const list = players()
  for (const a of list) {
    for (const b of list) {
      const to = TOUCHERS[a.role]
      if (!to || a === b || to.indexOf(b.role) < 0) continue
      if (!closeEnough(a, b)) continue
      tryTouch(a, b, "near")
      if (!M || M.phase !== "play") return
    }
  }
}

function nearest(s, list) {
  let best = null
  let d = Infinity
  for (const o of list) {
    if (o === s) continue
    const k = dist3(o.pos, s.pos) + (o.invisUntil > now() ? 500 : 0)   // 透明化中の相手は後回し
    if (k < d) { d = k; best = o }
  }
  return best
}
function updateArrows() {
  const targets = { oni: ["runner", "逃走者", COL.blue], bomb: ["alive", "渡す相手", COL.orange], chaser: ["crown", "王冠", COL.gold], runner: ["frozen", "救出", COL.ice] }
  for (const s of players()) {
    const a = targets[s.role]
    const o = a && nearest(s, withRole(a[0]))
    if (o) call("setDirectionArrow", s.id, "target", [o.pos[0], o.pos[1] + 1, o.pos[2]], a[1], true, { color: a[2] })
    else if (s.arrow) call("clearDirectionArrow", s.id, "target")
    s.arrow = !!o
  }
}

// 試合中の 1 秒ごとの処理
function matchSecond() {
  const t = now()
  if (M.phase === "play") {
    const mode = MODES[M.mode]
    if (mode.everySec) mode.everySec()
    for (const s of players()) {
      if (!M.solo && SURVIVE_ROLES[s.role] && ++s.survive >= CFG.coin.surviveSec) {
        s.survive = 0
        s.st.earned += CFG.coin.survive
        addCoins(s, CFG.coin.survive)
      }
      if (!inArena(s.pos, -1)) teleport(s, ap(...pick(stage.spawns)))
    }
    const end = M.mode === "hot_potato" && !M.solo ? M.roundEndsAt : M.endsAt
    const left = Math.ceil((end - t) / 1000)
    if (left <= 5 && left > 0) soundMatch("uiClick", 0.4, left <= 3 ? 1.2 : 1)
    if (left <= 30 && !M.warned && M.mode !== "hot_potato") {
      M.warned = true
      for (const s of joined()) big(s, "残り30秒!", COL.red, 40)
    }
  }
  for (const s of withRole("spec")) if (!inArena(s.pos, -1)) teleport(s, ap(...stage.watch))
}
function matchTick() {
  const t = now()
  if (M.phase === "intro" && t >= M.playAt) beginPlay()
  if (M.phase === "play") {
    // 時間切れと爆発をいちばん先に調べる。ほかの処理が失敗しても、試合は必ず進む
    const mode = MODES[M.mode]
    if (mode.everyTick && !M.solo) mode.everyTick()
    else if (t >= M.endsAt) {
      if (M.solo) endMatch([], "", COL.white)
      else mode.timeUp()
    }
    if (M.phase !== "play") return
    guard("touch", touchNear)
    if (M.phase !== "play") return
    for (const s of players()) guard("kit", () => tickKit(s))
    if (M.phase !== "play") return
    if (tickN % 2 === 0) tickDodge()
    if (tickN % 4 === 0) updateArrows()
  } else if (M.phase === "result" && t >= M.resultUntil) closeMatch()
}

// --- ロビー ---
// 持ち物の操作とブロックの変更を止める。ロビーにいる creative の管理者だけは止めない
function lockItems(s, on) {
  for (const k of ["canChange", "inventoryItemsMoveable", "useFullInventory", "canCraft", "canPickUpItems"]) opt(s, k, !on)
}
// ロビーのホットバー。page はショップのカテゴリ、run があればそちらを実行する
const LOBBY_ITEMS = [
  { item: "Gold Coin", name: "Kitショップ", does: "開く", page: "kit" },
  { item: "Diamond", name: "モード投票", does: "開く", page: "mode" },
  { item: "Gold Key", name: "ステージ投票", does: "開く", page: "stage" },
  { item: "Star Alloy", name: "称号", does: "開く", page: "title" },
  { item: "Iron Sword", name: "練習部屋", does: "入る", run: (s) => enterPractice(s) },
]
const RANK_SLOT = 6   // ロビーの 7 番
const LANG_SLOT = 8   // ロビーの 9 番
// 試合に参加するかどうかの切り替え。ロビーは 6 番、練習部屋は 5 番に置く
function giveJoinItem(s) {
  call("setItemSlot", s.id, s.practice ? 4 : LOBBY_ITEMS.length, s.afk ? "Gray Concrete" : "Lime Concrete", null, {
    customDisplayName: "試合への参加: " + (s.afk ? "OFF" : "ON"),
    customDescription: "右クリックで切り替え。OFF の間は、練習部屋にいても試合に呼ばれない",
  })
}
function toggleJoin(s) {
  if (now() - s.joinAt < 300) return   // 1 回の右クリックが二重に届いても、元に戻さない
  s.joinAt = now()
  s.afk = !s.afk
  s.hudDirty = true
  if (!s.inMatch) { applyLook(s); updateBoard(s); if (mapReady) giveJoinItem(s) }
  small(s, "試合への参加: " + (s.afk ? "OFF" : "ON"), s.afk ? COL.gray : COL.green)
  sound(s, "uiClick", 0.4, s.afk ? 0.8 : 1.2)
  say(s, s.afk ? "次の試合から参加しません。もう一度切り替えると戻ります" : "次の試合から参加します", COL.gray)
}
const isBuilder = (s) => !s.inMatch && !s.practice && isAdmin(s) && call("getClientOption", s.id, "creative") === true
function lobbyItems(s) {
  LOBBY_ITEMS.forEach((k, i) => call("setItemSlot", s.id, i, k.item, null, { customDisplayName: k.name, customDescription: "右クリックで" + k.does }))
  giveJoinItem(s)
  call("setItemSlot", s.id, RANK_SLOT, "Gold Bar", null, { customDisplayName: "ランキング", customDescription: "右クリックで開く" })
  call("setItemSlot", s.id, LANG_SLOT, "Book", null, { customDisplayName: "言語 / Language", customDescription: "右クリックで言語を選ぶ" })
}
function enterLobby(s) {
  quitPractice(s)
  Object.assign(s, freshMatchState(s.kit))
  s.hold = null
  s.role = "lobby"
  s.ready = !!mapReady
  call("clearDirectionArrow", s.id, null)
  opt(s, "canFly", false)
  opt(s, "fallDamage", false)
  opt(s, "airJumpCount", 0)
  opt(s, "customButtons", [])
  opt(s, "crosshairText", "")
  opt(s, "highlightedHotbarSlots", [])
  opt(s, "movementBasedFovScale", 1)
  opt(s, "middleTextLower", "")
  applyLook(s)
  syncMove(s)
  refreshShops(s)
  s.hudDirty = true
  if (!mapReady) return
  lockItems(s, !isBuilder(s))
  opt(s, "showKillfeed", false)
  opt(s, "visionMinLightColour", "#8c8c8c")
  call("clearInventory", s.id)
  lobbyItems(s)
  call("setSelectedInventorySlotI", s.id, 0)
  call("setHealth", s.id, 100)
  const i = all().indexOf(s)
  holdAt(s, lp(LOBBY_SPAWN[0] - 2 + (i % 5), LOBBY_SPAWN[1], LOBBY_SPAWN[2]), true)
  call("setCameraDirection", s.id, [0, 0, -1])
}
function lobbySecond() {
  if (build || !mapReady) { lobbyEndsAt = 0; return }
  const n = waiting().length
  if (n < CFG.minPlayers || !freeStages().length) { lobbyEndsAt = 0; return }
  if (!lobbyEndsAt) {
    lobbyEndsAt = now() + CFG.lobbySec * 1000
    for (const s of waiting()) sound(s, "drumSwish1", 0.4, 1)
    return
  }
  const left = Math.ceil((lobbyEndsAt - now()) / 1000)
  if (left <= 0) startRooms()
  else if (left <= 5) for (const s of waiting()) sound(s, "uiClick", 0.3, 1)
}
function keepInLobby(s) {
  if (s.hold || !mapReady || !s.ready) return
  if (s.practice) {
    if (!inArena(s.pos, -1, ROOM)) holdAt(s, at(ROOM.at, ...ROOM.spawn), true)
    return
  }
  const builder = isBuilder(s)
  lockItems(s, !builder)
  if (builder) return
  const a = lp(-1.5, -2, -1.5)
  const b = lp(LOBBY + 1.5, LOBBY_H + 1, LOBBY + 1.5)
  for (let i = 0; i < 3; i++) if (s.pos[i] < a[i] || s.pos[i] > b[i]) return holdAt(s, lp(...LOBBY_SPAWN), true)
}

// --- 練習部屋 ---
// クールタイムは試合と同じ。人形を相手に全部の Kit を試せる部屋。コインや記録は増えない。
// 試合の待機人数に数えられ、始まるときはそのまま試合へ移動する
const ROOM = { at: CFG.practice, size: 24, height: Math.max(14, CFG.ceiling.practice), spawn: [12, 0, 20.5] }
// 人形の立つ場所。walk があれば左右にその幅だけ歩く
const DUMMY_SPOTS = [
  { name: "練習人形 A", p: [10, 0, 11.5] }, { name: "練習人形 B", p: [14, 0, 11.5] }, { name: "動く人形", p: [12, 0, 7.5], walk: 3.5 },
]
function enterPractice(s, key) {
  if (s.inMatch && !leaveSpec(s)) return say(s, "試合中は入れません", COL.gray)
  if (!mapReady || build) return say(s, "マップの準備中です", COL.gray)
  if (s.practice) {
    if (key && key !== s.mKit) {
      armKit(s, key)
      practiceTools(s)
      small(s, KITS[key].name + " に変更", KITS[key].color)
    }
    return
  }
  const creative = call("getClientOption", s.id, "creative") === true
  Object.assign(s, freshMatchState(key || s.kit))
  s.practice = true
  s.creative = creative
  readyBody(s)
  armKit(s)
  practiceTools(s)
  setRole(s, "practice")
  holdAt(s, at(ROOM.at, ROOM.spawn[0] - 2 + (all().indexOf(s) % 5), ROOM.spawn[1], ROOM.spawn[2]), true)
  call("setCameraDirection", s.id, [0, 0, -1])
  big(s, "練習部屋", COL.green, 48, 1500)
  say(s, "能力のアイテムは右クリックで使います。常時型のKitは、空中でもう一度ジャンプすると移動技が出ます。Kitは持っていない物も選べます。" + (s.afk ? "試合への参加はOFFなので、ここにいられます。" : "試合が始まると自動で移動します。ずっと練習したいときは、5番のアイテムで参加をOFFにしてください。"), COL.gray)
  say(s, COMBO_HELP, COL.green)
}
// ホットバー 3 番と 4 番、ショップの表示を今の Kit に合わせる
function practiceTools(s) {
  call("setItemSlot", s.id, 2, "Gold Coin", null, { customDisplayName: "Kitを変える", customDescription: "右クリックで開く" })
  call("setItemSlot", s.id, 3, "Red Concrete", null, { customDisplayName: "ロビーへ戻る", customDescription: "右クリックで戻る" })
  giveJoinItem(s)
  refreshPracticeShop(s)
  applyLook(s)
  s.hudDirty = true
}
// 練習部屋から出る前の後始末 (移動と持ち物は呼び出し側が行う)
function quitPractice(s) {
  if (!s.practice) return
  s.practice = false
  if (s.creative) call("setClientOption", s.id, "creative", true)
}

function makeDummies() {
  clearDummies()
  dummies = DUMMY_SPOTS.map((k) => {
    const home = at(ROOM.at, ...k.p)
    const id = call("attemptCreateMeshEntity", "Person", { size: 1, pose: "standing", textures: { head: "trader_blue" } }, k.name)
    if (id) call("setPosition", id, home[0], home[1], home[2])
    return { id, dummy: true, name: k.name, home, walk: k.walk || 0, step: 0, pos: home.slice(), vel: null, homeAt: 0, slowMul: 1, slowUntil: 0, safeUntil: 0, noTouchUntil: 0, touchedAt: 0, tag: "" }
  }).filter((d) => d.id)
}
// 部屋に残っている人形を消す。コードを読み込み直す前の物も含む
function clearDummies() {
  const names = DUMMY_SPOTS.map((k) => k.name)
  for (const e of call("getEntitiesInRect", at(ROOM.at, -1, -1, -1), at(ROOM.at, ROOM.size, ROOM.height, ROOM.size)) || []) {
    if (!P[e] && names.indexOf(String(call("getEntityName", e))) >= 0) call("deleteMeshEntity", e)
  }
  dummies = []
}
function moveDummy(d, p) {
  d.pos = p.slice()
  d.vel = null
  d.homeAt = now() + 3000
  call("setPosition", d.id, p[0], p[1], p[2])
}
// 吹き飛ばされた動き・歩き・元の場所へ戻る動き
function tickDummy(d) {
  const t = now()
  const slowed = d.slowUntil > t
  if (d.vel) {
    d.vel[1] -= CFG.gravity * 0.05
    for (const i of [0, 2, 1]) {
      const p = d.pos.slice()
      p[i] += d.vel[i] * 0.05
      if (inArena(p, 0.3, ROOM) && bodyFree(p)) d.pos = p
      else { if (i === 1 && d.vel[1] < 0) d.vel[0] = d.vel[2] = 0; d.vel[i] = 0 }
    }
    call("setPosition", d.id, d.pos[0], d.pos[1], d.pos[2])
  } else if (d.walk && !d.homeAt) {
    d.step += 0.045 * (slowed ? d.slowMul : 1)
    d.pos = [d.home[0] + Math.sin(d.step) * d.walk, d.home[1], d.home[2]]
    call("setPosition", d.id, d.pos[0], d.pos[1], d.pos[2])
  }
  if (d.homeAt && t >= d.homeAt) {
    preset("whiteFirecrackerSmall", d.pos)
    moveDummy(d, [d.home[0] + Math.sin(d.step) * d.walk, d.home[1], d.home[2]])
    d.homeAt = 0
  }
  const ice = iced(d)
  const tag = slowed ? (ice ? "氷漬け " : "鈍足 ") + ((d.slowUntil - t) / 1000).toFixed(1) + "秒" : "近づくとタッチの練習"
  if (tag !== d.tag) {
    d.tag = tag
    if (ice !== !!d.ice) { d.ice = ice; call("setTargetedPlayerSettingForEveryone", d.id, "overlayColour", ice ? "#7fdfff" : null, true) }
    share(d.id, "nameTagInfo", { content: [txt(d.name, COL.white)], subtitle: [txt(tag, slowed ? COL.gold : COL.gray)] })
  }
}
function tickPractice() {
  const list = trainees()
  if (!list.length) { if (dummies.length) clearDummies(); return }
  if (!dummies.length) {
    const p = at(ROOM.at, ...ROOM.spawn)
    if (tickN % 20 !== 0 || !call("isBlockInLoadedChunk", fl(p[0]), p[1], fl(p[2]))) return
    makeDummies()
  }
  for (const d of dummies) guard("dummy", () => tickDummy(d))
  for (const s of list) {
    if (s.hold) continue
    guard("practice", () => tickKit(s))
    for (const d of dummies) {
      if (now() - d.touchedAt < 1500 || !closeEnough(s, d)) continue
      d.touchedAt = now()
      hitFx(d.pos, "redFirecrackerSmall", "exp_levelup", 0.6, 1.2)
      big(s, "タッチ!", COL.red, 36)
      refund(s)
    }
  }
}

// ----------------------------------------------------------------------------
// 11. マップ (座標は内側の角から。床の上に立つ高さが y = 0)
// ----------------------------------------------------------------------------
// 直方体 [x1, y1, z1, x2, y2, z2, ブロック] を順に塗り重ねる設計図
function draft(size, height) {
  const n = size - 1
  const ops = []
  const rot = (o) => [n - o[3], o[1], n - o[5], n - o[0], o[4], n - o[2], o[6]]
  const add = (...o) => ops.push(o)
  const both = (...o) => ops.push(o, rot(o))                                    // 180 度対称
  // 光る縁取り付きの床
  const deck = (put, x1, z1, x2, z2, y, fill, edge) => { put(x1, y, z1, x2, y, z2, edge); put(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, fill) }
  // 箱: 床・壁・ガラス・天井
  add(-1, -1, -1, size, height, size, "Light Blue Glass")
  add(-1, -1, -1, size, 4, size, "Gray Concrete")
  add(0, 0, 0, n, height - 1, n, "Air")
  return { ops, rot, add, both, deck }
}
// 壁の柱と天井の梁
function frame(add, size, height, list) {
  for (const i of list) {
    for (const w of [-1, size]) { add(i, 5, w, i, height, w, "White Concrete"); add(w, 5, i, w, height, i, "White Concrete") }
    add(i, height, -1, i, height, size, "White Concrete")
  }
}

// --- ネオンタワー ---
function towerPlan() {
  const S = STAGES.tower.base
  const { ops, rot, add, both, deck } = draft(S, STAGES.tower.height)
  add(0, -1, 0, S - 1, -1, S - 1, "Cyan Neon")
  add(1, -1, 1, S - 2, -1, S - 2, "Light Gray Concrete")
  for (let i = 4; i < S - 4; i += 8) { add(i, -1, 1, i, -1, S - 2, "White Concrete"); add(1, -1, i, S - 2, -1, i, "White Concrete") }
  add(11, -1, 11, 28, -1, 28, "White Concrete")
  add(12, -1, 12, 27, -1, 27, "Gray Concrete")
  frame(add, S, STAGES.tower.height, [-1, 7, 15, 24, 32, S])

  // 中央タワー: 1 階 (高さ 4)・2 階 (9)・3 階 (14)
  deck(add, 13, 13, 26, 26, 4, "Cyan Concrete", "Cyan Neon")
  deck(add, 15, 15, 24, 24, 9, "Yellow Concrete", "Yellow Neon")
  deck(add, 17, 17, 22, 22, 14, "Red Concrete", "Red Neon")
  both(24, 4, 19, 25, 4, 20, "Air")      // 1 階の抜け穴
  both(19, 9, 22, 20, 9, 23, "Air")      // 2 階の抜け穴
  add(18, 0, 18, 21, 13, 21, "White Concrete")
  for (const y of [2, 7, 12]) add(18, y, 18, 21, y, 21, "Light Blue Neon")

  // タワーの階段
  for (let i = 0; i < 5; i++) {
    both(11, Math.max(0, i - 1), 14 + i * 2, 12, i, 15 + i * 2, "Light Gray Concrete")           // 地上 → 1 階
    both(15 + i * 2, Math.max(5, 4 + i), 13, 16 + i * 2, 5 + i, 14, "Light Gray Concrete")       // 1 階 → 2 階
  }
  for (const [z1, z2, y] of [[15, 16, 10], [17, 18, 11], [19, 19, 12], [20, 20, 13], [21, 22, 14]]) {
    both(15, Math.max(10, y - 1), z1, 16, y, z2, "Light Gray Concrete")                           // 2 階 → 3 階
  }

  // 太い柱 2 本 (途中に足場の輪)
  both(8, 0, 8, 10, 17, 10, "White Concrete")
  deck(both, 7, 7, 11, 11, 8, "White Concrete", "Purple Neon")
  both(8, 13, 8, 10, 13, 10, "Purple Neon")
  both(8, 17, 8, 10, 17, 10, "Purple Neon")
  both(9, 17, 9, 9, 17, 9, "White Concrete")
  // 3 階から柱の上への飛び石
  both(14, 15, 14, 16, 15, 16, "White Neon")
  both(11, 16, 11, 12, 16, 12, "White Neon")

  // 向かい合う 2 すみの台 (高さ 5) と階段。色で方角が分かる
  const corner = [["Red", (o) => o], ["Orange", rot]]
  for (const [c, f] of corner) {
    const put = (...o) => ops.push(f(o))
    deck(put, 0, 0, 5, 5, 5, c + " Concrete", c + " Neon")
    put(5, 0, 5, 5, 4, 5, c + " Concrete")
    for (let i = 0; i < 5; i++) put(6, Math.max(0, i - 1), 12 - i * 2, 7, i, 13 - i * 2, c + " Concrete")
    for (let i = 0; i < 4; i++) put(0, 5 + i, 6 + i * 2, 1, 6 + i, 7 + i * 2, c + " Concrete")    // 高いバルコニーへ
  }
  // 南北の壁のバルコニー (高さ 5) と東西の壁のバルコニー (高さ 10)
  both(6, 5, 0, 33, 5, 2, "Light Gray Concrete")
  both(6, 5, 2, 33, 5, 2, "Magenta Neon")
  both(0, 10, 14, 2, 10, 25, "Light Gray Concrete")
  both(2, 10, 14, 2, 10, 25, "Magenta Neon")
  // 連絡橋
  both(3, 9, 19, 14, 9, 20, "Glass")

  // 地上: 壁キック用の 2 枚壁を 1 組と、ジャンプ台
  for (const x of [17, 22]) {
    add(x, 0, 5, x, 7, 9, "Gray Concrete")
    add(x, 7, 5, x, 7, 9, "Lime Neon")
  }
  both(12, 0, 6, 12, 0, 6, "Strong Jump Pad")
  return ops
}

// --- クロスボックス (せまい箱。中央の台・四方の足場・上の通路が近い) ---
function boxPlan() {
  const S = STAGES.box.base
  const { ops, add, both, deck } = draft(S, STAGES.box.height)
  add(0, -1, 0, S - 1, -1, S - 1, "Orange Neon")
  add(1, -1, 1, S - 2, -1, S - 2, "Light Gray Concrete")
  add(11, -1, 1, 12, -1, S - 2, "White Concrete")
  add(1, -1, 11, S - 2, -1, 12, "White Concrete")
  frame(add, S, STAGES.box.height, [-1, 7, 16, S])

  // 中央の台 (高さ 4)。真ん中に抜け穴、上に小さな展望台 (高さ 9)
  deck(add, 8, 8, 15, 15, 4, "Orange Concrete", "Orange Neon")
  add(11, 4, 11, 12, 4, 12, "Air")
  deck(add, 10, 10, 13, 13, 9, "Red Concrete", "Red Neon")
  // 地上 → 中央の台
  for (let i = 0; i < 4; i++) both(6, Math.max(0, i - 1), 8 + i, 7, i, 8 + i, "Light Gray Concrete")
  // 中央の台 → 上の通路 (高さ 8)
  both(9, 5, 7, 10, 5, 7, "Light Gray Concrete")
  both(9, 5, 6, 10, 6, 6, "Light Gray Concrete")
  both(9, 6, 4, 10, 7, 5, "Light Gray Concrete")
  both(9, 8, 3, 10, 8, 3, "Light Gray Concrete")
  both(0, 8, 0, 23, 8, 2, "Cyan Concrete")
  both(0, 8, 2, 23, 8, 2, "Cyan Neon")
  both(12, 8, 4, 12, 8, 8, "White Neon")      // 展望台への平均台
  // 横の足場 (高さ 6) と橋
  both(0, 6, 9, 2, 6, 14, "Magenta Neon")
  both(0, 6, 10, 1, 6, 13, "Light Gray Concrete")
  both(3, 5, 13, 7, 5, 14, "Glass")
  // 壁キック用の柱 2 本
  both(4, 0, 4, 5, 9, 5, "White Concrete")
  both(4, 4, 4, 5, 4, 5, "Purple Neon")
  both(4, 9, 4, 5, 9, 5, "Purple Neon")
  // ジャンプ台
  both(11, 0, 3, 11, 0, 3, "Strong Jump Pad")
  return ops
}

// --- ツインシャフト (せまい縦穴。2 本のらせん階段が壁を登り、途中の輪とつながる) ---
function shaftPlan() {
  const S = STAGES.shaft.base
  const { ops, add, both, deck } = draft(S, STAGES.shaft.height)
  add(0, -1, 0, S - 1, -1, S - 1, "Purple Neon")
  add(1, -1, 1, S - 2, -1, S - 2, "Light Gray Concrete")
  add(6, -1, 6, 13, -1, 13, "White Concrete")
  frame(add, S, STAGES.shaft.height, [-1, 6, 13, S])

  // 中央の柱と、高さ 6・11 の輪 (四すみは抜け穴)、頂上 22
  add(8, 0, 8, 11, 21, 11, "White Concrete")
  for (const y of [3, 9, 14, 19]) add(8, y, 8, 11, y, 11, "Purple Neon")
  for (const [y, c] of [[6, "Cyan"], [11, "Yellow"]]) {
    deck(add, 6, 6, 13, 13, y, c + " Concrete", c + " Neon")
    add(8, y, 8, 11, y, 11, "White Concrete")
    for (const x of [6, 12]) for (const z of [6, 12]) add(x, y, z, x + 1, y, z + 1, "Air")
  }
  deck(add, 6, 6, 13, 13, 22, "Red Concrete", "Red Neon")

  // らせん: 地上 → 3 → 8 → 13 → 18 → 頂上。向かい側にもう 1 本
  both(0, 0, 6, 1, 0, 6, "Light Gray Concrete")
  both(0, 0, 5, 1, 1, 5, "Light Gray Concrete")
  both(0, 0, 4, 1, 2, 4, "Light Gray Concrete")
  for (const [y, c] of [[3, "Cyan"], [13, "Orange"]]) {
    both(0, y, 0, 3, y, 3, c + " Neon")
    both(0, y, 0, 2, y, 2, c + " Concrete")
    both(16, y + 5, 0, 19, y + 5, 3, "Yellow Neon")
    both(17, y + 5, 0, 19, y + 5, 2, "Yellow Concrete")
    for (let i = 0; i < 4; i++) both(4 + i * 3, y + 1 + i, 0, 6 + i * 3, y + 1 + i, 1, "Light Gray Concrete")
  }
  for (let i = 0; i < 4; i++) both(18, 9 + i, 4 + i * 3, 19, 9 + i, 6 + i * 3, "Light Gray Concrete")
  both(18, 19, 4, 19, 19, 5, "Light Gray Concrete")
  both(18, 20, 6, 19, 20, 7, "Light Gray Concrete")
  both(18, 21, 8, 19, 21, 10, "Light Gray Concrete")
  both(14, 21, 9, 17, 21, 10, "Glass")
  // らせんと輪をつなぐ橋
  both(10, 6, 2, 11, 6, 5, "Glass")
  both(14, 11, 10, 17, 11, 11, "Glass")
  // 地上
  both(5, 0, 5, 5, 0, 5, "Strong Jump Pad")
  return ops
}

// --- 練習部屋 (中央に人形、片側に壁キック用の壁、反対側にフックの的になる足場) ---
function practicePlan() {
  const { ops, add, deck } = draft(ROOM.size, ROOM.height)
  const S = ROOM.size
  add(0, -1, 0, S - 1, -1, S - 1, "Lime Neon")
  add(1, -1, 1, S - 2, -1, S - 2, "Light Gray Concrete")
  frame(add, S, ROOM.height, [-1, 7, 16, S])
  // 到着地点と人形の広場
  add(9, -1, 19, 14, -1, 21, "Lime Concrete")
  add(7, -1, 5, 16, -1, 14, "Lime Neon")
  add(8, -1, 6, 15, -1, 13, "Gray Concrete")
  // 壁キック用の 2 枚壁と、登った先の足場
  add(1, 0, 8, 1, 8, 13, "Purple Concrete")
  add(6, 0, 8, 6, 8, 13, "Purple Concrete")
  add(1, 8, 8, 1, 8, 13, "Purple Neon")
  add(6, 8, 8, 6, 8, 13, "Purple Neon")
  deck(add, 1, 14, 6, 17, 8, "Purple Concrete", "Purple Neon")
  // フックの的: 高さの違う足場
  deck(add, 19, 3, 22, 6, 4, "Red Concrete", "Red Neon")
  deck(add, 19, 9, 22, 12, 7, "Red Concrete", "Red Neon")
  deck(add, 19, 15, 22, 18, 10, "Red Concrete", "Red Neon")
  // ジャンプとダッシュ用の飛び石 (左奥から 1 つ目の足場へ)
  add(1, 0, 3, 2, 0, 4, "Yellow Concrete")
  add(1, 0, 1, 2, 1, 2, "Yellow Concrete")
  add(5, 2, 1, 6, 2, 2, "Yellow Neon")
  add(9, 3, 1, 10, 3, 2, "Yellow Neon")
  add(13, 4, 1, 14, 4, 2, "Yellow Neon")
  add(17, 4, 1, 18, 4, 2, "Yellow Neon")
  add(17, 0, 20, 17, 0, 20, "Strong Jump Pad")
  return ops
}

// --- ロビー (中央に Kit ショップ、左右に投票と練習部屋の案内役) ---
// 到着地点の床。checkMap が建築済みかどうかの目印に使うので、マップの版を上げたら色も変える
const SPAWN_BLOCK = "Blue Neon"

function lobbyPlan() {
  const ops = []
  const add = (...o) => ops.push(o)
  const L = LOBBY
  add(-1, -1, -1, L, LOBBY_H, L, "Glass")
  add(-1, -1, -1, L, 0, L, "White Concrete")
  add(0, 0, 0, L - 1, LOBBY_H - 1, L - 1, "Air")
  // 四すみの柱と天井の梁
  for (const x of [-1, L]) for (const z of [-1, L]) add(x, 0, z, x, LOBBY_H, z, "White Concrete")
  for (const i of [7, 14]) { add(i, LOBBY_H, -1, i, LOBBY_H, L, "White Concrete"); add(-1, LOBBY_H, i, L, LOBBY_H, i, "White Concrete") }
  for (const x of [0, L - 1]) for (const z of [0, L - 1]) { add(x, 0, z, x, LOBBY_H - 1, z, "White Concrete"); add(x, 3, z, x, 3, z, "Cyan Neon") }
  // 床: 縁取り、中央の広場、左右の台へ続く道
  add(0, -1, 0, L - 1, -1, L - 1, "Cyan Neon")
  add(1, -1, 1, L - 2, -1, L - 2, "White Concrete")
  add(3, -1, 10, 18, -1, 11, "Gray Concrete")
  add(6, -1, 5, 15, -1, 14, "Gray Concrete")
  add(7, -1, 6, 14, -1, 13, "Cyan Concrete")
  add(8, -1, 15, 13, -1, 17, SPAWN_BLOCK)
  // 案内役の台: 中央 = Kit、左右 = 投票と練習部屋
  add(9, 0, 9, 12, 0, 12, "Yellow Neon")
  add(10, 0, 10, 11, 0, 11, "Yellow Concrete")
  for (const [x, c] of [[1, "Light Blue"], [17, "Lime"]]) {
    add(x, 0, 9, x + 3, 0, 12, c + " Neon")
    add(x + 1, 0, 10, x + 2, 0, 11, c + " Concrete")
    const w = x < 10 ? 0 : L - 1
    add(w, 0, 8, w, 4, 13, c + " Concrete")
    add(w, 1, 9, w, 3, 12, c + " Neon")
  }
  // 待ち時間に登れる段と、アリーナを見渡せる台
  add(4, 0, 0, 5, 0, 1, "Lime Concrete")
  add(7, 0, 0, 8, 1, 1, "Yellow Concrete")
  add(10, 0, 0, 11, 2, 1, "Orange Concrete")
  add(13, 3, 0, 20, 3, 1, "Red Neon")
  add(14, 3, 0, 19, 3, 0, "Red Concrete")
  return ops
}
// 案内役。右クリックで page のショップを開く (run があればそちら)
const NPCS = [
  { key: "kit", name: "Kitショップ", p: [11, 1, 11], prompt: "Kitと称号を見る", head: "trader_black", color: COL.gold, page: "kit" },
  { key: "vote", name: "投票所", p: [3, 1, 11], prompt: "モードとステージに投票", head: "trader", color: COL.blue, page: "mode" },
  { key: "practice", name: "練習部屋", p: [19, 1, 11], prompt: "練習部屋に入る", head: "trader_blue", color: COL.green, run: (s) => enterPractice(s) },
]

// ----------------------------------------------------------------------------
// 12. 自動建築 (!buildmap)
// ----------------------------------------------------------------------------
// 設計図を縦横 CFG.wide 倍に広げる。隣り合う物は、広げた後も隣り合ったままになる
function grow(ops, base, size) {
  const k = size / base
  const edge = (v) => (v * 2 <= base ? Math.round(v * k) : size - Math.round((base - v) * k))   // 端数は中心をはさんで対称に丸める
  const lo = (v) => (v < 0 ? -1 : v >= base ? size : edge(v))
  const hi = (v) => (v < 0 ? -1 : v >= base ? size : edge(v + 1) - 1)
  return ops.map((o) => [lo(o[0]), o[1], lo(o[2]), hi(o[3]), o[4], hi(o[5]), o[6]])
}
function region(base, size, h, plan) {
  const s = size + 2
  return { base, s, h: h + 2, plan, cells: new Array(s * s * (h + 2)).fill(0), names: ["Air"], op: 0, y: null }
}
// 前の版や前の設定で同じ arena に建てた建物。今の建物と重ならない所を空気に戻す
function oldRegions() {
  const k = String(call("getLobbyDbValue", "pta_map") || "").split(",").map(Number)
  const a = CFG.arena
  if (k.length < 16 || k.some((v) => !isFinite(v)) || k[1] !== a.x || k[2] !== a.y || k[3] !== a.z) return []
  const h = [22, 14, 26, 14, 8].map((v, i) => Math.max(v, k[16 + i] || 0))   // tower, box, shaft, practice, lobby
  const w = k[21] || 1
  return [[0, 40 * w, h[0]], [7, 24 * w, h[1]], [10, 20 * w, h[2]], [13, 24, h[3]], [4, 22, h[4]]].map(([i, size, top]) => ({
    base: i ? [a.x + k[i], a.y + k[i + 1], a.z + k[i + 2]] : [a.x, a.y, a.z],
    s: Math.round(size) + 2, h: top + 2, plan: [], op: 0, old: true,
  }))
}
const covers = (r, x, y, z) => x >= r.base[0] - 1 && x < r.base[0] - 1 + r.s && z >= r.base[2] - 1 && z < r.base[2] - 1 + r.s && y >= r.base[1] - 1 && y < r.base[1] - 1 + r.h
function startBuild(s) {
  if (build) return say(s, "すでに建築中です (" + buildPercent() + "%)", COL.gray)
  if (rooms.length) return say(s, "試合中は建築できません。!stop で終了してください", COL.red)
  build = {
    by: s.id, phase: "plan", at: 0, placed: 0, skipped: 0, done: 0, total: 0, jobs: [], waitSince: 0,
    regions: [region(lp(0, 0, 0), LOBBY, LOBBY_H, lobbyPlan()), ...STAGE_KEYS.map((k) => region(at(STAGES[k].at, 0, 0, 0), STAGES[k].size, STAGES[k].height, grow(STAGES[k].plan(), STAGES[k].base, STAGES[k].size))),
      region(at(ROOM.at, 0, 0, 0), ROOM.size, ROOM.height, practicePlan())],
  }
  build.fresh = build.regions.slice()
  for (const r of oldRegions()) {
    const [x, y, z] = r.base
    if (!build.fresh.some((n) => covers(n, x - 1, y - 1, z - 1) && covers(n, x + r.s - 2, y + r.h - 2, z + r.s - 2))) build.regions.push(r)
  }
  lobbyEndsAt = 0
  for (const o of trainees()) enterLobby(o)
  holdAt(s, lp(...LOBBY_SPAWN))
  sayAll("マップを建築しています。少し待ってください。", COL.gold)
}
const buildPercent = () => (build && build.total ? fl((build.done / build.total) * 100) : 0)

// 1 段目: 設計図を配列に塗る
function planStep() {
  let budget = 9000
  for (; build.at < build.regions.length; build.at++) {
    const r = build.regions[build.at]
    for (; r.op < r.plan.length; r.op++) {
      if (budget <= 0) return
      const [x1, y1, z1, x2, y2, z2, name] = r.plan[r.op]
      let c = r.names.indexOf(name)
      if (c < 0) c = r.names.push(name) - 1
      // 大きな直方体は、1 段ずつ数 tick に分けて塗る
      for (let y = r.y === null ? y1 + 1 : r.y; y <= y2 + 1; y++) {
        if (budget <= 0) { r.y = y; return }
        for (let z = z1 + 1; z <= z2 + 1; z++) {
          const row = (y * r.s + z) * r.s
          for (let x = x1 + 1; x <= x2 + 1; x++) r.cells[row + x] = c
        }
        budget -= (x2 - x1 + 1) * (z2 - z1 + 1)
      }
      r.y = null
    }
  }
  // 2 段目: チャンク (32 ブロック) ごとの作業に分ける
  for (const r of build.regions) {
    const lo = [r.base[0] - 1, r.base[1] - 1, r.base[2] - 1]
    const hi = [lo[0] + r.s - 1, lo[1] + r.h - 1, lo[2] + r.s - 1]
    const c = lo.map((v) => fl(v / 32))
    for (let cy = c[1]; cy * 32 <= hi[1]; cy++) for (let cx = c[0]; cx * 32 <= hi[0]; cx++) for (let cz = c[2]; cz * 32 <= hi[2]; cz++) {
      const a = [cx, cy, cz].map((v, i) => Math.max(lo[i], v * 32))
      const b = [cx, cy, cz].map((v, i) => Math.min(hi[i], v * 32 + 31))
      const n = (b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1)
      build.jobs.push({ r, lo, a, b, n, i: 0 })
      build.total += n
    }
  }
  build.phase = "place"
}
// 3 段目: 違っているマスだけ置く。読み込まれていないチャンクは後回しにする
function placeStep() {
  let put = CFG.buildPerTick
  let scan = CFG.scanPerTick
  let waits = 0
  while (build.jobs.length && put > 0 && scan > 0 && waits < build.jobs.length) {
    const j = build.jobs[0]
    const w = j.b[0] - j.a[0] + 1, d = j.b[2] - j.a[2] + 1
    if (!call("isBlockInLoadedChunk", j.a[0], j.a[1], j.a[2]) || !call("isBlockInLoadedChunk", j.b[0], j.b[1], j.b[2])) {
      build.jobs.push(build.jobs.shift())
      waits++
      continue
    }
    build.waitSince = 0
    for (; j.i < j.n && put > 0 && scan > 0; j.i++, scan--, build.done++) {
      if ((scan & 63) === 0 && api.isNearInterrupt()) return
      const x = j.a[0] + (j.i % w), z = j.a[2] + (fl(j.i / w) % d), y = j.a[1] + fl(j.i / (w * d))
      if (j.r.old && build.fresh.some((r) => covers(r, x, y, z))) continue
      const want = j.r.old ? "Air" : j.r.names[j.r.cells[((y - j.lo[1]) * j.r.s + z - j.lo[2]) * j.r.s + x - j.lo[0]]]
      const have = call("getBlock", x, y, z)
      if (have === want) continue
      if (have === "Unloaded") break
      call("setBlock", x, y, z, want)
      build.placed++
      put--
    }
    if (j.i >= j.n) build.jobs.shift()
    else if (put > 0 && scan > 0) { build.jobs.push(build.jobs.shift()); waits++ }
  }
  if (!build.jobs.length) return finishBuild()
  if (waits >= build.jobs.length) waitForChunk()
}
// 残りが全部未読み込みなら、実行者をその場所へ動かして読み込ませる。だめなら飛ばす
function waitForChunk() {
  const t = now()
  if (!build.waitSince) { build.waitSince = t; build.moved = false; return }
  const s = P[build.by]
  const j = build.jobs[0]
  if (t - build.waitSince > 1500 && s && !build.moved) {
    build.moved = true
    holdAt(s, [(j.a[0] + j.b[0]) / 2, j.b[1] + 3, (j.a[2] + j.b[2]) / 2])
  }
  if (t - build.waitSince > CFG.chunkWaitMs) {
    build.jobs.shift()
    build.skipped += j.n - j.i
    build.done += j.n - j.i
    build.waitSince = 0
  }
}
function finishBuild() {
  const b = build
  build = null
  const by = P[b.by]
  mapPartial = b.skipped > 0
  if (b.skipped) {
    if (by) {
      release(by)
      say(by, "一部のチャンクが読み込まれず、" + b.skipped + " マスを飛ばしました。もう一度 !buildmap を実行してください。", COL.red)
    }
  } else {
    mapReady = true
    call("setLobbyDbValue", "pta_map", mapKey())
    sayAll("マップ完成! (" + b.placed + " ブロックを設置)", COL.green)
  }
  removeNpc()
  if (mapReady) for (const s of all()) enterLobby(s)
}
const mapKey = () => [MAP_VERSION].concat(...[CFG.arena, CFG.lobby, CFG.box, CFG.shaft, CFG.practice, CFG.ceiling].map((o) => Object.keys(o).map((k) => o[k])), CFG.wide).join(",")

// 建築済みかどうか。保存した印が無くても、ロビーの床があれば建築済みとみなす
function checkMap() {
  if (mapReady || build) return
  const before = mapReady
  mapReady = guard("map", () => api.getLobbyDbValue("pta_map") === mapKey(), false)
  if (!mapReady && !mapPartial) {
    const a = lp(LOBBY_SPAWN[0], -1, LOBBY_SPAWN[2])
    if (call("isBlockInLoadedChunk", fl(a[0]), a[1], fl(a[2])) && call("getBlock", fl(a[0]), a[1], fl(a[2])) === SPAWN_BLOCK) mapReady = true
  }
  if (mapReady && before !== null) for (const s of all()) if (!s.inMatch) enterLobby(s)
}

// 建築済みの印があるのに床が無い (ワールドを作り直した等)。全員を元の場所へ戻す
function mapLost() {
  mapReady = false
  call("setLobbyDbValue", "pta_map", "")
  for (const s of all()) {
    s.ready = false
    quitPractice(s)
    if (!s.hold) continue
    release(s)
    teleport(s, s.joinPos)
    if (isAdmin(s)) say(s, "マップが見つかりません。!buildmap を実行してください。", COL.gold)
  }
}

// --- 案内役 ---
const OLD_NPC = /^(投票: |ショップ \/ 投票)/   // 前の版の NPC と看板
function removeNpc() {
  const names = NPCS.map((k) => k.name)
  for (const e of call("getEntitiesInRect", lp(-1, -1, -1), lp(LOBBY + 1, LOBBY_H, LOBBY + 1)) || []) {
    if (P[e]) continue
    const name = String(call("getEntityName", e))
    if (names.indexOf(name) >= 0 || OLD_NPC.test(name)) call("deleteMeshEntity", e)
  }
  npcIds = {}
}
function ensureNpc() {
  if (!mapReady || build) return
  const o = lp(...NPCS[0].p)
  if (!call("isBlockInLoadedChunk", fl(o[0]), o[1], fl(o[2]))) return
  if (!Object.keys(npcIds).length) removeNpc()   // コードを読み込み直したときに残った古い NPC を消す
  for (const k of NPCS) {
    if (npcIds[k.key]) continue
    const e = call("attemptCreateMeshEntity", "Person", { size: 1, pose: "standing", textures: { head: k.head } }, k.name)
    if (!e) continue
    npcIds[k.key] = e
    const p = lp(...k.p)
    call("setPosition", e, p[0], p[1], p[2])
    const set = { canAttack: false, interactable: true, interactionPrompt: k.prompt, nameTagInfo: { content: [txt(k.name, k.color)], subtitle: [txt("右クリック", COL.gray)] } }
    for (const n in set) share(e, n, set[n])
  }
}

// ----------------------------------------------------------------------------
// 13. 入退室と毎 tick の処理
// ----------------------------------------------------------------------------
// スコアボードの見出しと、ショップのページ名
function labels(s) {
  const id = s.id
  call("setClientOption", id, "lobbyLeaderboardInfo", {
    name: { displayName: "名前", sortPriority: 0 }, title: { displayName: "称号", sortPriority: 1 }, role: { displayName: "役割", sortPriority: 2 },
    kit: { displayName: "Kit", sortPriority: 3 }, coins: { displayName: "コイン", sortPriority: 4 }, wins: { displayName: "勝利", sortPriority: 5 }, tags: { displayName: "タッチ", sortPriority: 6 },
  })
  call("configureShopCategoryForPlayer", id, "kit", { customTitle: "Kit", autoSelectCategory: true, sortPriority: 4 })
  call("configureShopCategoryForPlayer", id, "mode", { customTitle: "モード投票", sortPriority: 3 })
  call("configureShopCategoryForPlayer", id, "stage", { customTitle: "ステージ投票", sortPriority: 2 })
  call("configureShopCategoryForPlayer", id, "title", { customTitle: "称号", sortPriority: 1 })
  call("configureShopCategoryForPlayer", id, "practice", { customTitle: "練習部屋", sortPriority: 0 })
  for (const k in RANKS) call("configureShopCategoryForPlayer", id, RANKS[k].page, { customTitle: RANKS[k].title, sortPriority: k === "wins" ? -1 : -2 })
  call("configureShopCategoryForPlayer", id, "language", { customTitle: "言語 / Language", sortPriority: -3 })
}
function addPlayer(id) {
  if (P[id]) return
  const s = newPlayer(id)
  s.joinPos = s.pos.slice()
  P[id] = s
  loadPlayer(s)
  if (mapReady === null) checkMap()
  labels(s)
  // 攻撃をタッチとして受け取るため、お互いを攻撃できるようにする (ダメージは無効)
  call("setTargetedPlayerSettingForEveryone", id, "canAttack", true, true)
  call("setEveryoneSettingForPlayer", id, "canAttack", true, true)
  // 途中でコードを読み込み直したときに残っている効果と飾りを消す
  for (const e of ["Speed", "Slowness", "Invisible"]) call("removeEffect", id, e)
  for (const n of ["HeadMesh", "TorsoNode"]) call("updateEntityNodeMeshAttachment", id, n, null)
  call("setCurrency", id, "coins", { amount: s.coins, icon: "coins", iconColour: "gold", persistent: false })
  enterLobby(s)
  if (mapReady) say(s, "PARKOUR TAG ARENA へようこそ。アイテムかNPCを右クリックすると、Kit・投票・称号・練習部屋を使えます。", COL.gold)
  else if (isAdmin(s)) say(s, "マップが未建築です。!buildmap を実行してください。", COL.gold)
  if (s.lang !== "ja") { showShared(s); laterFor(s, 2000, () => showShared(s)) }
  // 言語をまだ選んでいない人には、最初に選ぶ画面を出す (もう自分でショップを開いた人には出さない)
  if (!s.langSet) laterFor(s, 2000, () => { if (!s.langSet && !s.shopAt && !s.inMatch && !s.practice) call("openShop", s.id, false, "language") })
}
function removePlayer(id) {
  const s = P[id]
  if (!s) return
  if (s.room && !s.room.solo && s.room.phase !== "result") s.st.streak = 0   // 途中退出で連勝を守れないようにする
  savePlayer(s)
  delete P[id]
  delete shared[id]
  if (votes.mode[id] || votes.stage[id]) { delete votes.mode[id]; delete votes.stage[id]; votesChanged() }
  inRoom(s.room, () => leaveMatch(s))
}

function everySecond() {
  const ids = call("getPlayerIds") || []
  for (const id of ids) guard("add", () => addPlayer(id))
  for (const id in P) if (ids.indexOf(id) < 0) guard("remove", () => removePlayer(id))
  checkMap()
  guard("rank", updateRanking)
  guard("npc", ensureNpc)
  for (const m of rooms.slice()) guard("matchSecond", () => inRoom(m, matchSecond))
  guard("lobbySecond", lobbySecond)
  for (const s of all()) {
    if (!s.inMatch) guard("keep", () => keepInLobby(s))
    guard("hud", () => updateHud(s))
    guard("save", () => savePlayer(s))
  }
}

tick = () => {
  guard("tick", () => {
    clock = api.now()
    tickN++
    for (const s of all()) {
      const p = call("getPosition", s.id)
      s.prev = s.pos
      if (p) s.pos = p
      if (s.hold) keepHold(s)
      else if (s.role === "frozen" && s.anchor) keepFrozen(s)
      syncMove(s)
    }
    runTasks()
    if (build) guard("build", build.phase === "plan" ? planStep : placeStep)
    if (temps.length) guard("temps", tickTemps)
    if (traps.length) guard("traps", tickTraps)
    if (portals.length) guard("portals", tickPortals)
    if (fires.length) guard("fires", tickFires)
    for (const m of rooms.slice()) guard("match", () => inRoom(m, matchTick))
    guard("practice", tickPractice)
    if (now() >= nextSecAt) { nextSecAt = now() + 1000; everySecond() } else {
      for (const s of all()) if (s.hudDirty || (s.flashUntil && s.flashUntil < now())) {
        if (s.flashUntil < now()) s.flashUntil = 0
        guard("hud", () => updateHud(s))
      }
    }
  })
}

// ----------------------------------------------------------------------------
// 14. イベント
// ----------------------------------------------------------------------------
onPlayerJoin = (id) => { guard("join", () => addPlayer(id)) }
onPlayerLeave = (id) => { guard("leave", () => removePlayer(id)) }

// 攻撃 = タッチ。ダメージとノックバックは常に無効
onPlayerDamagingOtherPlayer = (attacker, victim) => {
  guardFor("hit", attacker, () => tryTouch(P[attacker], P[victim], "hit"))
  return "preventDamage"
}
onPlayerReceivingKnockback = () => 0

// 落下で体力が尽きても死なせず、短い足止めだけにする
onAttemptKillPlayer = (id) => {
  guardFor("kill", id, () => {
    const s = P[id]
    if (!s) return
    call("setHealth", id, 100)
    if (playing(s)) { slow(s, 0.5, 1500); big(s, "着地失敗!", COL.red, 32); sound(s, "fallsmall", 0.8, 0.8) }
  })
  return "preventDeath"
}
onRespawnRequest = () => (mapReady ? lp(...LOBBY_SPAWN) : undefined)

function rightClick(id, target) {
  const s = P[id]
  if (!s) return
  const slot = call("getSelectedInventorySlotI", id)
  if (s.practice && slot === 2) return openShop(s, "practice")
  if (s.practice && slot === 3) { s.shopAt = now(); return enterLobby(s) }   // 1 回の右クリックが二重に届いても、ロビーの 1 番 (ショップ) を開かない
  if (s.role === "spec") {
    if (slot === 3 && leaveSpec(s)) s.shopAt = now()
    if (slot === 4) enterPractice(s)
    return
  }
  if (s.practice && slot === 4) return toggleJoin(s)
  if (s.inMatch || s.practice) return useItem(s, slot === 0 && byItem(KITS[s.mKit]) ? "main" : "sub")
  if (!mapReady) return
  const k = (target && NPCS.filter((n) => npcIds[n.key] === target)[0]) || LOBBY_ITEMS[slot]
  if (!k && slot === RANK_SLOT) return openShop(s, "rankWins")
  if (!k && slot === LANG_SLOT) return openShop(s, "language")
  if (!k) return slot === LOBBY_ITEMS.length ? toggleJoin(s) : undefined
  if (k.run) k.run(s)
  else openShop(s, k.page)
}
onPlayerAltAction = (id, x, y, z, block, target) => { guardFor("alt", id, () => rightClick(id, target)) }
onPlayerClick = (id, wasAlt, x, y, z, block, target) => { if (wasAlt) guardFor("click", id, () => rightClick(id, target)) }
onPlayerPressedButton = (id, button) => {
  guardFor("button", id, () => {
    if (!playing(P[id])) return
    if (button === "main") moveButton(P[id])
    if (button === "sub") useItem(P[id], "sub")
  })
}
onPlayerJump = (id) => {
  guardFor("jump", id, () => { if (P[id]) onJump(P[id]) })
}
onBlockStandStart = (id, x, y, z, block) => {
  if (block !== "Block of Emerald") return
  guardFor("stand", id, () => {
    const s = P[id]
    if (playing(s) && temps.some((g) => g.kind === "pad" && g.cells.some((c) => c[0] === x && c[1] === y && c[2] === z))) bounce(s)
  })
}

onPlayerBoughtShopItem = (id, category, item) => {
  guardFor("shop", id, () => {
    const s = P[id]
    if (!s) return
    if (category === "kit") chooseKit(s, item)
    if (BALLOTS[category]) vote(s, category, item)
    if (category === "title") chooseTitle(s, item)
    if (category === "language") setLang(s, item)
    if (category === "practice" && KITS[item]) enterPractice(s, item)
  })
}

// ブロックの変更は、試合外で creative の管理者だけに許可する
onPlayerAttemptChangeBlock = (id) => {
  const ok = guard("change", () => !!P[id] && isBuilder(P[id]), false)
  if (!ok) return "preventChange"
}
onPlayerDropItem = (id) => {
  if (mapReady) return "preventDrop"
}
onEntityDeleted = (id) => {
  delete shared[id]
  for (const k in npcIds) if (npcIds[k] === id) delete npcIds[k]
  dummies = dummies.filter((d) => d.id !== id)
}
doPeriodicSave = () => { for (const s of all()) savePlayer(s) }
onClose = () => { for (const s of all()) savePlayer(s) }

// ----------------------------------------------------------------------------
// 15. コマンド
// ----------------------------------------------------------------------------
const findMode = (w) => MODE_KEYS.filter((k, i) => k === String(w).toLowerCase() || MODES[k].name === w || String(i + 1) === w)[0]
const findStage = (w) => STAGE_KEYS.filter((k, i) => k === String(w).toLowerCase() || STAGES[k].name === w || String(i + 1) === w)[0]
const findKit = (w) => KIT_KEYS.filter((k) => k === String(w).toLowerCase() || KITS[k].name === w)[0]

const COMMANDS = {
  help(s) {
    say(s, "!shop  Kitショップ   !vote <モード>  !stage <ステージ>  投票   !kit <Kit>  装備   !title  称号   !practice [Kit]  練習部屋の出入り   !lobby  ロビーへ戻る   !stats  記録   !rank  ランキング   !afk  試合への参加の切り替え   !lang  言語", COL.gray)
    say(s, "モード: " + MODE_KEYS.map((k, i) => (i + 1) + "=" + MODES[k].name).join("  "), COL.gray)
    say(s, "ステージ: " + STAGE_KEYS.map((k, i) => (i + 1) + "=" + STAGES[k].name).join("  "), COL.gray)
    if (isAdmin(s)) say(s, "管理者: !buildmap  !start [モード] [ステージ]  !stop  !coins [名前] <数>  !debug", COL.gold)
  },
  shop(s) { openShop(s, "kit") },
  vote(s, a) {
    const key = findMode(a[0])
    if (key) vote(s, "mode", key)
    else openShop(s, "mode")
  },
  stage(s, a) {
    const key = findStage(a[0])
    if (key) vote(s, "stage", key)
    else openShop(s, "stage")
  },
  title(s, a) {
    const t = TITLES.filter((k) => k.key === a[0] || k.name === a[0])[0]
    if (t) chooseTitle(s, t.key)
    else openShop(s, "title")
  },
  kit(s, a) {
    const key = findKit(a[0])
    if (!key) say(s, "Kit: " + KIT_KEYS.map((k) => k + "=" + KITS[k].name).join("  "), COL.gray)
    else chooseKit(s, key)
  },
  practice(s, a) {
    if (s.practice && !a[0]) return enterLobby(s)
    const key = findKit(a[0])
    if (a[0] && !key) return COMMANDS.kit(s, [])
    enterPractice(s, key)
  },
  stats(s) { say(s, "コイン " + s.coins + "   勝利 " + s.wins + "   タッチ " + s.tags + "   最高 " + s.st.bestStreak + "連勝   Kit " + s.kits.length + "/" + KIT_KEYS.length + "   最高コンボ " + s.st.bestCombo + "   称号 " + s.titles.length + "/" + TITLES.length, COL.gold) },
  lobby(s) {
    if (s.practice) return enterLobby(s)
    if (s.inMatch && !leaveSpec(s)) say(s, "試合中はロビーへ戻れません", COL.gray)
  },
  rank(s, a) { openShop(s, a[0] === "tags" || a[0] === "タッチ" ? "rankTags" : "rankWins") },
  afk: toggleJoin,
  lang(s, a) {
    const w = String(a[0] || "").toLowerCase()
    const key = Object.keys(LANGS).filter((k) => k === w || LANGS[k].name.toLowerCase() === w)[0]
    if (key) setLang(s, key)
    else openShop(s, "language")
  },
}
const ADMIN_COMMANDS = {
  buildmap(s) { startBuild(s) },
  start(s, a) {
    if (!mapReady || build) return say(s, "先に !buildmap でマップを作ってください", COL.red)
    const list = waiting()
    if (!list.length) return say(s, "参加できるプレイヤーがいません", COL.red)
    if (!freeStages().length) return say(s, "空いているステージがありません", COL.red)
    const key = a[0] ? findMode(a[0]) : decideMode()
    if (!key) return say(s, "モード: " + MODE_KEYS.map((k, i) => (i + 1) + "=" + k).join("  "), COL.red)
    const where = a[1] ? findStage(a[1]) : decideStage()
    if (!where) return say(s, "ステージ: " + STAGE_KEYS.map((k, i) => (i + 1) + "=" + k).join("  "), COL.red)
    if (isBusy("stage", where)) return say(s, STAGES[where].name + " は試合中です。ほかのステージを選んでください", COL.red)
    startMatch(key, where, list)
    clearVotes()
  },
  stop(s) {
    // 試合に出ているならその部屋だけ、ロビーからなら全部の部屋を止める
    if (!rooms.length) return say(s, "試合中ではありません", COL.red)
    for (const m of M ? [M] : rooms.slice()) inRoom(m, () => { sayHere("管理者が試合を中止しました", COL.gray); closeMatch() })
  },
  coins(s, a) {
    const n = fl(Number(a[a.length - 1]))
    const name = a.slice(0, -1).join(" ")
    const to = name ? all().filter((o) => o.name.toLowerCase() === name.toLowerCase())[0] : s
    if (!a.length || !isFinite(n)) return say(s, "使い方: !coins [名前] <数>", COL.red)
    if (!to) return say(s, name + " はいません", COL.red)
    addCoins(to, n)
    savePlayer(to)
    say(s, to.name + " のコイン: " + to.coins, COL.gold)
  },
  debug(s) {
    say(s, "map=" + mapReady + " rooms=" + (rooms.map((m) => m.mode + "/" + m.phase + "/" + m.ids.length).join(",") || "-") + " players=" + all().length + " tasks=" + tasks.length + " temps=" + temps.length + " errors=" + errCount, COL.gray)
    for (const e of errs.slice(-5)) say(s, e, COL.red)
  },
}
onPlayerChat = (id, message) => {
  const s = P[id]
  const m = String(message).trim()
  if (!s || (m[0] !== "!" && m[0] !== "！")) return
  guardFor("command", id, () => {
    const a = m.slice(1).trim().split(/\s+/)
    const name = a.shift().toLowerCase()
    if (Object.prototype.hasOwnProperty.call(COMMANDS, name)) return COMMANDS[name](s, a)
    if (Object.prototype.hasOwnProperty.call(ADMIN_COMMANDS, name)) {
      return isAdmin(s) ? ADMIN_COMMANDS[name](s, a) : say(s, "管理者だけが使えるコマンドです", COL.red)
    }
    say(s, "!help でコマンド一覧を表示します", COL.gray)
  })
  return false
}
