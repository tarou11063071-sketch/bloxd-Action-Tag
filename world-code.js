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
// ここから下は index.js を短くしたもの (9e8aec856bbc)。直すときは index.js を変えて node build.js を実行する
const LOBBY=22;const LOBBY_H=Math.max(8,CFG.ceiling.lobby);const MAP_VERSION=7;const COL={white:"#ffffff",gray:"#aab4c2",gold:"#ffd34d",red:"#ff4d4d",orange:"#ff9a3d",blue:"#4dc3ff",ice:"#a8ecff",
green:"#6dff8f",purple:"#c98bff",dark:"#7d8896"};const MODES={infection:{name:"増え鬼",color:COL.red,icon:"Red Concrete",text:"タッチされたら鬼になる。120秒逃げ切れば逃走者の勝ち。",start(e){startOni(e)},touch(e,t){
if(e.role!=="oni"||t.role!=="runner")return;credit(e,t,"タッチ成功!",COL.red);setRole(t,"oni");t.noTouchUntil=now()+700;big(t,"鬼になった!",COL.red,48);shake(t,.5,300)
;hitFx(t.pos,"redFirecrackerLarge","horrorAccent1",.8,1.2);tellOthers([e,t],t.name+" が鬼になった",COL.red);if(!withRole("runner").length)this.oniWin()},timeUp(){
endMatch(withRole("runner"),"逃走者の勝利!",COL.blue)},oniWin(){endMatch(withRole("oni").filter(e=>e.firstOni||e.mTags>0),"鬼の勝利!",COL.red)},left(){if(!withRole("runner").length)return this.oniWin()
;if(!withRole("oni").length)newOni(withRole("runner"))}},hot_potato:{name:"爆弾鬼ごっこ",color:COL.orange,icon:"Moonstone Explosive",text:"爆弾を押し付け合う。"+CFG.bombSec+"秒で爆発して脱落。最後の1人が勝ち。人数が多いほど爆弾が増える。",
start(e){for(const t of e)setRole(t,"alive");if(!M.solo)for(const t of shuffle(e).slice(0,bombCount(e.length)))giveBomb(t)},begin(){M.roundEndsAt=now()+CFG.bombSec*1e3},touch(e,t){
if(e.role!=="bomb"||t.role!=="alive"||now()<e.lockUntil||now()<t.lockUntil)return;if(M.roundEndsAt-now()<700)return;e.lockUntil=t.lockUntil=now()+CFG.passLockMs;credit(e,t,"爆弾を渡した!",COL.orange)
;setRole(e,"alive");boost(e,1.25,1e3);giveBomb(t);big(t,"爆弾を渡された!",COL.orange,48);shake(t,.5,300);hitFx(t.pos,"orangeFirecrackerSmall","zapAccent1",.8,1);tellOthers([e,t],t.name+" が爆弾持ち!",COL.orange)
},everyTick(){if(now()>=M.roundEndsAt)explode();else if(!withRole("bomb").length)nextBombs(players())},left(e){const t=withRole("alive").concat(withRole("bomb"))
;if(t.length<=1)return endMatch(t,(t[0]?t[0].name:"")+" の勝利!",COL.orange);if(e.role==="bomb"&&!withRole("bomb").length)nextBombs(t)
;if(!withRole("alive").length)for(const e of withRole("bomb").slice(bombCount(t.length)))setRole(e,"alive")}},freeze_tag:{name:"氷鬼",color:COL.ice,icon:"Ice",text:"タッチされたら氷漬け。味方のタッチで復活。全員凍れば鬼の勝ち。",
start(e){startOni(e)},touch(e,t,o){if(e.role==="oni"&&t.role==="runner"){credit(e,t,"氷漬けにした!",COL.ice);freeze(t);big(t,"氷漬け!",COL.ice,48);hitFx(t.pos,"lightBlueFirecrackerLarge","glass",.9,.9)
;tellOthers([e,t],t.name+" が氷漬け",COL.ice);if(!withRole("runner").length)this.oniWin()}else if(e.role==="runner"&&t.role==="frozen"){if(o==="near"&&now()<t.frozenAt+600)return;unfreeze(t)
;t.safeUntil=now()+1e3;pay(e,CFG.coin.touch,t,"rescue");if(!M.solo)e.st.rescues++;refund(e);big(e,"救出成功!",COL.green,40);big(t,"復活!",COL.green,48);hitFx(t.pos,"limeFirecrackerLarge","levelup",.8,1.2)
;tellOthers([e,t],e.name+" が "+t.name+" を救出",COL.green)}},timeUp(){endMatch(withRole("runner").concat(withRole("frozen")),"逃走者の勝利!",COL.blue)},oniWin(){endMatch(withRole("oni"),"鬼の勝利!",COL.red)},
left(){if(!withRole("oni").length){const e=withRole("runner");newOni(e.length?e:withRole("frozen"))}if(!withRole("runner").length)this.oniWin()}},crown_tag:{name:"王冠争奪戦",color:COL.gold,
icon:"Block of Gold",text:"王冠を持つと1秒で1ポイント。タッチで奪い取れ。最多得点が勝ち。",start(e){for(const t of e)setRole(t,"chaser");setRole(pick(e),"crown")},touch(e,t){
if(e.role!=="chaser"||t.role!=="crown"||now()<M.passLockUntil)return;M.passLockUntil=now()+CFG.passLockMs;credit(e,t,"王冠を奪った!",COL.gold);setRole(t,"chaser");setRole(e,"crown");e.crownSec=0
;boost(e,1.3,1500);big(t,"王冠を奪われた!",COL.red,48);hitFx(e.pos,"yellowFirecrackerLarge","trumpetFlare",.7,1.2);tellOthers([e,t],e.name+" が王冠を奪った",COL.gold)},everySec(){for(const e of withRole("crown")){
e.points++;e.crownSec++;e.hudDirty=true;if(!M.solo&&e.crownSec%CFG.coin.crownSec===0){e.st.earned+=CFG.coin.crown;addCoins(e,CFG.coin.crown)}sound(e,"exp_collect",.35,1.2)}},timeUp(){const e=players()
;const t=Math.max(...e.map(e=>e.points));const o=e.filter(e=>e.points===t);endMatch(o,o.map(e=>e.name).join(", ").slice(0,60)+" の勝利!  "+t+"pt",COL.gold)},left(){if(withRole("crown").length)return
;const e=pick(players());setRole(e,"crown");big(e,"王冠はあなたのもの!",COL.gold,40)}}};const MODE_KEYS=Object.keys(MODES);const ROLES={lobby:{label:"待機中",color:COL.gray,tag:""},practice:{label:"練習中",
color:COL.green,tag:"[練習] "},afk:{label:"不参加",color:COL.dark,tag:"[不参加] "},oni:{label:"鬼",color:COL.red,tag:"[鬼] ",tint:"#ff3b3b",hat:["Red Neon",.35],goal:"逃走者にタッチしろ!"},runner:{label:"逃走者",
color:COL.blue,tag:"",goal:"鬼から逃げろ!"},frozen:{label:"氷漬け",color:COL.ice,tag:"[氷漬け] ",tint:"#7fdfff",goal:""},bomb:{label:"爆弾持ち (鬼)",color:COL.orange,tag:"[爆弾] ",tint:"#ff8a1f",
hat:["Moonstone Explosive",.6],goal:"タッチして爆弾を渡せ!"},alive:{label:"逃走者",color:COL.blue,tag:"",goal:"爆弾持ちから逃げろ!"},crown:{label:"王冠",color:COL.gold,tag:"[王冠] ",tint:"#ffd34d",hat:["Block of Gold",.45],
goal:"王冠を守り抜け!"},chaser:{label:"挑戦者",color:COL.white,tag:"",goal:"王冠を奪い取れ!"},spec:{label:"観戦",color:COL.dark,tag:""}};const FAST_ROLES={oni:true,bomb:true};const SURVIVE_ROLES={runner:true,alive:true}
;const KITS={spider:{name:"スパイダー",price:0,color:COL.red,icon:"Copper Wire",passive:"落下ダメージ無効",noFall:true,main:{name:"スパイダー・フック",item:"Copper Wire",cd:1800,text:"見ている壁へ一気に飛ぶ (22ブロック)。飛行中にもう一度使うと切り離し",
use:useHook},sub:{name:"ウェブ・トラップ",item:"Cotton",cd:14e3,text:"周囲6ブロックの敵を2.5秒 強スロー",use:useWeb}},teleporter:{name:"テレポーター",price:250,color:COL.purple,icon:"Moonstone",passive:"なし",main:{
name:"ショート・ブリンク",item:"Moonstone",cd:2e3,text:"見ている向きへ7ブロック瞬間移動",use:useBlink},sub:{name:"スワップ",item:"Teleport Heart",cd:15e3,text:"見ている相手と位置を交換 (18ブロック)",use:useSwap}},chrono:{name:"クロノ",price:300,
color:COL.gold,icon:"Gold Clock",passive:"なし",double:true,main:{name:"タイムリワインド",item:"Wood Clock",cd:5e3,text:"3秒前の自分の位置へ戻る",use:useRewind},sub:{name:"タイムストップ領域",item:"Gold Clock",cd:15e3,
text:"周囲7ブロックの敵を2秒 スロー",use:useTimeStop}},engineer:{name:"エンジニア",price:200,color:COL.blue,icon:"Machine Parts",passive:"なし",main:{name:"バウンスパッド",item:"Machine Parts",cd:2500,
text:"足元に5秒残るジャンプ台を出して跳ねる",use:usePad},sub:{name:"スピードゲート",item:"Motor",cd:12e3,text:"踏むと3秒加速する床を6秒設置",use:useGate}},frost:{name:"フロスト",price:250,color:COL.ice,icon:"Ice",passive:"なし",main:{
name:"アイスブリッジ",item:"Ice",cd:4500,text:"前へ長い氷の道を4秒かけて大きく加速。地上なら坂、空中なら橋になる",use:useBridge},sub:{name:"氷結波",item:"Snow",cd:14e3,text:"前方14ブロックの敵を3.5秒 強スロー",use:useFrostWave}},guardian:{name:"ガーディアン",
price:250,color:COL.blue,icon:"Iron Bar",passive:"なし",main:{name:"ガードウォール",item:"Iron Bar",cd:6e3,text:"目の前に横5 高さ4の壁を4.5秒出して道をふさぐ",use:useWall},sub:{name:"バリア",item:"Moonstone Fragment",cd:18e3,
text:"3.5秒間 タッチを受けず、足も速くなる",use:useBarrier}},magnet:{name:"マグネット",price:300,color:COL.red,icon:"Rubellite",passive:"なし",main:{name:"マグネット・ダッシュ",item:"Rubellite",cd:4e3,
text:"見ている相手や仲間へ一気に飛び、2.5秒加速 (26ブロック)",use:useMagnetDash},sub:{name:"磁場",item:"Rubellite Fragment",cd:13e3,text:"周囲13ブロックの敵を、追う側なら引き寄せ、逃げる側なら押し返す。さらに1.5秒スロー",use:useField}},glider:{name:"グライダー",
price:250,color:COL.white,icon:"Diamond Fragment",passive:"落下ダメージ無効",noFall:true,main:{name:"グライド",item:"Diamond Fragment",cd:5e3,text:"地上でも空中でも飛び立ち、4秒間、見ている向きへ速く滑空する",use:useGlide},sub:{name:"上昇気流",
item:"Leather",cd:11e3,text:"自分と周囲8ブロックの仲間をとても高く打ち上げ、4秒加速",use:useUpdraft}},phantom:{name:"ファントム",price:300,color:COL.purple,icon:"Amethite",passive:"なし",main:{name:"すり抜けダッシュ",item:"Amethite",cd:3e3,
text:"前へ鋭く突進。目の前に壁があれば厚さ7ブロックまで通り抜ける",use:usePhase},sub:{name:"分身",item:"Amethite Fragment",cd:14e3,text:"分身を8体残し、自分は3秒 透明になって加速",use:useDecoys}},thunder:{name:"サンダー",price:300,color:COL.gold,
icon:"Gold Bar",passive:"落下ダメージ無効",noFall:true,main:{name:"急降下",item:"Gold Bar",cd:4500,text:"真下へ急降下 (地上なら跳び上がってから)。着地すると4秒大きく加速し、周囲6ブロックの敵を2秒 スロー",use:useDive},sub:{name:"落雷",item:"Gold Fragment",
cd:13e3,text:"見ている敵とその周囲5ブロックの敵を2.5秒 強スロー (26ブロック)",use:useBolt}},trapper:{name:"罠師",price:300,color:COL.ice,icon:"Iron Spikes",passive:"移動が速い",speed:1.12,main:{name:"氷の罠",item:"Iron Spikes",cd:4e3,
text:"足元に敵には見えない罠を置く (同時に3個、4個目で古い物が消える)。近づいた敵は3秒 光って氷漬けになる",use:useTrap},sub:{name:"一斉起爆",item:"Molten Cog",cd:14e3,text:"置いた罠の周囲5ブロックにいる敵を氷漬けにする",use:useTrapBlast}},portal:{name:"ポータル",price:300,
color:COL.blue,icon:"Blue Portal",passive:"なし",main:{name:"ポータル設置",item:"Blue Portal",cd:2500,text:"足元に入口を置き、別の場所にもう1つ置くとつながる (25秒)。入ると自分と味方だけが反対側へ飛び、2.5秒加速",use:usePortal},sub:{name:"緊急ワープ",
item:"Orange Portal",cd:12e3,text:"どこにいても、いちばん遠い自分のポータルへ飛ぶ。周囲5ブロックの味方も連れていく",use:useRecall}},flame:{name:"フレイム",price:300,color:COL.orange,icon:"Magma",passive:"なし",main:{name:"ファイアラン",item:"Magma",
cd:5500,text:"前へ飛び出して3.5秒 大きく加速し、走った跡に炎を残す。触れた敵は跳ね上がり、2秒スロー",use:useFlame},sub:{name:"炎の輪",item:"Red Torch",cd:14e3,text:"自分のまわりを半径4.5ブロックの炎で5秒囲む。通ろうとした敵は跳ね上がり、2秒スロー",use:useFireRing}},trickster:{
name:"トリックスター",price:350,color:COL.green,icon:"Jack o'Lantern",passive:"落下ダメージ無効",noFall:true,main:{name:"びっくり技",item:"Jack o'Lantern",cd:2500,trick:true,text:"使うたびに移動技が入れ替わる (6種類)。次に出る技はアイテムの名前に出る",
use:useTrick("main")},sub:{name:"びっくりスキル",item:"Carved Pumpkin",cd:11e3,trick:true,text:"使うたびにスキルが入れ替わる (5種類)。加速、透明、バリア、上昇気流、分身",use:useTrick("sub")}},runner:{name:"ランナー",price:0,color:COL.green,
icon:"Raw Voltite",passive:"移動が少し速い",speed:1.06,main:{name:"エアダッシュ",item:"Raw Voltite",cd:0,air:1,text:"見ている向きへ高速突進",use:useDash},sub:{name:"オーバードライブ",item:"Voltite Cell",cd:15e3,text:"4秒間 大幅に加速",
use:useOverdrive}},jumper:{name:"ジャンパー",price:150,color:COL.green,icon:"Serpentite",passive:"落下ダメージ無効",noFall:true,main:{name:"ホップブースト",item:"Serpentite",cd:0,air:2,text:"前へ大きく跳ねる3段ジャンプ",use:useHop},
sub:{name:"スーパージャンプ",item:"Serpentite Fragment",cd:1e4,text:"特大ジャンプ",use:useSuperJump}},ninja:{name:"ニンジャ",price:200,color:COL.purple,icon:"Iron Fragment",passive:"移動が少し速い",speed:1.05,main:{
name:"壁キック / シャドウステップ",item:"Iron Fragment",cd:0,air:1,text:"壁際は壁キック (何度でも)、壁が無ければ高速ステップ",use:useStep},sub:{name:"煙玉",item:"Coal",cd:14e3,text:"3秒間 透明 + 加速",use:useSmoke}},blaster:{name:"ブラスター",
price:250,color:COL.orange,icon:"Magmasteel",passive:"なし",main:{name:"ロケット・ジャンプ",item:"Magmasteel Fragment",cd:0,air:1,text:"爆風で前の上空へ飛ぶ",use:useRocket},sub:{name:"衝撃波",item:"Magmasteel",cd:12e3,
text:"周囲6ブロックの相手を吹き飛ばす",use:useShockwave}},bouncer:{name:"バウンサー",price:250,color:COL.green,icon:"Sponge",passive:"落下ダメージ無効",noFall:true,main:{name:"スーパーバウンド",item:"Sponge",cd:0,air:1,
text:"下へ急降下し、着地の反動で見ている向きへ高く跳ねる。跳ねている間にまた使える",use:useBall},sub:{name:"ボールモード",item:"Pink Concrete",cd:13e3,text:"5秒間 着地するたびに自動で跳ね、着地した周囲4ブロックの敵を1.5秒 スロー",use:useBallMode}}};const byItem=e=>e.main.cd>0
;const kitType=e=>byItem(e)?"アイテム型":"常時型"
;const kitText=e=>(byItem(e)?"1番のアイテム: "+e.main.name+" ("+e.main.cd/1e3+"秒)":"空中でジャンプ: "+e.main.name+" (着地するたび"+e.main.air+"回)")+"\n"+e.main.text+"\n"+(byItem(e)?"2":"1")+"番のアイテム: "+e.sub.name+" ("+e.sub.cd/1e3+"秒)\n"+e.sub.text+"\n特性: "+e.passive
;const KIT_KEYS=Object.keys(KITS);const FREE_KITS=KIT_KEYS.filter(e=>KITS[e].price===0);const STAGES={tower:{name:"ネオンタワー",color:COL.blue,icon:"Cyan Concrete",text:"いちばん広いステージ。3階建ての塔と太い柱。5人以上向き。",
at:{},base:40,height:Math.max(22,CFG.ceiling.tower),plan:towerPlan,players:[5,99],watch:[19.5,17,19.5],lead:[[19.5,15,18.5],[20.5,15,21.5],[18.5,15,21.5],[21.5,15,18.5]],
spawns:[[2.5,6,2.5],[37.5,6,37.5],[36.5,0,3.5],[3.5,0,36.5],[20,6,1.5],[20,6,38.5],[1.5,11,20],[38.5,11,20],[3.5,0,14.5],[36.5,0,25.5],[25.5,0,4.5],[14.5,0,35.5],[3.5,0,25.5],[36.5,0,14.5],[15.5,0,6.5],[24.5,0,33.5]]
},box:{name:"クロスボックス",color:COL.orange,icon:"Orange Concrete",text:"中くらいの箱。橋と台を行き来する接近戦。2〜6人向き。",at:CFG.box,base:24,height:Math.max(14,CFG.ceiling.box),plan:boxPlan,players:[2,7],watch:[12,10,12],
lead:[[10.5,10,10.5],[13.5,10,13.5],[10.5,10,13.5],[13.5,10,10.5]],
spawns:[[1.5,0,1.5],[22.5,0,22.5],[22.5,0,1.5],[1.5,0,22.5],[3.5,9,1.5],[20.5,9,22.5],[20.5,9,1.5],[3.5,9,22.5],[1.5,7,11.5],[22.5,7,12.5],[6.5,0,20.5],[17.5,0,3.5],[1.5,0,17.5],[22.5,0,6.5],[8.5,0,1.5],[15.5,0,22.5]]
},shaft:{name:"ツインシャフト",color:COL.purple,icon:"Purple Concrete",text:"いちばん小さくて高い縦穴。2本のらせん階段を上下に駆ける。2〜4人向き。",at:CFG.shaft,base:20,height:Math.max(26,CFG.ceiling.shaft),plan:shaftPlan,players:[2,4],
watch:[10,23,10],lead:[[8.5,23,8.5],[11.5,23,11.5],[8.5,23,11.5],[11.5,23,8.5]],
spawns:[[1.5,4,1.5],[18.5,4,18.5],[18.5,9,1.5],[1.5,9,18.5],[12.5,7,9.5],[7.5,7,10.5],[9.5,12,6.5],[10.5,12,13.5],[3.5,0,9.5],[16.5,0,10.5],[9.5,0,3.5],[10.5,0,16.5],[16.5,0,3.5],[3.5,0,16.5],[1.5,14,1.5],[18.5,14,18.5]]
}};const STAGE_KEYS=Object.keys(STAGES);for(const e of STAGE_KEYS){const t=STAGES[e];const o=e=>[e[0]*CFG.wide,e[1],e[2]*CFG.wide];t.size=Math.round(t.base*CFG.wide);t.watch=o(t.watch)
;t.lead=t.lead.map(o);t.spawns=t.spawns.map(o)}const P={};let rooms=[];let M=null;let tickN=0;let nextSecAt=0;let lobbyEndsAt=0;let votes={mode:{},stage:{}};let stage=STAGES.tower;let dummies=[]
;let sessionSeq=0;let tasks=[];let temps=[];let traps=[];let trapSeq=0;let portals=[];let fires=[];let build=null;let mapReady=null;let mapPartial=false;let npcIds={};const errs=[];let errCount=0
;let clock=0;function now(){return clock||api.now()}function noteErr(e,t){errCount++;errs.push(e+": "+String(t&&t.message||t).slice(0,160));if(errs.length>12)errs.shift()}function call(e,...t){
if(e==="deleteMeshEntity")delete shared[t[0]];const o=TEXT_CALLS[e]&&P[t[0]];if(o&&o.lang!=="ja")t=trAll(o.lang,t);try{return api[e](...t)}catch(t){noteErr(e,t);return undefined}}
function guard(e,t,o){try{return t()}catch(t){noteErr(e,t);return o}}function inRoom(e,t){const o=M;const n=e=>{M=e&&rooms.indexOf(e)>=0?e:null;if(M)stage=M.stage};n(e);try{return t()}finally{n(o)}}
const roomOf=e=>e&&e.room||null;const guardFor=(e,t,o,n)=>guard(e,()=>inRoom(roomOf(P[t]),o),n);function later(e,t,o){tasks.push({at:now()+e,fn:t,room:M,only:!!o})}function laterFor(e,t,o){
const n=e.session;later(t,()=>{if(P[e.id]===e&&e.session===n)o()})}function runTasks(){if(!tasks.length)return;const e=now();const t=tasks.filter(t=>t.at<=e);if(!t.length)return
;tasks=tasks.filter(t=>t.at>e);for(const e of t){if(e.only&&rooms.indexOf(e.room)<0)continue;guard("task",()=>inRoom(e.room,e.fn))}}const fl=Math.floor;const clamp=(e,t,o)=>Math.max(t,Math.min(o,e))
;const pick=e=>e[fl(Math.random()*e.length)];function shuffle(e){const t=e.slice();for(let e=t.length-1;e>0;e--){const o=fl(Math.random()*(e+1));const n=t[e];t[e]=t[o];t[o]=n}return t}
const dist3=(e,t)=>Math.sqrt((e[0]-t[0])**2+(e[1]-t[1])**2+(e[2]-t[2])**2);const mmss=e=>{const t=Math.max(0,Math.ceil(e/1e3));return fl(t/60)+":"+String(t%60).padStart(2,"0")}
;const all=()=>Object.keys(P).map(e=>P[e]);const players=(e=M)=>e?e.ids.map(e=>P[e]).filter(e=>e&&e.role!=="spec"):[];const joined=()=>M?M.ids.map(e=>P[e]).filter(Boolean):[]
;const withRole=e=>joined().filter(t=>t.role===e);const inPlay=e=>!!(e&&e.inMatch&&e.room&&e.room.phase==="play"&&e.role!=="spec");const playing=e=>!!e&&(e.practice||inPlay(e))
;const trainees=()=>all().filter(e=>e.practice);const targets=e=>e.practice?dummies:players(e.room);const TEXT_CALLS={sendMessage:1,sendFlyingMiddleMessage:1,setClientOption:1,setItemSlot:1,
createShopItemForPlayer:1,configureShopCategoryForPlayer:1,setDirectionArrow:1,setOtherEntitySetting:1};const JP=/[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/;const LANGS={ja:{name:"日本語",
text:"画面の文字を日本語にする",done:"言語を日本語にしました"},en:{name:"English",text:"画面の文字を英語にする",done:"言語を英語にしました",words:{増え鬼:"Infection",
"タッチされたら鬼になる。120秒逃げ切れば逃走者の勝ち。":"Get tagged and you become a tagger. Runners win if anyone survives 120s.","タッチ成功!":"Tagged!","鬼になった!":"You are now a tagger!"," が鬼になった":" became a tagger",
"逃走者の勝利!":"Runners win!","鬼の勝利!":"Taggers win!",爆弾鬼ごっこ:"Hot Potato","爆弾を押し付け合う。":"Pass the bomb to someone else. It blows up in ",
"秒で爆発して脱落。最後の1人が勝ち。人数が多いほど爆弾が増える。":"s and the holder is out. Last one standing wins. More players, more bombs.","爆弾を渡した!":"Bomb passed!","爆弾を渡された!":"You got the bomb!"," が爆弾持ち!":" has the bomb!",
" の勝利!":" wins!",氷鬼:"Freeze Tag","タッチされたら氷漬け。味方のタッチで復活。全員凍れば鬼の勝ち。":"Get tagged and you freeze. A teammate's touch frees you. Taggers win if everyone is frozen.","氷漬けにした!":"Frozen!",
"氷漬け!":"You are frozen!"," が氷漬け":" was frozen","救出成功!":"Rescued!","復活!":"You are free!"," が ":" freed "," を救出":"",王冠争奪戦:"Crown Tag",
"王冠を持つと1秒で1ポイント。タッチで奪い取れ。最多得点が勝ち。":"Hold the crown to earn 1 point per second. Tag to steal it. Most points wins.","王冠を奪った!":"You stole the crown!","王冠を奪われた!":"You lost the crown!",
" が王冠を奪った":" stole the crown","王冠はあなたのもの!":"The crown is yours!",待機中:"Waiting",練習中:"Practicing","[練習] ":"[Practice] ",不参加:"Sitting out","[不参加] ":"[Sitting out] ",鬼:"Tagger","[鬼] ":"[Tagger] ",
"逃走者にタッチしろ!":"Tag the runners!",逃走者:"Runner","鬼から逃げろ!":"Run from the taggers!",氷漬け:"Frozen","[氷漬け] ":"[Frozen] ","爆弾持ち (鬼)":"Bomb holder","[爆弾] ":"[Bomb] ",
"タッチして爆弾を渡せ!":"Tag someone to pass the bomb!","爆弾持ちから逃げろ!":"Run from the bomb holder!",王冠:"Crown","[王冠] ":"[Crown] ","王冠を守り抜け!":"Protect the crown!",挑戦者:"Challenger","王冠を奪い取れ!":"Steal the crown!",
観戦:"Spectator",スパイダー:"Spider",落下ダメージ無効:"No fall damage","スパイダー・フック":"Spider Hook",
"見ている壁へ一気に飛ぶ (22ブロック)。飛行中にもう一度使うと切り離し":"Zip to the wall you are looking at (22 blocks). Use again in flight to let go","ウェブ・トラップ":"Web Trap",
"周囲6ブロックの敵を2.5秒 強スロー":"Heavily slows enemies within 6 blocks for 2.5s",テレポーター:"Teleporter",なし:"None","ショート・ブリンク":"Short Blink",見ている向きへ7ブロック瞬間移動:"Teleport 7 blocks where you are looking",スワップ:"Swap",
"見ている相手と位置を交換 (18ブロック)":"Swap places with the player you are looking at (18 blocks)",クロノ:"Chrono",タイムリワインド:"Time Rewind","3秒前の自分の位置へ戻る":"Return to where you were 3s ago",タイムストップ領域:"Time Stop Zone",
"周囲7ブロックの敵を2秒 スロー":"Slows enemies within 7 blocks for 2s",エンジニア:"Engineer",バウンスパッド:"Bounce Pad",足元に5秒残るジャンプ台を出して跳ねる:"Drop a jump pad that lasts 5s and bounce off it",スピードゲート:"Speed Gate",
踏むと3秒加速する床を6秒設置:"Place a floor for 6s that speeds you up for 3s",フロスト:"Frost",アイスブリッジ:"Ice Bridge",
"前へ長い氷の道を4秒かけて大きく加速。地上なら坂、空中なら橋になる":"Lay a long ice path for 4s and speed up a lot. A ramp from the ground, a bridge in the air",氷結波:"Frost Wave",
"前方14ブロックの敵を3.5秒 強スロー":"Heavily slows enemies up to 14 blocks ahead for 3.5s",ガーディアン:"Guardian",ガードウォール:"Guard Wall","目の前に横5 高さ4の壁を4.5秒出して道をふさぐ":"Block the way with a wall 5 wide and 4 high for 4.5s",
バリア:"Barrier","3.5秒間 タッチを受けず、足も速くなる":"Cannot be tagged for 3.5s, and you run faster",マグネット:"Magnet","マグネット・ダッシュ":"Magnet Dash",
"見ている相手や仲間へ一気に飛び、2.5秒加速 (26ブロック)":"Fly to the player you are looking at, then speed up for 2.5s (26 blocks)",磁場:"Magnetic Field",
"周囲13ブロックの敵を、追う側なら引き寄せ、逃げる側なら押し返す。さらに1.5秒スロー":"Pulls enemies within 13 blocks when chasing, pushes them away when running. Also slows them for 1.5s",グライダー:"Glider",グライド:"Glide",
"地上でも空中でも飛び立ち、4秒間、見ている向きへ速く滑空する":"Take off from the ground or the air and glide fast where you look for 4s",上昇気流:"Updraft",
"自分と周囲8ブロックの仲間をとても高く打ち上げ、4秒加速":"Launches you and teammates within 8 blocks very high, and speeds you up for 4s",ファントム:"Phantom",すり抜けダッシュ:"Phase Dash",
"前へ鋭く突進。目の前に壁があれば厚さ7ブロックまで通り抜ける":"Dash forward. Passes through walls up to 7 blocks thick",分身:"Decoys","分身を8体残し、自分は3秒 透明になって加速":"Leaves 8 decoys while you turn invisible and speed up for 3s",
サンダー:"Thunder",急降下:"Dive",
"真下へ急降下 (地上なら跳び上がってから)。着地すると4秒大きく加速し、周囲6ブロックの敵を2秒 スロー":"Dive straight down (jumps first if on the ground). Landing speeds you up a lot for 4s and slows enemies within 6 blocks for 2s",落雷:"Lightning",
"見ている敵とその周囲5ブロックの敵を2.5秒 強スロー (26ブロック)":"Heavily slows the enemy you are looking at and enemies within 5 blocks of them for 2.5s (26 blocks)",罠師:"Trapper",移動が速い:"Fast runner",氷の罠:"Ice Trap",
"足元に敵には見えない罠を置く (同時に3個、4個目で古い物が消える)。近づいた敵は3秒 光って氷漬けになる":"Place a trap enemies cannot see (up to 3; a 4th replaces the oldest). Enemies who come close glow and freeze for 3s",一斉起爆:"Trigger All",
置いた罠の周囲5ブロックにいる敵を氷漬けにする:"Freezes enemies within 5 blocks of your traps",ランナー:"Sprinter",移動が少し速い:"Slightly faster",エアダッシュ:"Air Dash",見ている向きへ高速突進:"Dash fast where you are looking",オーバードライブ:"Overdrive",
"4秒間 大幅に加速":"Big speed boost for 4s",ジャンパー:"Jumper",ホップブースト:"Hop Boost",前へ大きく跳ねる3段ジャンプ:"A triple jump that leaps far forward",スーパージャンプ:"Super Jump",特大ジャンプ:"A huge jump",ニンジャ:"Ninja",
"壁キック / シャドウステップ":"Wall Kick / Shadow Step","壁際は壁キック (何度でも)、壁が無ければ高速ステップ":"Kick off walls (unlimited). With no wall, a quick step instead",煙玉:"Smoke Bomb","3秒間 透明 + 加速":"Invisible and faster for 3s",
ブラスター:"Blaster","ロケット・ジャンプ":"Rocket Jump",爆風で前の上空へ飛ぶ:"Blast yourself up and forward",衝撃波:"Shockwave",周囲6ブロックの相手を吹き飛ばす:"Blows away players within 6 blocks",アイテム型:"Item",常時型:"Always on",
"1番のアイテム: ":"Slot 1: ","2番のアイテム: ":"Slot 2: ","秒)":"s)","空中でジャンプ: ":"Jump in the air: "," (着地するたび":" (per landing: ","回)":"x)","特性: ":"Passive: ",ネオンタワー:"Neon Tower",
"いちばん広いステージ。3階建ての塔と太い柱。5人以上向き。":"The largest stage. A three-story tower and thick pillars. Best with 5 or more.",クロスボックス:"Cross Box",
"中くらいの箱。橋と台を行き来する接近戦。2〜6人向き。":"A mid-size box. Close-range chases over bridges and platforms. Best with 2 to 6.",ツインシャフト:"Twin Shaft",
"いちばん小さくて高い縦穴。2本のらせん階段を上下に駆ける。2〜4人向き。":"The smallest and tallest stage. Race up and down two spiral stairs. Best with 2 to 4.",新人:"Rookie",最初から持っている称号:"Everyone starts with this title",
初勝利:"First Win","1回勝つ":"Win once",歴戦の猛者:"Veteran","10回勝つ":"Win 10 times",鬼ごっこ王:"King of Tag","50回勝つ":"Win 50 times",常連:"Regular","30試合に参加する":"Play 30 matches",追跡者:"Tracker",
合計25回タッチする:"Tag 25 times in total",鬼神:"Tag Demon",合計100回タッチする:"Tag 100 times in total",一網打尽:"Clean Sweep","1試合で5回タッチする":"Tag 5 times in one match",逃走の達人:"Escape Artist",
"増え鬼・氷鬼で5回逃げ切る":"Survive Infection or Freeze Tag 5 times",氷の救世主:"Ice Savior",氷漬けの味方を10回救う:"Free frozen teammates 10 times",爆弾処理班:"Bomb Squad",爆弾鬼ごっこで3回勝つ:"Win Hot Potato 3 times",ノータッチ:"Untouched",
"3人以上の爆弾鬼ごっこで、一度も爆弾を持たずに勝つ":"Win Hot Potato with 3 or more players without ever holding the bomb",王冠の支配者:"Crown Ruler",王冠争奪戦で3回勝つ:"Win Crown Tag 3 times",連勝街道:"On a Roll","3連勝する":"Win 3 in a row",
不敗神話:"Undefeated","5連勝する":"Win 5 in a row",大富豪:"Tycoon",試合で合計2000コイン稼ぐ:"Earn 2000 coins in matches",Kitコレクター:"Kit Collector",すべてのKitを手に入れる:"Own every kit","称号獲得: ":"New title: ",
" が称号【":" earned the title [","】を獲得!":"]!","】の条件: ":"] requires: ","称号を【":"Title set to [","】に変更":"]","【":"[","】":"]","記録を読み込めませんでした。入り直すと直ることがあります。":"Could not load your data. Rejoining may fix it.",
" コイン":" coins","能力リセット!":"Ability reset!","スキル短縮!":"Skill ready sooner!",参加しない:"Sitting out",空き部屋待ち:"Waiting for a free room",勝利数ランキング:"Most Wins",タッチ数ランキング:"Most Tags",勝利数1位:"Most wins",
タッチ数1位:"Most tags",回タッチ:" tags",勝:" wins","あなた: ":"You: ",圏外:"not in the top 10",位:".",ランキング:"Ranking",ポータル設置:"Place Portal",ポータルを置いていない:"You have no portal","ポータルがつながった!":"Portals linked!",
ポータル:"Portal",
"足元に入口を置き、別の場所にもう1つ置くとつながる (25秒)。入ると自分と味方だけが反対側へ飛び、2.5秒加速":"Place a portal at your feet, then a second one elsewhere to link them (25s). Only you and your allies can go through, with a 2.5s speed boost",
"緊急ワープ!":"Emergency Warp!",緊急ワープ:"Emergency Warp","どこにいても、いちばん遠い自分のポータルへ飛ぶ。周囲5ブロックの味方も連れていく":"Warp from anywhere to your farthest portal. Allies within 5 blocks come along",
もう1つ置くとつながる:"Place one more to link",出口がふさがっている:"The exit is blocked",ほかの場所で使おう:"Use it somewhere else",フレイム:"Flame",ファイアラン:"Fire Run",
"前へ飛び出して3.5秒 大きく加速し、走った跡に炎を残す。触れた敵は跳ね上がり、2秒スロー":"Burst forward with a big 3.5s speed boost and leave fire behind you. Enemies that touch it are knocked up and slowed for 2s","炎の輪!":"Ring of Fire!",
炎の輪:"Ring of Fire","自分のまわりを半径4.5ブロックの炎で5秒囲む。通ろうとした敵は跳ね上がり、2秒スロー":"Surround yourself with fire (radius 4.5) for 5s. Enemies that cross it are knocked up and slowed for 2s","あちち!":"Ouch, hot!",
" が炎に触れた!":" touched the fire!",トリックスター:"Trickster",びっくり技:"Surprise Move",びっくりスキル:"Surprise Skill",
"使うたびに移動技が入れ替わる (6種類)。次に出る技はアイテムの名前に出る":"A different movement ability every time (6 kinds). The item name shows what comes next",
"使うたびにスキルが入れ替わる (5種類)。加速、透明、バリア、上昇気流、分身":"A different skill every time (5 kinds): speed, invisibility, barrier, updraft, decoys"," 次: ":" - Next: ","次: ":"Next: ",バウンサー:"Bouncer",
スーパーバウンド:"Super Bounce","下へ急降下し、着地の反動で見ている向きへ高く跳ねる。跳ねている間にまた使える":"Slam down, then bounce high toward where you look. Use it again while bouncing","ボールモード!":"Ball Mode!",ボールモード:"Ball Mode",
"5秒間 着地するたびに自動で跳ね、着地した周囲4ブロックの敵を1.5秒 スロー":"For 5s you bounce on every landing and slow enemies within 4 blocks for 1.5s","ドスン!":"Thud!",バウンド:"Bounce",試合中の部屋:"Rooms in play",試合中:"In play",
" は試合中です。ほかのステージを選んでください":" is in play. Choose another stage",空いているステージがありません:"No stage is free","人 / 爆弾 x":" / bombs x","爆弾持ちは ":"Bomb holders: ","人!":"!",
"脱落 - 観戦中  (4番: ロビー  5番: 練習部屋)":"You are out - spectating  (slot 4: lobby  slot 5: practice)",試合中はロビーへ戻れません:"You cannot return to the lobby during a match",モード:"Mode",練習部屋:"Practice Room",
次の試合:"Next match","練習部屋  試合開始まで ":"Practice Room  Match starts in ","試合への参加 OFF":"Joining matches: OFF",まもなく:"Starting soon","爆発まで ":"Explodes in ",秒:"s",ステージ:"Stage",残り時間:"Time",人数:"Players",
"逃走者 ":"Runners "," / 鬼 ":" / Taggers "," / 氷漬け ":" / Frozen ",生存:"Alive",人:" players",ポイント:"Points",首位:"Leader",終了:"Over",ロビー:"Lobby",モード投票:"Mode Vote",ステージ投票:"Stage Vote",称号:"Title",
"試合開始まで ":"Match starts in ",役割:"Role",コイン:" coins","コイン  ":"Coins  ","コイン ":"Coins ","氷漬け - 味方のタッチで復活":"Frozen - a teammate's touch frees you","マップ建築中 ":"Building map ",マップ準備中:"Preparing map",
あと:"Need ",人で開始:" more to start",装備中:"Equipped",装備する:"Equip",コインで買う:" coins to buy",使用中:"In use",付ける:"Use",このKitに替える:"Switch to this kit",このKitで練習:"Practice with this kit",票:" votes",投票済み:"Voted",
投票する:"Vote"," に投票!":" - voted!"," がモード「":' voted for mode "'," がステージ「":' voted for stage "',"」に投票 (":'" (',"なし (おまかせ)":"None (auto)","なし (ランダム)":"None (random)"," はあと ":" needs ",
" コイン必要です":" more coins"," を手に入れた!":" unlocked!"," を装備":" equipped",装備の変更は次の試合から反映されます:"Your new kit will be used from the next match","  あと ":"  ready in ","右クリック: ":"Right-click: ",
"空中でもう一度ジャンプ!":"Jump again in the air!","[ 壁キック ]":"[ Wall Kick ]","[ フック ]":"[ Hook ]",フックが届かない:"Out of hook range",近くに敵がいない:"No enemies nearby","クモの巣!":"Webbed!","人を捕らえた!":" caught!",
"オーバードライブ!":"Overdrive!","透明化!":"Invisible!",ここには置けない:"Cannot place it here",前に敵がいない:"No enemies ahead","凍えて動きにくい!":"You are chilled!","人を凍えさせた!":" chilled!","バリア!":"Barrier!",
視線の先に相手がいない:"You are not looking at a player","引き寄せられた!":"Pulled in!","押し返された!":"Pushed away!","人を引き寄せた!":" pulled in!","人を押し返した!":" pushed away!","上昇気流!":"Updraft!","分身!":"Decoys!",
視線の先に敵がいない:"You are not looking at an enemy","落雷!":"Lightning!","人に落雷!":" struck by lightning!"," に落雷!":" struck by lightning!",床の上で使おう:"Use it on the floor","罠を設置 (":"Trap placed (",罠:"Trap",
"、":", "," が罠にかかった!":" hit your trap!","罠にかかった! 氷漬け":"You hit a trap! Frozen",罠を置いていない:"You have no traps",罠の近くに敵がいない:"No enemies near your traps","人を氷漬けにした!":" frozen!",ここでは使えない:"Cannot use it here",
"スワップ!":"Swap!"," と入れ替わった!":" swapped places with you!",まだ戻れない:"Cannot rewind yet",戻る場所がふさがっている:"That spot is blocked","時間が遅くなった!":"Time slowed down!","人の時間を止めた!":" slowed!",
近くに相手がいない:"No players nearby","吹き飛ばされた!":"Blown away!","人を吹き飛ばした!":" blown away!","スピードアップ!":"Speed up!","あなたが新しい鬼!":"You are the new tagger!"," が新しい鬼になった":" is the new tagger",
"あなたが爆弾持ち!":"You have the bomb!","爆発! 脱落...":"Boom! You are out..."," が爆発した!":" blew up!",
"観戦モード: ジャンプ 2 回で飛べます。4番のアイテムでロビー、5番で練習部屋へ行けます":"Spectating: double-tap jump to fly. Item 4 returns to the lobby, item 5 goes to the practice room","ステージ: ":"Stage: ","あなたは ":"Role: ",
"1人なので練習モードです (コインと勝敗なし)":"You are alone, so this is practice (no coins or wins)",能力を試そう:"Try your abilities","空中でもう一度ジャンプ: ":"Jump again in the air: ",練習終了:"Practice over","勝者: ":"Winners: ",
" が退出":" left",人数不足で終了:"Not enough players",渡す相手:"Pass to",救出:"Rescue","残り30秒!":"30 seconds left!",Kitショップ:"Kit Shop",右クリックで開く:"Right-click to open",右クリックで入る:"Right-click to enter",
右クリックで戻る:"Right-click to return","試合への参加: ":"Joining matches: ","右クリックで切り替え。OFF の間は、練習部屋にいても試合に呼ばれない":"Right-click to switch. While OFF you are not pulled into matches, even in the practice room",
"次の試合から参加しません。もう一度切り替えると戻ります":"You will sit out from the next match. Switch again to rejoin",次の試合から参加します:"You will join from the next match","練習人形 A":"Dummy A","練習人形 B":"Dummy B",動く人形:"Moving Dummy",
試合中は入れません:"You cannot enter during a match",マップの準備中です:"The map is being prepared"," に変更":" selected",
"能力のアイテムは右クリックで使います。常時型のKitは、空中でもう一度ジャンプすると移動技が出ます。Kitは持っていない物も選べます。":"Right-click to use ability items. Always-on kits use their move when you jump again in the air. You can try kits you do not own. ",
"試合への参加はOFFなので、ここにいられます。":"Joining matches is OFF, so you can stay here.",
"試合が始まると自動で移動します。ずっと練習したいときは、5番のアイテムで参加をOFFにしてください。":"You will be moved when a match starts. To keep practicing, turn joining OFF with the item in slot 5.",Kitを変える:"Change Kit",ロビーへ戻る:"Back to Lobby",
"氷漬け ":"Frozen ","鈍足 ":"Slowed ",近づくとタッチの練習:"Come close to practice tagging","タッチ!":"Tag!",Kitと称号を見る:"View kits and titles",投票所:"Voting",モードとステージに投票:"Vote for mode and stage",
練習部屋に入る:"Enter the practice room","すでに建築中です (":"Already building (","試合中は建築できません。!stop で終了してください":"Cannot build during a match. End it with !stop",
"マップを建築しています。少し待ってください。":"Building the map. Please wait a moment.","一部のチャンクが読み込まれず、":"Some chunks did not load, so ",
" マスを飛ばしました。もう一度 !buildmap を実行してください。":" blocks were skipped. Run !buildmap again.","マップ完成! (":"Map complete! ("," ブロックを設置)":" blocks placed)",
"マップが見つかりません。!buildmap を実行してください。":"Map not found. Run !buildmap.",右クリック:"Right-click",名前:"Name",勝利:"Wins",タッチ:"Tags",
"PARKOUR TAG ARENA へようこそ。アイテムかNPCを右クリックすると、Kit・投票・称号・練習部屋を使えます。":"Welcome to PARKOUR TAG ARENA. Right-click an item or NPC to use kits, voting, titles and the practice room.",
"マップが未建築です。!buildmap を実行してください。":"The map is not built yet. Run !buildmap.","着地失敗!":"Bad landing!",
"!shop  Kitショップ   !vote <モード>  !stage <ステージ>  投票   !kit <Kit>  装備   !title  称号   !practice [Kit]  練習部屋の出入り   !lobby  ロビーへ戻る   !stats  記録   !rank  ランキング   !afk  試合への参加の切り替え   !lang  言語":"!shop  kit shop   !vote <mode>  !stage <stage>  vote   !kit <kit>  equip   !title  titles   !practice [kit]  enter or leave practice   !lobby  back to lobby   !stats  your stats   !rank  ranking   !afk  join or sit out   !lang  language",
"モード: ":"Modes: ","ステージ: 1":"Stages: 1","管理者: !buildmap  !start [モード] [ステージ]  !stop  !coins [名前] <数>  !debug":"Admin: !buildmap  !start [mode] [stage]  !stop  !coins [name] <amount>  !debug",
"   勝利 ":"   Wins ","   タッチ ":"   Tags ","   最高 ":"   Best streak ","連勝   Kit ":"   Kits ","   称号 ":"   Titles ","先に !buildmap でマップを作ってください":"Build the map first with !buildmap",
参加できるプレイヤーがいません:"No players can join",試合中ではありません:"No match is running",管理者が試合を中止しました:"An admin stopped the match","使い方: !coins [名前] <数>":"Usage: !coins [name] <amount>"," はいません":" is not here",
" のコイン: ":"'s coins: ",管理者だけが使えるコマンドです:"Only admins can use this command","!help でコマンド一覧を表示します":"Type !help for the command list",
"コンボ: 走りながらしゃがむとスライディング、滑っている間にジャンプで大ジャンプ、着地した瞬間のジャンプで加速。違う技を3秒以内につなぐほど速くなり、5コンボごとに能力がすぐ使えます。":"Combo: crouch while running to slide, jump during a slide for a big leap, and jump right as you land to speed up. Chain different moves within 3s to get faster. Every 5 combo your ability is ready again.",
スライディング:"Slide",スライドジャンプ:"Slide Jump",ジャストジャンプ:"Perfect Jump",二段ジャンプ:"Double Jump",ジャンプ台:"Jump Pad",ギリギリ回避:"Close Call","ギリギリ回避!":"Close call!",コンボマスター:"Combo Master",
試合で15コンボつなぐ:"Reach a 15 combo in a match","最高コンボ: ":"Best combo: ","  自己ベスト更新!":"  New personal best!","  (自己ベスト ":"  (personal best ","   最高コンボ ":"   Best combo ","言語 / Language":"Language",
右クリックで言語を選ぶ:"Right-click to choose a language",選択中:"Selected",この言語にする:"Use this language",画面の文字を日本語にする:"Show all text in Japanese",画面の文字を英語にする:"Show all text in English",
言語を日本語にしました:"Language set to Japanese",言語を英語にしました:"Language set to English"}}};for(const e in LANGS){const t=LANGS[e];t.index={};t.cache={};t.cached=0
;for(const e in t.words||{})(t.index[e[0]]=t.index[e[0]]||[]).push(e);for(const e in t.index)t.index[e].sort((e,t)=>t.length-e.length)}function tr(e,t){const o=LANGS[e]
;if(!o||!o.words||!JP.test(t))return t;if(o.cache[t]!==undefined)return o.cache[t];let n="";for(let e=0;e<t.length;){const i=(o.index[t[e]]||[]).filter(o=>t.startsWith(o,e))[0]
;n+=i===undefined?t[e]:o.words[i];e+=i===undefined?1:i.length}if(JP.test(t[0])&&n[0]===" ")n=n[1].toUpperCase()+n.slice(2);if(++o.cached>1500){o.cache={};o.cached=0}return o.cache[t]=n}
function trAll(e,t){if(typeof t==="string")return tr(e,t);if(Array.isArray(t))return t.map(t=>trAll(e,t));if(!t||typeof t!=="object")return t;const o={};for(const n in t)o[n]=trAll(e,t[n]);return o}
const shared={};function share(e,t,o){call("setTargetedPlayerSettingForEveryone",e,t,o,true);if(!JP.test(JSON.stringify(o))){if(shared[e])delete shared[e][t];return}shared[e]=shared[e]||{}
;shared[e][t]=o;for(const n of all())if(n.lang!=="ja")call("setOtherEntitySetting",n.id,e,t,o)}function showShared(e){
for(const t in shared)for(const o in shared[t])call("setOtherEntitySetting",e.id,t,o,shared[t][o])}function setLang(e,t){if(!LANGS[t])return;e.lang=t;e.langSet=true;savePlayer(e);labels(e)
;refreshShops(e);for(const t in e.opts){if(JP.test(e.opts[t]))call("setClientOption",e.id,t,JSON.parse(e.opts[t]))}showShared(e);if(playing(e)){if(byItem(KITS[e.mKit]))giveItem(e,"main")
;giveItem(e,"sub")}if(e.practice)practiceTools(e);else if(!e.inMatch&&mapReady)lobbyItems(e);e.hudDirty=true;small(e,LANGS[t].done,COL.green);sound(e,"rpgMetalClick",.6,1.2)}
function refreshLangShop(e){Object.keys(LANGS).forEach((t,o)=>{const n=e.lang===t;call("createShopItemForPlayer",e.id,"language",t,{image:"Book",canBuy:!n||!e.langSet,isSelected:n,sortPriority:9-o,
customTitle:LANGS[t].name,buyButtonText:n&&e.langSet?"選択中":"この言語にする",description:LANGS[t].text})})}function refreshShops(e){refreshKitShop(e);refreshVoteShop(e);refreshTitleShop(e);refreshRankShop(e)
;refreshPracticeShop(e);refreshLangShop(e)}function txt(e,t,o,n){const i={color:t||COL.white};if(o)i.fontSize=o+"px";if(n)i.fontWeight="bold";return{str:String(e),style:i}}
const say=(e,t,o)=>call("sendMessage",e.id,[txt(t,o)]);const sayAll=(e,t)=>{for(const o of all())say(o,e,t)};const sayHere=(e,t)=>{for(const o of all())if(!o.inMatch||o.room===M)say(o,e,t)}
;const big=(e,t,o,n,i)=>e.dummy||call("sendFlyingMiddleMessage",e.id,[txt(t,o,n||40,true)],100,i||1300)
;const small=(e,t,o)=>e.dummy||call("sendFlyingMiddleMessage",e.id,[txt(t,o||COL.white,24,true)],60,900);function tellOthers(e,t,o){for(const n of joined())if(e.indexOf(n)<0)small(n,t,o)}
const sound=(e,t,o,n)=>call("playSound",e.id,t,o,n);const soundAt=(e,t,o,n,i)=>call("broadcastSound",t,o,n,{playerIdOrPos:e,maxHearDist:i||30,refDistance:6});const soundMatch=(e,t,o)=>{
for(const n of joined())sound(n,e,t,o)};const shake=(e,t,o)=>e.dummy||call("shakePlayerCamera",e.id,t,o);function preset(e,t,o){const n=o||.6;call("playParticleEffect",{presetId:e,
pos1:[t[0]-n,t[1],t[2]-n],pos2:[t[0]+n,t[1]+n*2,t[2]+n]})}function burst(e,t,o,n,i){i=i||{};const r=i.r||.3;const s=i.power||3;const a=n.concat([1]);call("playParticleEffect",{
dir1:i.dir1||[-1,-.2,-1],dir2:i.dir2||[1,1,1],pos1:[e[0]-r,e[1],e[2]-r],pos2:[e[0]+r,e[1]+(i.h||r),e[2]+r],texture:t,minLifeTime:.2,maxLifeTime:i.life||.6,minEmitPower:s*.5,maxEmitPower:s,
minSize:(i.size||.3)*.6,maxSize:i.size||.3,manualEmitCount:o,gravity:[0,i.g||0,0],colorGradients:[{timeFraction:0,minColor:a,maxColor:a}],velocityGradients:[{timeFraction:0,factor:1,factor2:1}],
blendMode:1})}function hitFx(e,t,o,n,i){preset(t,[e[0],e[1]+.8,e[2]]);soundAt(e,o,n,i,40)}function ring(e,t,o,n,i){for(let r=0;r<10;r++){const s=r/10*Math.PI*2;const a=Math.cos(s),l=Math.sin(s)
;burst([e[0]+a*t,e[1]+.2,e[2]+l*t],n,4,o,{r:.2,power:4,size:i||.4,dir1:[a*.6,0,l*.6],dir2:[a*1.4,.5,l*1.4]})}}const beam=(e,t,o,n)=>burst(e,"glint",o||40,t,{r:.5,h:n||3,power:6,size:.45,life:.9,
dir1:[-.1,.6,-.1],dir2:[.1,1.4,.1]});function trail(e,t,o,n,i){e.trail={until:now()+t,tex:o,color:n,size:i||.4}}function tickTrail(e){const t=e.trail;if(!t)return;if(t.until<now()||e.role==="frozen"){
e.trail=null;return}burst([e.pos[0],e.pos[1]+.2,e.pos[2]],t.tex,6,t.color,{r:.3,h:1.4,power:.5,size:t.size,life:.7})}function ghost(e,t){const o=call("attemptCreateMeshEntity","Person",{size:1,
pose:"standing"},"");if(!o)return;call("setPosition",o,e[0],e[1],e[2]);call("setTargetedPlayerSettingForEveryone",o,"opacity",.45,true)
;call("setTargetedPlayerSettingForEveryone",o,"canAttack",false,true);later(t,()=>call("deleteMeshEntity",o))}const solid=(e,t,o)=>call("getBlockSolidity",fl(e),fl(t),fl(o))!==false
;function bodyFree(e){for(const t of[-.3,.3])for(const o of[-.3,.3])for(const n of[.01,.95,1.81]){if(solid(e[0]+t,e[1]+n,e[2]+o))return false}return true}
const zoneOf=e=>e.practice?ROOM:e.room?e.room.stage:stage;function inArena(e,t,o){o=o||stage;const n=at(o.at,0,0,0);const i=o.size-t
;return e[0]>=n[0]+t&&e[0]<=n[0]+i&&e[2]>=n[2]+t&&e[2]<=n[2]+i&&e[1]>=n[1]-.6+Math.min(t,0)&&e[1]<=n[1]+o.height-1.8-Math.min(t,0)}function rayBlock(e,t,o){let n=fl(e[0]),i=fl(e[1]),r=fl(e[2])
;const s=t.map(e=>e>0?1:-1);const a=t.map(e=>Math.abs(e)<1e-6?Infinity:Math.abs(1/e));const l=[0,1,2].map(o=>a[o]===Infinity?Infinity:(t[o]>0?fl(e[o])+1-e[o]:e[o]-fl(e[o]))*a[o]);let c=0;let u=[0,0,0]
;for(let f=0;f<80;f++){const f=l[0]<l[1]?l[0]<l[2]?0:2:l[1]<l[2]?1:2;c=l[f];if(c>o)return null;l[f]+=a[f];if(f===0)n+=s[0];else if(f===1)i+=s[1];else r+=s[2];u=[0,0,0];u[f]=-s[f]
;if(solid(n,i,r))return{x:n,y:i,z:r,face:u,dist:c,pos:[e[0]+t[0]*c,e[1]+t[1]*c,e[2]+t[2]*c]}}return null}function look(e){const t=call("getPlayerFacingInfo",e.id);const o=t&&t.dir;if(!o)return[0,0,1]
;const n=Math.sqrt(o[0]*o[0]+o[1]*o[1]+o[2]*o[2])||1;return[o[0]/n,o[1]/n,o[2]/n]}function flat(e){const t=Math.sqrt(e[0]*e[0]+e[2]*e[2]);return t<.01?[0,0,0]:[e[0]/t,0,e[2]/t]}const DB={
coins:"pta_coins",wins:"pta_wins",tags:"pta_tags",kits:"pta_kits",kit:"pta_kit",stats:"pta_stats",title:"pta_title",lang:"pta_lang"}
;const STAT_KEYS=["games","rescues","escapes","bombWins","crownWins","cleanBomb","bestTags","streak","bestStreak","earned","bestCombo"];const newStats=()=>STAT_KEYS.reduce((e,t)=>{e[t]=0;return e},{})
;const TITLES=[{key:"rookie",name:"新人",color:COL.gray,need:0,text:"最初から持っている称号",value:()=>0},{key:"first",name:"初勝利",color:COL.white,need:1,text:"1回勝つ",value:e=>e.wins},{key:"veteran",name:"歴戦の猛者",
color:COL.blue,need:10,text:"10回勝つ",value:e=>e.wins},{key:"king",name:"鬼ごっこ王",color:COL.gold,need:50,text:"50回勝つ",value:e=>e.wins},{key:"regular",name:"常連",color:COL.green,need:30,text:"30試合に参加する",
value:e=>e.st.games},{key:"hunter",name:"追跡者",color:COL.orange,need:25,text:"合計25回タッチする",value:e=>e.tags},{key:"demon",name:"鬼神",color:COL.red,need:100,text:"合計100回タッチする",value:e=>e.tags},{
key:"storm",name:"一網打尽",color:COL.red,need:5,text:"1試合で5回タッチする",value:e=>e.st.bestTags},{key:"escape",name:"逃走の達人",color:COL.blue,need:5,text:"増え鬼・氷鬼で5回逃げ切る",value:e=>e.st.escapes},{key:"savior",
name:"氷の救世主",color:COL.ice,need:10,text:"氷漬けの味方を10回救う",value:e=>e.st.rescues},{key:"bomber",name:"爆弾処理班",color:COL.orange,need:3,text:"爆弾鬼ごっこで3回勝つ",value:e=>e.st.bombWins},{key:"clean",name:"ノータッチ",
color:COL.green,need:1,text:"3人以上の爆弾鬼ごっこで、一度も爆弾を持たずに勝つ",value:e=>e.st.cleanBomb},{key:"crown",name:"王冠の支配者",color:COL.gold,need:3,text:"王冠争奪戦で3回勝つ",value:e=>e.st.crownWins},{key:"combo",
name:"コンボマスター",color:COL.orange,need:15,text:"試合で15コンボつなぐ",value:e=>e.st.bestCombo},{key:"streak",name:"連勝街道",color:COL.purple,need:3,text:"3連勝する",value:e=>e.st.bestStreak},{key:"invincible",
name:"不敗神話",color:COL.purple,need:5,text:"5連勝する",value:e=>e.st.bestStreak},{key:"rich",name:"大富豪",color:COL.gold,need:2e3,text:"試合で合計2000コイン稼ぐ",value:e=>e.st.earned},{key:"collector",name:"Kitコレクター",
color:COL.green,need:KIT_KEYS.length,text:"すべてのKitを手に入れる",value:e=>e.kits.length}];const titleOf=e=>TITLES.filter(t=>t.key===e)[0]
;const earnedTitles=e=>TITLES.filter(t=>t.value(e)>=t.need).map(e=>e.key);function checkTitles(e,t){const o=earnedTitles(e).filter(t=>e.titles.indexOf(t)<0);if(!o.length)return
;e.titles=e.titles.concat(o);if(e.title==="rookie")e.title=o[o.length-1];applyLook(e);o.forEach((o,n)=>later((t||0)+n*1500,()=>{if(P[e.id]!==e)return;const t=titleOf(o)
;big(e,"称号獲得: "+t.name,t.color,44,2500);sound(e,"trumpetFlare",.7,1.1);beam(e.pos,[255,215,90],50);preset("yellowFirecrackerLarge",e.pos);sayAll(e.name+" が称号【"+t.name+"】を獲得!",t.color)}))
;if(!e.inMatch)refreshTitleShop(e)}function chooseTitle(e,t){const o=titleOf(t);if(!o)return
;if(e.titles.indexOf(t)<0)return say(e,"【"+o.name+"】の条件: "+o.text+" ("+Math.min(o.value(e),o.need)+"/"+o.need+")",COL.gray);e.title=t;sound(e,"rpgMetalClick",.6,1.3)
;small(e,"称号を【"+o.name+"】に変更",o.color);savePlayer(e);applyLook(e);refreshTitleShop(e);e.hudDirty=true}function newPlayer(e){return{id:e,name:String(call("getEntityName",e)||"Player"),
dbId:call("getPlayerDbId",e)||"",coins:0,wins:0,tags:0,kits:FREE_KITS.slice(),kit:"spider",lang:LANGS[CFG.lang]?CFG.lang:"ja",langSet:false,title:"rookie",titles:["rookie"],st:newStats(),saved:{},
canSave:false,prev:null,afk:false,joinAt:0,inMatch:false,room:null,role:"lobby",pos:call("getPosition",e)||[0,0,0],opts:{},look:{},move:{},hold:null,hudText:"",hudDirty:true,board:"",flash:"",
flashUntil:0,lastAlt:0,cdMsgAt:0,creative:false,bouncedAt:0,flingId:0,ready:false,arrow:false,shopAt:0,...freshMatchState("spider")}}const freshAir=()=>({airTicks:0,airUsed:0,airMoves:0,
offGround:false,wall:null,wallAt:0,velY:0,jumpedAt:0,flungAt:0,floatUntil:0});function freshMatchState(e){return{session:++sessionSeq,practice:false,mKit:e,cd:{main:0,sub:0},cooling:{main:false,
sub:false},boostUntil:0,boostMul:1,slowUntil:0,slowMul:1,invisUntil:0,glideUntil:0,wrap:null,trail:null,buffer:"",hookUntil:0,hadBomb:false,lockUntil:0,noTouchUntil:0,safeUntil:0,frozenAt:0,
anchor:null,mTags:0,points:0,crownSec:0,survive:0,firstOni:false,paid:{},hist:[],kickAt:0,dive:0,floatId:0,surgeUntil:0,...freshAir(),inPortal:false,burnUntil:0,fireAt:null,ball:0,ballUntil:0,
ballAt:0,trick:{},combo:0,comboUntil:0,comboLast:"",comboSame:0,comboBest:0,landedAt:0,slideAt:0,slideDir:null,crouched:false,dangerAt:0,dodgedAt:0,lookDir:[0,0,1]}}function loadPlayer(e){try{
const t=e=>{const t=Math.floor(Number(e));return t>0?t:0};e.coins=t(api.getPlayerDbValue(e.id,DB.coins));e.wins=t(api.getPlayerDbValue(e.id,DB.wins));e.tags=t(api.getPlayerDbValue(e.id,DB.tags))
;const o=String(api.getPlayerDbValue(e.id,DB.kits)||"").split(",");e.kits=KIT_KEYS.filter(e=>KITS[e].price===0||o.indexOf(e)>=0);const n=api.getPlayerDbValue(e.id,DB.kit)
;e.kit=e.kits.indexOf(n)>=0?n:"spider";const i=guard("stats",()=>JSON.parse(api.getPlayerDbValue(e.id,DB.stats)||"{}"),{})||{};for(const o of STAT_KEYS)e.st[o]=t(i[o]);e.titles=earnedTitles(e)
;const r=api.getPlayerDbValue(e.id,DB.title);e.title=e.titles.indexOf(r)>=0?r:"rookie";const s=api.getPlayerDbValue(e.id,DB.lang);if(LANGS[s]){e.lang=s;e.langSet=true}e.canSave=true
;e.saved=saveData(e)}catch(t){noteErr("load",t);say(e,"記録を読み込めませんでした。入り直すと直ることがあります。",COL.red)}}const saveData=e=>({coins:e.coins,wins:e.wins,tags:e.tags,kits:e.kits.join(","),kit:e.kit,
stats:JSON.stringify(e.st),title:e.title,lang:e.langSet?e.lang:""});const RANK_SIZE=10;const RANKS={wins:{page:"rankWins",title:"勝利数ランキング",first:"勝利数1位",unit:"勝",color:COL.gold},tags:{page:"rankTags",
title:"タッチ数ランキング",first:"タッチ数1位",unit:"回タッチ",color:COL.orange}};const ranking={wins:null,tags:null};function loadRanking(){for(const e in RANKS){if(ranking[e])continue
;const t=api.getLobbyDbValue("pta_rank_"+e);const o=guard("rank",()=>JSON.parse(t||"[]"),[]);ranking[e]=(Array.isArray(o)?o:[]).filter(e=>Array.isArray(e)&&e.length===3&&e[2]>0)}}
function updateRanking(){loadRanking();let e=false;for(const t in RANKS){const o=JSON.stringify(ranking[t]);let n=ranking[t];for(const e of all()){if(!e.canSave||!e[t])continue
;if(!e.dbId)e.dbId=call("getPlayerDbId",e.id);if(!e.dbId)continue;const o=[e.dbId,e.name.slice(0,16),e[t]];const i=n.findIndex(t=>t[0]===e.dbId)
;if(i>=0)n[i]=o;else if(n.length<RANK_SIZE||e[t]>Math.min(...n.map(e=>e[2])))n.push(o)}n=ranking[t]=n.sort((e,t)=>t[2]-e[2]).slice(0,RANK_SIZE);const i=JSON.stringify(n);if(i===o)continue;e=true
;call("setLobbyDbValue","pta_rank_"+t,i)}if(e)for(const e of all())if(!e.inMatch){refreshRankShop(e);e.hudDirty=true}}function refreshRankShop(e){for(const t in RANKS){const o=RANKS[t]
;const n=ranking[t]||[];const i=e.dbId?n.findIndex(t=>t[0]===e.dbId):-1;const r=(t,n,i,r,s,a)=>call("createShopItemForPlayer",e.id,o.page,t,{image:n,canBuy:false,isSelected:s,sortPriority:a,
customTitle:i,buyButtonText:r,description:o.title});r("me","Book","あなた: "+(i>=0?i+1+"位":"圏外"),e[t]+o.unit,false,99);for(let e=0;e<RANK_SIZE;e++){const t=n[e]
;r("r"+e,["Gold Bar","Iron Bar","Copper Wire"][e]||"Coal",e+1+"位  "+(t?t[1]:"-"),t?t[2]+o.unit:"-",e===i,RANK_SIZE-e)}}}function savePlayer(e){if(!e.canSave)return;const t=saveData(e)
;for(const o in t){if(t[o]===e.saved[o])continue;try{api.setPlayerDbValue(e.id,DB[o],t[o]);e.saved[o]=t[o]}catch(e){noteErr("save "+o,e)}}}function addCoins(e,t){e.coins=Math.max(0,e.coins+t)
;showCoins(e,t);if(!e.inMatch)refreshKitShop(e)}function showCoins(e,t){e.flash=(t>=0?"+":"")+t;e.flashUntil=now()+1500;e.hudDirty=true;call("setCurrencyAmount",e.id,"coins",e.coins);if(t>0){
sound(e,"coinsDrop",.5,1+Math.random()*.3);small(e,"+"+t+" コイン",COL.gold)}}function pay(e,t,o,n){if(M.solo)return;const i=n+o.id;if(e.paid[i]&&now()-e.paid[i]<CFG.samePairMs)return;e.paid[i]=now()
;e.st.earned+=t;addCoins(e,t)}function credit(e,t,o,n){e.mTags++;e.tags++;big(e,e.mTags>1?o+" x"+e.mTags:o,n,40);sound(e,"exp_levelup",.7,1+Math.min(e.mTags,8)*.06);pay(e,CFG.coin.touch,t,"touch")
;refund(e);comboUp(e,"タッチ",2)}function refund(e){const t=now();e.airMoves=0;if(e.cd.main>t){e.cd.main=t;small(e,"能力リセット!",COL.green)}else if(!KITS[e.mKit].main.cd&&e.cd.sub>t){e.cd.sub-=4e3
;small(e,"スキル短縮!",COL.green)}}function isAdmin(e){if(CFG.admins.indexOf(e.name)>=0||e.dbId&&CFG.admins.indexOf(e.dbId)>=0)return true
;return!!(CFG.ownerIsAdmin&&e.dbId&&guard("owner",()=>api.ownerDbId===e.dbId,false))}function opt(e,t,o){const n=JSON.stringify(o);if(e.opts[t]===n)return;e.opts[t]=n;call("setClientOption",e.id,t,o)}
function ent(e,t,o){const n=JSON.stringify(o);if(e.look[t]===n)return;e.look[t]=n;share(e.id,t,o)}function attach(e,t,o,n){const i=JSON.stringify(o||null);if((e.look[t]||"null")===i)return;e.look[t]=i
;if(o)call("updateEntityNodeMeshAttachment",e.id,t,"BloxdBlock",{blockName:o[0],size:o[1]},n,[0,0,0]);else call("updateEntityNodeMeshAttachment",e.id,t,null)}
const kitNow=e=>KITS[e.inMatch||e.practice?e.mKit:e.kit];const roleKey=e=>e.role==="lobby"&&e.afk?"afk":e.role;function applyLook(e){const t=ROLES[roleKey(e)];const o=e.invisUntil>now()
;const n=iced(e);ent(e,"nameTagInfo",o?{content:[]}:{...n?{border:{colour:COL.ice,style:"glow"}}:null,content:[txt(t.tag+e.name,t.tag?t.color:COL.white)],
subtitle:[txt("【"+titleOf(e.title).name+"】 ",titleOf(e.title).color),txt(kitNow(e).name,kitNow(e).color)]});ent(e,"overlayColour",o?null:n?"#7fdfff":t.tint||null);const i=e.role!=="spec"
;if(i&&e.look.canSee==="false")e.look.HeadMesh=e.look.TorsoNode="?";if(i)ent(e,"canSee",true);attach(e,"HeadMesh",o?null:t.hat,[0,.95,0]);const r=e.slowUntil>now()?e.wrap:null
;attach(e,"TorsoNode",e.role==="frozen"?["Ice",[1.15,2.1,1.15]]:r&&[r,[1.15,2,1.15]],[0,0,0]);if(!i)ent(e,"canSee",false)
;opt(e,"cameraTint",e.role==="frozen"?[.55,.85,1,.25]:r==="Cobweb"?[1,1,1,.2]:r==="Snow"||r==="Ice"?[.6,.85,1,.25]:r?[1,.8,.3,.25]:null)}function setRole(e,t){e.role=t;e.hudDirty=true
;call("clearDirectionArrow",e.id,null);applyLook(e);updateBoard(e)}function updateBoard(e){const t={role:ROLES[roleKey(e)].label,title:titleOf(e.title).name,kit:kitNow(e).name,coins:e.coins,
wins:e.wins,tags:e.tags};const o=JSON.stringify(t);if(o===e.board)return;e.board=o;share(e.id,"lobbyLeaderboardValues",t)
;call("setTargetedPlayerSettingForEveryone",e.id,"colorInLobbyLeaderboard",ROLES[roleKey(e)].color,true)}function updateHud(e){inRoom(e.room,()=>drawHud(e))}function drawHud(e){e.hudDirty=false
;const t=now();const o=[];const n=(e,t,n)=>o.push(txt(e+"  ",COL.gray),txt(t+"\n",n));let i=null;if(e.practice){const t=e.afk?"参加しない":lobbyStatus();const o=lobbyEndsAt&&!e.afk
;n("モード","練習部屋",COL.green);n("次の試合",t,o?COL.green:COL.gray);i=[txt(o?"練習部屋  試合開始まで ":"練習部屋  ",COL.white,20,true),txt(e.afk?"試合への参加 OFF":t,o?COL.green:COL.gray,20,true)]}else if(M&&M.phase!=="result"){
const o=MODES[M.mode];const r=M.mode==="hot_potato"&&!M.solo;const s=M.phase==="intro"?"まもなく":r?"爆発まで "+Math.max(0,Math.ceil((M.roundEndsAt-t)/1e3))+"秒":mmss(M.endsAt-t)
;const a=M.phase==="play"&&(r?M.roundEndsAt:M.endsAt)-t<=1e4;n("モード",o.name,o.color);n("ステージ",stage.name,stage.color);n("残り時間",s,a?COL.red:COL.white);const l=e=>withRole(e).length
;if(M.mode==="infection")n("人数","逃走者 "+l("runner")+" / 鬼 "+l("oni"),COL.white);if(M.mode==="freeze_tag")n("人数","逃走者 "+l("runner")+" / 氷漬け "+l("frozen")+" / 鬼 "+l("oni"),COL.white)
;if(M.mode==="hot_potato")n("生存",players().length+"人 / 爆弾 x"+l("bomb"),COL.white);if(M.mode==="crown_tag"){if(e.inMatch)n("ポイント",e.points+"pt",COL.gold)
;const t=players().sort((e,t)=>t.points-e.points)[0];if(t)n("首位",t.name.slice(0,16)+" "+t.points+"pt",COL.white)}i=[txt(o.name+"  ",o.color,20,true),txt(s,a?COL.red:COL.white,20,true)]}else if(M){
n("モード",MODES[M.mode].name,MODES[M.mode].color);n("残り時間","終了",COL.white)}else{n("モード","ロビー",COL.white);n("残り時間",lobbyStatus(),lobbyEndsAt?COL.green:COL.gray)
;if(rooms.length)n("試合中の部屋",rooms.length+" / "+STAGE_KEYS.length,COL.white);n("モード投票",leading("mode"),COL.white);n("ステージ投票",leading("stage"),COL.white);for(const e in RANKS){
const t=(ranking[e]||[])[0];if(t)n(RANKS[e].first,t[1]+" "+t[2],RANKS[e].color)}n("称号",titleOf(e.title).name,titleOf(e.title).color)
;i=[txt(lobbyEndsAt?"試合開始まで ":"",COL.white,20,true),txt(lobbyStatus(),lobbyEndsAt?COL.green:COL.gray,20,true)]}const r=ROLES[roleKey(e)];n("役割",r.label,r.color);n("Kit",kitNow(e).name,kitNow(e).color)
;o.push(txt("コイン  ",COL.gray),txt(e.coins,COL.gold));if(e.flashUntil>t)o.push(txt("  "+e.flash,COL.green,20,true));const s=[txt("PARKOUR TAG ARENA\n",COL.gold,18,true)].concat(o)
;const a=JSON.stringify([s,i]);if(a!==e.hudText){e.hudText=a;opt(e,"RightInfoText",s);opt(e,"middleTextTop",i||"")}
opt(e,"middleTextUpper",e.role==="frozen"&&M&&M.phase==="play"?[txt("氷漬け - 味方のタッチで復活",COL.ice,24,true)]:e.role==="spec"&&M&&M.phase==="play"?[txt("脱落 - 観戦中  (4番: ロビー  5番: 練習部屋)",COL.gray,24,true)]:"")
;updateBoard(e)}function lobbyStatus(){if(build)return"マップ建築中 "+buildPercent()+"%";if(!mapReady)return"マップ準備中";if(!freeStages().length)return"空き部屋待ち"
;if(lobbyEndsAt)return Math.max(0,Math.ceil((lobbyEndsAt-now())/1e3))+"秒";return"あと"+Math.max(1,CFG.minPlayers-waiting().length)+"人で開始"}function refreshKitShop(e){KIT_KEYS.forEach((t,o)=>{
const n=KITS[t];const i=e.kits.indexOf(t)>=0;const r=e.kit===t;const s=n.price-e.coins;call("createShopItemForPlayer",e.id,"kit",t,{image:n.icon,canBuy:!r&&(i||s<=0),isSelected:r,
sortPriority:KIT_KEYS.length-o,customTitle:n.name+" ["+kitType(n)+"]"+(i?"":"  "+n.price+"コイン"),buyButtonText:r?"装備中":i?"装備する":s>0?"あと"+s+"コイン":n.price+"コインで買う",description:kitText(n)})})}
function refreshTitleShop(e){TITLES.forEach((t,o)=>{const n=e.titles.indexOf(t.key)>=0;const i=e.title===t.key;call("createShopItemForPlayer",e.id,"title",t.key,{image:n?"Star Alloy":"Coal",
canBuy:n&&!i,isSelected:i,sortPriority:TITLES.length-o,customTitle:[txt(t.name,n?t.color:COL.dark)],buyButtonText:i?"使用中":n?"付ける":Math.min(t.value(e),t.need)+" / "+t.need,description:t.text})})}
function refreshPracticeShop(e){KIT_KEYS.forEach((t,o)=>{const n=KITS[t];const i=e.practice&&e.mKit===t;call("createShopItemForPlayer",e.id,"practice",t,{image:n.icon,canBuy:!i,isSelected:i,
sortPriority:KIT_KEYS.length-o,customTitle:n.name,buyButtonText:i?"練習中":e.practice?"このKitに替える":"このKitで練習",description:kitText(n)})})}const BALLOTS={mode:{label:"モード",list:MODES},stage:{label:"ステージ",
list:STAGES}};const voteCount=(e,t,o)=>Object.keys(votes[e]).filter(n=>P[n]&&votes[e][n]===t&&(!o||o.indexOf(P[n])>=0)).length
;const freeStages=()=>STAGE_KEYS.filter(e=>!rooms.some(t=>t.stage===STAGES[e]));const isBusy=(e,t)=>e==="stage"&&!!STAGES[t]&&freeStages().indexOf(t)<0;function refreshVoteShop(e){
for(const t in BALLOTS){const o=Object.keys(BALLOTS[t].list);o.forEach((n,i)=>{const r=BALLOTS[t].list[n];const s=votes[t][e.id]===n;const a=isBusy(t,n);call("createShopItemForPlayer",e.id,t,n,{
image:r.icon,canBuy:!s&&!a,isSelected:s,sortPriority:o.length-i,customTitle:r.name+"  "+(a?"試合中":voteCount(t,n)+"票"),buyButtonText:a?"試合中":s?"投票済み":"投票する",description:r.text})})}}
function votesChanged(){for(const e of all()){refreshVoteShop(e);e.hudDirty=true}}function vote(e,t,o){const n=BALLOTS[t].list[o];if(!n||votes[t][e.id]===o)return
;if(isBusy(t,o))return say(e,n.name+" は試合中です。ほかのステージを選んでください",COL.red);votes[t][e.id]=o;votesChanged();sound(e,"harp_pling",.7,1.2);small(e,n.name+" に投票!",n.color)
;sayHere(e.name+" が"+BALLOTS[t].label+"「"+n.name+"」に投票 ("+voteCount(t,o)+"票)",COL.gray)}function topKeys(e,t){const o=e==="stage"?freeStages():MODE_KEYS;const n=o.map(o=>voteCount(e,o,t))
;const i=Math.max(0,...n);return i?o.filter((e,t)=>n[t]===i):[]}function leading(e){const t=topKeys(e);if(!t.length)return e==="stage"?"なし (おまかせ)":"なし (ランダム)"
;return t.map(t=>BALLOTS[e].list[t].name).slice(0,2).join(" / ")+"  "+voteCount(e,t[0])+"票"}function decideMode(e){const t=topKeys("mode",e);return pick(t.length?t:MODE_KEYS)}function decideStage(e){
const t=topKeys("stage",e);if(t.length)return pick(t);const o=(e||waiting()).length;const n=e=>Math.max(0,STAGES[e].players[0]-o,o-STAGES[e].players[1]);const i=freeStages()
;const r=Math.min(...i.map(n));return pick(i.filter(e=>n(e)===r))}function chooseKit(e,t){const o=KITS[t];if(!o)return;if(e.kits.indexOf(t)<0){
if(e.coins<o.price)return say(e,o.name+" はあと "+(o.price-e.coins)+" コイン必要です",COL.red);e.kits.push(t);e.kit=t;addCoins(e,-o.price);sound(e,"cashRegister",.7,1);big(e,o.name+" を手に入れた!",COL.gold,36)}else{
e.kit=t;sound(e,"rpgMetalClick",.6,1.1);small(e,o.name+" を装備",o.color)}if(e.inMatch)say(e,"装備の変更は次の試合から反映されます",COL.gray);if(e.practice)enterPractice(e,t);savePlayer(e);refreshKitShop(e);applyLook(e)
;checkTitles(e);e.hudDirty=true}function openShop(e,t){if(now()-e.shopAt<300)return;e.shopAt=now();if(e.inMatch){refreshKitShop(e);refreshRankShop(e)}call("openShop",e.id,false,t)}
function boost(e,t,o){e.boostMul=t;e.boostUntil=now()+o}const iced=e=>e.slowMul===0&&e.slowUntil>now();function slow(e,t,o,n){if(iced(e))return;e.slowMul=t;e.slowUntil=now()+o;e.wrap=n||null
;preset("slownessInner",e.pos,.6);if(e.dummy)return;applyLook(e)}function syncMove(e){const t=now();const o=!!e.hold||e.role==="frozen"||iced(e);const n=e.boostUntil>t;const i=e.slowUntil>t
;const r=e.invisUntil>t;const s=kitNow(e);const a=e.practice||e.inMatch;let l=CFG.runSpeed*(a&&e.role!=="spec"?s.speed||1:1);if(e.surgeUntil>t)l*=CFG.surge;if(n)l*=e.boostMul
;if(e.combo)l=Math.max(l,Math.min(l*(1+Math.min(e.combo,8)*CFG.comboSpeed),3));if(i)l*=e.slowMul;opt(e,"speedMultiplier",o?.001:Math.round(l*1e3)/1e3)
;opt(e,"jumpAmount",o?.001:i&&e.slowMul<.4?5:CFG.jumpPower);opt(e,"airFrictionScale",!o&&e.glideUntil>t?0:a?CFG.airDrag:1);effect(e,"Speed",!o&&a&&(n||FAST_ROLES[e.role])?CFG.oniSpeedLevel:0)
;opt(e,"airAccScale",a&&!o?CFG.airControl:1);const c=effect(e,"Slowness",i?1:0);const u=effect(e,"Invisible",r?1:0);if(c||u)applyLook(e)}function effect(e,t,o){if((e.move[t]||0)===o)return false
;e.move[t]=o;if(o)call("applyEffect",e.id,t,null,{inbuiltLevel:o});else call("removeEffect",e.id,t);return true}function holdAt(e,t,o){e.hold={pos:t,untilLoaded:!!o,since:now()};teleport(e,t)
;syncMove(e)}function release(e){e.hold=null;syncMove(e)}function keepHold(e){const t=e.hold;if(t.untilLoaded&&now()-t.since>500){const o=[fl(t.pos[0]),fl(t.pos[1])-1,fl(t.pos[2])]
;if(call("isBlockInLoadedChunk",...o))return call("getBlock",...o)!=="Air"?release(e):rooms.length?undefined:mapLost()}if(dist3(e.pos,t.pos)>.4){call("setPosition",e.id,t.pos[0],t.pos[1],t.pos[2])
;call("setVelocity",e.id,0,0,0)}}function keepFrozen(e){if(Math.abs(e.pos[0]-e.anchor[0])+Math.abs(e.pos[2]-e.anchor[2])<.5)return;call("setPosition",e.id,e.anchor[0],e.pos[1],e.anchor[2])
;call("setVelocity",e.id,0,0,0)}function teleport(e,t){if(e.dummy)return moveDummy(e,t);e.flingId++;e.glideUntil=e.hookUntil=0;e.flungAt=now();e.pos=t.slice();e.prev=null
;if(e.role==="frozen")e.anchor=t.slice();call("preventFallDamageNextGrounding",e.id);call("setPosition",e.id,t[0],t[1],t[2])}function fling(e,t,o,n,i){if(e.dummy){e.vel=t.slice();e.homeAt=now()+3e3
;return}const r=++e.flingId;e.hookUntil=0;e.flungAt=now();e.glideUntil=now()+(n||300);opt(e,"airFrictionScale",0);if(!i)call("preventFallDamageNextGrounding",e.id)
;call("setVelocity",e.id,t[0],t[1],t[2]);for(let n=1;n<=(o||0);n++){laterFor(e,n*50,()=>{if(e.flingId===r&&playing(e)&&e.role!=="frozen")call("setVelocity",e.id,t[0],t[1]-CFG.gravity*n*.05,t[2])})}}
function freeze(e){e.anchor=e.pos.slice();e.frozenAt=now();e.flingId++;e.boostUntil=e.invisUntil=e.slowUntil=e.burnUntil=e.ball=e.ballUntil=0;setRole(e,"frozen");call("setVelocity",e.id,0,0,0)
;syncMove(e)}function unfreeze(e){e.anchor=null;setRole(e,"runner");syncMove(e)}function useItem(e,t){const o=now();const n=o-e.lastAlt<220;e.lastAlt=o
;if(!playing(e)||e.hold||e.role==="frozen"||iced(e))return;if(t==="main"&&o<e.hookUntil){if(!n)releaseHook(e);return}if(o<e.cd[t]){if(n)return;if(e.cd[t]-o<=CFG.bufferMs){e.buffer=t;return}
coolingMsg(e,t);return}e.buffer="";fire(e,t,n)}function coolingMsg(e,t){if(now()-e.cdMsgAt<400)return;e.cdMsgAt=now()
;small(e,KITS[e.mKit][t].name+"  あと "+((e.cd[t]-now())/1e3).toFixed(1)+"秒",COL.gray);sound(e,"uiClick",.3,.7)}function fire(e,t,o){const n=now();const i=KITS[e.mKit][t];e.lookDir=look(e)
;e.pos=call("getPosition",e.id)||e.pos;const r=i.use(e,e.lookDir);if(r!==true){if(!o&&r){small(e,r,COL.gray);sound(e,"uiClick",.3,.7)}return false}if(t==="main")e.surgeUntil=n+CFG.surgeMs;if(!i.cd){
comboUp(e,i.name);return true}e.cd[t]=n+i.cd;e.cooling[t]=true;giveItem(e,t);if(t==="main"||!byItem(KITS[e.mKit]))call("initiateMiddleScreenBar",e.id,i.cd);comboUp(e,i.name);return true}
function giveItem(e,t){const o=KITS[e.mKit];const n=e.cooling[t];call("setItemSlot",e.id,t==="sub"&&byItem(o)?1:0,o[t].item,null,{customDisplayName:o[t].name+(o[t].trick?" 次: "+trickOf(e,t).name:""),
customDescription:"右クリック: "+o[t].text+(byItem(o)?"":"\n空中でジャンプ: "+o.main.text),customAttributes:{bar:{fraction:n?.05:1,colour:n?COL.red:COL.green}}})}function canMove(e){const t=now()
;if(e.role==="frozen"||e.hold||iced(e))return false;if(t-e.ballAt<250)return false;if(t<e.hookUntil)return true;if(byItem(KITS[e.mKit]))return!!KITS[e.mKit].double&&e.airMoves<1
;if(e.wall&&t-e.kickAt>180)return true;return e.airMoves<KITS[e.mKit].main.air}function onGround(e){const t=call("getPosition",e.id)||e.pos;for(const e of[-.29,.29])for(const o of[-.29,.29]){
if(solid(t[0]+e,t[1]-.25,t[2]+o)&&!solid(t[0]+e,t[1]+.3,t[2]+o))return true}return false}const allowJump=e=>opt(e,"airJumpCount",e.airUsed+(canMove(e)?1:0));function tickAir(e){const t=now()
;const o=call("getBlockCoordinatesPlayerStandingOn",e.id);if(o&&o.some(e=>!solid(e[0],e[1]+1,e[2])||!solid(e[0],e[1]+2,e[2]))){if(e.dive)diveLand(e);if(e.ball||e.ballUntil>t)ballLand(e)
;if(e.airTicks>=6)e.landedAt=t;const o=t-e.flungAt<250?{floatUntil:e.floatUntil}:null;Object.assign(e,freshAir(),o,o&&{flungAt:e.flungAt});return allowJump(e)}
if(t<e.floatUntil&&e.floatId===e.flingId&&e.role!=="frozen"&&!e.hold&&tickN%2===0)glideStep(e);e.airTicks++;if(e.mKit==="ninja"&&tickN%2===0){if(tickN%4===0)e.lookDir=look(e);const o=findWall(e)
;if(o){e.wall=o;e.wallAt=t}else if(t-e.wallAt>300)e.wall=null}const n=call("getVelocity",e.id);const i=n?n[1]:0;const r=e.mKit==="ninja"&&i<11.8;const s=r?100:300
;if(e.airTicks>3&&i-e.velY>(r?2.5:4)&&i>CFG.jumpPower*.6&&t-e.flungAt>s&&t-e.jumpedAt>s&&!onGround(e))airJump(e);e.velY=i;allowJump(e)}function onJump(e){
if(!playing(e)||e.hold||e.role==="frozen"||iced(e))return;if(now()-e.ballAt<250)return;const t=e.airTicks<=2&&!e.offGround;if(t||onGround(e)){const t=e.airTicks>=6||now()-e.landedAt<250
;Object.assign(e,freshAir(),{offGround:true,landedAt:0});groundJump(e,t);allowJump(e)}else if(now()-e.jumpedAt>60)airJump(e)}
const COMBO_HELP="コンボ: 走りながらしゃがむとスライディング、滑っている間にジャンプで大ジャンプ、着地した瞬間のジャンプで加速。違う技を3秒以内につなぐほど速くなり、5コンボごとに能力がすぐ使えます。";const COMBO_NOTES=[0,2,4,7,9,12,14,16,19];function comboUp(e,t,o){const n=now()
;if(e.dummy||!playing(e))return;if(e.comboUntil<n)e.combo=0;e.comboSame=t===e.comboLast?e.comboSame+1:0;e.comboLast=t;if(e.comboSame<4)e.comboUntil=n+CFG.comboMs;if(e.combo<3||e.comboSame<2){
const t=e.combo;e.combo+=o||1;e.comboBest=Math.max(e.comboBest,e.combo);sound(e,"harp_pling",.4,.7*Math.pow(2,COMBO_NOTES[Math.min(e.combo,COMBO_NOTES.length)-1]/12))
;if(Math.floor(e.combo/5)>Math.floor(t/5))comboBonus(e)}if(e.combo>=4&&e.invisUntil<n&&(!e.trail||e.trail.until<n+300))trail(e,1200,"glint",e.combo>=8?[255,215,90]:[120,230,255],.4);comboHud(e)}
function comboBonus(e){refund(e);big(e,e.combo+" COMBO!",e.combo>=10?COL.gold:COL.green,44,900);ring(e.pos,1.1,e.combo>=10?[255,215,90]:[120,255,180],"glint",.5);shake(e,.12,120)
;sound(e,"exp_levelup",.45,1.1)}function comboHud(e){const t=e.combo>1?Math.ceil((e.comboUntil-now())/CFG.comboMs*10):0;const o=e.combo>=10?COL.gold:e.combo>=5?COL.green:COL.white
;opt(e,"middleTextLower",t>0?[txt(e.combo+" COMBO",o,24+Math.min(e.combo,10),true),txt("  "+e.comboLast+"\n",COL.gray,16),txt("■".repeat(t),o,10),txt("■".repeat(10-t),COL.dark,10)]:"")}
function tickCombo(e){if(e.combo&&(e.comboUntil<now()||e.role==="frozen")){e.combo=0;e.comboLast="";comboHud(e)}else if(e.combo>1&&tickN%4===0)comboHud(e)}function tickSlide(e){
const t=call("isPlayerCrouching",e.id)===true;if(!t){e.crouched=false;return}if(e.crouched||e.airTicks>0||e.hold||e.role==="frozen"||iced(e)||now()-e.slideAt<1e3)return;e.crouched=true
;const o=call("getVelocity",e.id)||[0,0,0];if(Math.sqrt(o[0]*o[0]+o[2]*o[2])<5)return;e.slideAt=now();e.slideDir=flat(o);const n=CFG.slideSpeed;fling(e,[e.slideDir[0]*n,0,e.slideDir[2]*n],6,350)
;trail(e,450,"generic_2",[210,215,225],.5);soundAt(e.pos,"drumSwish1",.4,1.2);comboUp(e,"スライディング")}function groundJump(e,t){const o=now();if(e.slideDir&&o-e.slideAt<700){const t=e.slideDir
;e.slideDir=null;fling(e,[t[0]*CFG.slideSpeed,11.5,t[2]*CFG.slideSpeed],1,450);ring(e.pos,.8,[220,235,255],"glint",.45);soundAt(e.pos,"sweep6",.5,1.4);return comboUp(e,"スライドジャンプ")}
const n=t&&call("getVelocity",e.id);if(!n||Math.sqrt(n[0]*n[0]+n[2]*n[2])<4)return;e.surgeUntil=Math.max(e.surgeUntil,o+700);burst(e.pos,"glint",8,[255,255,255],{r:.5,h:.2,power:3,size:.35,life:.4})
;comboUp(e,"ジャストジャンプ")}const DODGES={runner:"oni",alive:"bomb",crown:"chaser"};function tickDodge(){const e=now();for(const t of players()){if(!DODGES[t.role]){t.dangerAt=0;continue}
const o=withRole(DODGES[t.role]).reduce((e,o)=>iced(o)?e:Math.min(e,dist3(o.pos,t.pos)),99)
;if(o<2.6&&t.safeUntil<e)t.dangerAt=e;else if(t.dangerAt&&e-t.dangerAt>1500)t.dangerAt=0;else if(t.dangerAt&&o>4.5){t.dangerAt=0;if(e-t.dodgedAt<3e3)continue;t.dodgedAt=e;small(t,"ギリギリ回避!",COL.gold)
;comboUp(t,"ギリギリ回避",2)}}}function airJump(e){e.airUsed++;e.jumpedAt=now();if(canMove(e))moveTech(e);allowJump(e)}function moveTech(e){if(now()<e.hookUntil)return releaseHook(e);e.airMoves++
;if(KITS[e.mKit].double)return doubleJump(e);fire(e,"main",false)}function doubleJump(e){const t=call("getVelocity",e.id)||[0,0,0];fling(e,[t[0]*1.1,11,t[2]*1.1],0,400)
;ring(e.pos,.7,[255,215,90],"glint",.45);soundAt(e.pos,"drumSwish1",.6,1.5);comboUp(e,"二段ジャンプ")}function moveButton(e){if(byItem(KITS[e.mKit]))return useItem(e,"main")
;if(!playing(e)||e.hold||e.role==="frozen"||iced(e))return;if(onGround(e))return small(e,"空中でもう一度ジャンプ!",COL.gray);if(canMove(e))moveTech(e);allowJump(e)}function tickKit(e){checkCooldowns(e)
;if(!playing(e))return;tickTrail(e);if(tickN%4===0)aimHint(e);tickAir(e);if(tickN%2===0)tickSlide(e);tickCombo(e);if(e.burnUntil>now())leaveFire(e);if(e.mKit==="chrono"&&tickN%5===0){e.hist.push({
t:now(),p:e.pos.slice()});while(e.hist.length>16)e.hist.shift()}}function checkCooldowns(e){for(const t of["main","sub"]){if(!e.cooling[t]||now()<e.cd[t])continue;e.cooling[t]=false;giveItem(e,t)
;sound(e,t==="main"?"uiClick":"harp_pling",.35,1.5);if(e.buffer===t&&e.role!=="frozen"){e.buffer="";fire(e,t,true)}if(!playing(e))return}}function allied(e,t){if(e===t)return true
;if(e.practice)return!t.dummy;if(!e.room||e.room.mode!=="infection"&&e.room.mode!=="freeze_tag")return false;return e.role==="oni"===(t.role==="oni")}
const around=(e,t,o)=>targets(e).filter(n=>n!==e&&n.role!=="frozen"&&dist3(n.pos,e.pos)<=t&&o(n));const foes=(e,t)=>around(e,t,t=>!allied(e,t)&&t.safeUntil<now())
;const eyeOf=e=>[e.pos[0],e.pos[1]+1.5,e.pos[2]];function findHook(e,t){const o=eyeOf(e);const n=CFG.hookAssist;const i=[-t[2]*n,0,t[0]*n];for(const e of[[0,0,0],[0,n,0],[0,-n,0],i,[-i[0],0,-i[2]]]){
const n=[t[0]+e[0],t[1]+e[1],t[2]+e[2]];const i=Math.sqrt(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]);const r=rayBlock(o,n.map(e=>e/i),22);if(r)return r}return null}function aimHint(e){const t={spider:"main",
ninja:"main",teleporter:"sub",magnet:"main",thunder:"sub"}[e.mKit];if(!t)return;let o="";if(e.role!=="frozen"&&!e.hold){if(e.mKit==="ninja"){
if(e.wall&&e.airTicks>2)o=[txt("[ 壁キック ]",COL.purple,16,true)]}else if(e.mKit==="spider"){if(e.cd.main<=now()&&findHook(e,look(e)))o=[txt("[ フック ]",COL.green,16,true)]}else if(e.cd[t]<=now()){
const n=findSwap(e,look(e));if(n&&!(t==="sub"&&e.mKit==="thunder"&&allied(e,n)))o=[txt("[ "+n.name.slice(0,16)+" ]",COL.purple,16,true)]}}opt(e,"crosshairText",o)}function releaseHook(e){
const t=call("getVelocity",e.id)||[0,0,0];fling(e,[t[0],Math.max(t[1],0)*.5+11,t[2]],0,450);ring(e.pos,.6,[255,255,255],"glint");soundAt(e.pos,"sweep6",.7,1.6)}function useHook(e,t){const o=eyeOf(e)
;const n=findHook(e,t);if(!n)return"フックが届かない";let i=[n.pos[0]+n.face[0]*.7,n.pos[1]-.5,n.pos[2]+n.face[2]*.7];let r=false
;if(n.face[1]>0)i=[n.pos[0],n.y+1.4,n.pos[2]];else if(n.face[1]<0)i[1]=n.y-2.1;else{for(let t=0;t<=2&&!r;t++){const o=[n.x+.5,n.y+t+2.1,n.z+.5]
;if(inArena(o,0,zoneOf(e))&&!solid(n.x,n.y+t+1,n.z)&&!solid(n.x,n.y+t+2,n.z)){i=o;r=true}}}const s=t=>{const o=CFG.gravity;return[(i[0]-e.pos[0])/t,(i[1]-e.pos[1])/t+.5*o*t,(i[2]-e.pos[2])/t]}
;const a=e.pos.slice();const l=clamp(dist3(a,i)/34,.26,.7);const c=s(l);fling(e,c,1,l*1e3);e.hookUntil=now()+l*1e3;const u=e.flingId
;const f=()=>P[e.id]===e&&e.flingId===u&&playing(e)&&e.role!=="frozen";laterFor(e,l*500,()=>{if(!f())return;const t=l/2;const o=[a[0]+c[0]*t,a[1]+c[1]*t-.5*CFG.gravity*t*t,a[2]+c[2]*t]
;if(dist3(o,e.pos)>2.5){const o=s(Math.max(.25,t));call("setVelocity",e.id,o[0],o[1],o[2])}});const d=flat([i[0]-a[0],0,i[2]-a[2]]);if(r)laterFor(e,l*1e3,()=>{if(!f())return
;const t=(i[0]-e.pos[0])*d[0]+(i[2]-e.pos[2])*d[2]
;if(t<.8)call("setVelocity",e.id,c[0]*.35,clamp(c[1]-CFG.gravity*l,-4,5),c[2]*.35);else if(t<3.5&&Math.abs(e.pos[1]-i[1])<3)call("setVelocity",e.id,d[0]*6,clamp((i[1]-e.pos[1])*4,5,11),d[2]*6)})
;const p=call("attemptCreateMeshEntity","Box",{width:.5,height:.5,depth:.5,diffuseColor:[255,90,90],emissiveColor:[255,60,60],lineToEId:e.id},"");if(p){call("setPosition",p,n.pos[0],n.pos[1],n.pos[2])
;later(l*1e3+100,()=>call("deleteMeshEntity",p))}for(let e=1;e<=8;e++){const t=e/8;burst([o[0]+(n.pos[0]-o[0])*t,o[1]+(n.pos[1]-o[1])*t,o[2]+(n.pos[2]-o[2])*t],"glint",5,[255,170,170],{r:.15,power:1,
size:.4})}preset("redFirecrackerSmall",n.pos);burst(n.pos,"square_particle",24,[255,255,255],{power:6,size:.25});ring(e.pos,.7,[255,120,120],"glint");trail(e,l*1e3+200,"glint",[255,110,110],.45)
;soundAt(e.pos,"bow",.8,1.3);soundAt(n.pos,"rpgMetalClick",.7,1);return true}function useWeb(e){const t=foes(e,6);if(!t.length)return"近くに敵がいない"
;for(let t=0;t<3;t++)laterFor(e,t*90,()=>ring(e.pos,1.5+t*2,[245,245,255],"square_particle",.35));burst([e.pos[0],e.pos[1]+.8,e.pos[2]],"square_particle",80,[240,240,240],{r:1,power:14,size:.3,life:.6
});preset("whiteFirecrackerLarge",e.pos);soundAt(e.pos,"cryptWhoosh",.9,1.3);for(const e of t){slow(e,.3,2500,"Cobweb");burst(e.pos,"square_particle",40,[250,250,250],{r:.7,h:2,power:1,size:.3,
life:1.6});shake(e,.4,250);big(e,"クモの巣!",COL.white,36)}big(e,t.length+"人を捕らえた!",COL.white,32);return true}function useDash(e,t){const o=clamp(t[1],-.3,.8);const n=Math.sqrt(1-o*o);const i=flat(t)
;fling(e,[i[0]*n*26,o*16+5,i[2]*n*26],2,400);burst([e.pos[0],e.pos[1]+.8,e.pos[2]],"z-particle",36,[120,255,170],{r:.5,power:8,size:.45,dir1:[-i[0]-.4,0,-i[2]-.4],dir2:[-i[0]+.4,.5,-i[2]+.4]})
;ring(e.pos,.8,[140,255,190],"glint");preset("speedOuter",e.pos);preset("limeFirecrackerSmall",e.pos);trail(e,550,"z-particle",[110,255,160],.5);shake(e,.15,120);soundAt(e.pos,"sweep6",.8,1.2)
;return true}function useOverdrive(e){boost(e,1.55,4e3);big(e,"オーバードライブ!",COL.green,40);beam(e.pos,[120,255,160],50);ring(e.pos,1.2,[120,255,160],"glint",.6);preset("limeFirecrackerLarge",e.pos)
;trail(e,4e3,"z-particle",[90,255,140],.55);for(let t=0;t<8;t++)laterFor(e,t*500,()=>{if(playing(e))preset("speedInner",e.pos)});shake(e,.3,250);soundAt(e.pos,"futureStrangePulse",.8,1.4)
;soundAt(e.pos,"zapAccent2",.6,1.3);return true}function useHop(e,t){const o=flat(t);fling(e,[o[0]*15,11,o[2]*15],1,450);preset("jumpBoostOuter",e.pos);ring(e.pos,.7,[150,255,120],"bubble")
;burst(e.pos,"arrow",14,[150,255,120],{r:.6,power:5,size:.4,dir1:[-.2,.8,-.2],dir2:[.2,1.4,.2]});trail(e,450,"bubble",[150,255,120]);soundAt(e.pos,"drumSwish1",.8,1.4);return true}
function useSuperJump(e,t){const o=flat(t);const n=clamp(1-t[1],0,1)*7;fling(e,[o[0]*n*1.6,23,o[2]*n*1.6],1,900);preset("jumpBoostInner",e.pos);preset("limeFirecrackerLarge",e.pos)
;preset("stomp",e.pos,1.2);ring(e.pos,.8,[150,255,120],"glint",.6);laterFor(e,100,()=>ring(e.pos,1.6,[200,255,170],"glint",.5));beam(e.pos,[150,255,120],70,5);trail(e,1100,"arrow",[170,255,130],.5)
;shake(e,.4,250);soundAt(e.pos,"bigDrumSwish1",.9,1.2);return true}const SIDES=[[1,0],[-1,0],[0,1],[0,-1]];function findWall(e){let t=null;let o=9;for(const[n,i]of SIDES){let r=""
;for(const s of[.5,.85,1.2,1.5]){const a=e.pos[0]+n*s,l=e.pos[2]+i*s;const c=fl(a)+","+fl(l);if(c===r)continue;r=c;if(!solid(a,e.pos[1]+.3,l)&&!solid(a,e.pos[1]+1.3,l))continue
;const u=s-.3*(e.lookDir[0]*n+e.lookDir[2]*i);if(u<o){o=u;t=[-n,-i]}break}}return t}function wallKick(e,t){const o=flat(e.lookDir);const n=o[0]*t[0]+o[2]*t[1];const i=o[0]-t[0]*n,r=o[2]-t[1]*n
;e.kickAt=now();e.airMoves=0;e.wall=null;fling(e,[t[0]*12.5+i*11,13.5,t[1]*12.5+r*11],1,450);burst([e.pos[0]-t[0]*.5,e.pos[1]+.3,e.pos[2]-t[1]*.5],"generic_2",26,[200,160,255],{power:6,size:.4})
;ring([e.pos[0]-t[0]*.5,e.pos[1]+.2,e.pos[2]-t[1]*.5],.5,[210,170,255],"glint");trail(e,450,"soul_0",[180,120,255]);soundAt(e.pos,"drumSwish2",.8,1.3)}function useStep(e,t){const o=findWall(e)||e.wall
;if(o&&now()-e.kickAt>180){wallKick(e,o);return true}const n=flat(t);fling(e,[n[0]*24,4,n[2]*24],2,350);ghost(e.pos,450);const i=e.pos.slice();laterFor(e,100,()=>{if(dist3(i,e.pos)>1)ghost(e.pos,400)
});burst([e.pos[0],e.pos[1]+.8,e.pos[2]],"generic_2",30,[120,80,170],{r:.4,h:1.2,power:3,size:.5});trail(e,400,"soul_0",[150,90,230]);soundAt(e.pos,"rpgCloth1",.8,1.2);return true}
function useSmoke(e){e.invisUntil=now()+3e3;boost(e,1.3,3e3);const t=e.pos.slice();for(let e=0;e<3;e++)later(e*180,()=>burst([t[0],t[1]+.6,t[2]],"generic_2",60,e%2?[120,90,150]:[90,90,100],{r:.8+e*.6,
h:1.6,power:4,size:1.6,life:1.8}));ghost(t,900);preset("purpleFirecrackerSmall",t);soundAt(e.pos,"extinguisherSpray",.7,1.2);big(e,"透明化!",COL.purple,36);return true}
const nearCell=(e,t)=>Math.abs(e.pos[0]-t[0]-.5)<.85&&Math.abs(e.pos[2]-t[2]-.5)<.85&&e.pos[1]>t[1]-1.9&&e.pos[1]<t[1]+.98;function placeSolid(e,t,o,n){
const i=t.filter((o,n)=>t.findIndex(e=>e.join()===o.join())===n&&isAir(...o)&&inArena([o[0]+.5,o[1],o[2]+.5],.3,zoneOf(e))&&!targets(e).concat(e).some(e=>nearCell(e,o)));if(i.length)placeTemp(i,o,n,{
kind:"wall",practice:e.practice});return i.length>0}function useBridge(e,t){const o=flat(t);const n=onGround(e);const i=n?fl(e.pos[1]+.05):fl(e.pos[1])-1;const r=[]
;for(let t=0;t<13;t++)for(const s of[-.5,.5]){const a=t+(n?1.3:0);r.push([fl(e.pos[0]+o[0]*a-o[2]*s),i+(n?fl(t/2):0),fl(e.pos[2]+o[2]*a+o[0]*s)])}if(!placeSolid(e,r,"Ice",4e3))return"ここには置けない"
;boost(e,1.5,3500);for(const e of[2,9,16,24])burst([r[e][0]+.5,r[e][1]+1.1,r[e][2]+.5],"square_particle",16,[190,235,255],{r:.8,power:2,size:.3});trail(e,3500,"glint",[180,235,255],.5)
;soundAt(e.pos,"glass1",.6,1.3);return true}function useFrostWave(e,t){const o=flat(t);const n=foes(e,14).filter(t=>{const n=flat([t.pos[0]-e.pos[0],0,t.pos[2]-e.pos[2]]);return n[0]*o[0]+n[2]*o[2]>.6
});if(!n.length)return"前に敵がいない";const i=e.pos.slice();for(let e=1;e<=7;e++)later(e*45,()=>burst([i[0]+o[0]*e*2,i[1]+.6,i[2]+o[2]*e*2],"square_particle",26,[190,235,255],{r:e*.6,h:1.2,power:3,size:.4
}));soundAt(i,"snow1",1,.8);soundAt(i,"glass2",.6,1);for(const e of n){slow(e,.2,3500,"Snow");ring(e.pos,.7,[190,235,255],"glint");big(e,"凍えて動きにくい!",COL.ice,36)}big(e,n.length+"人を凍えさせた!",COL.ice,32)
;return true}function useWall(e,t){const o=Math.abs(t[0])>Math.abs(t[2]);const n=fl(e.pos[0])+(o?t[0]>0?2:-2:0),i=fl(e.pos[2])+(o?0:t[2]>0?2:-2),r=fl(e.pos[1]+.05);const s=[]
;for(let e=-2;e<=2;e++)for(let t=0;t<4;t++)s.push([n+(o?0:e),r+t,i+(o?e:0)]);if(!placeSolid(e,s,"Light Blue Glass",4500))return"ここには置けない";burst([n+.5,r+2,i+.5],"square_particle",60,[120,200,255],{
r:2.2,h:1,power:3,size:.35});soundAt([n,r,i],"stone1",.9,.9);return true}function useBarrier(e){e.safeUntil=Math.max(e.safeUntil,now()+3500);boost(e,1.35,3500);big(e,"バリア!",COL.blue,40)
;for(let t=0;t<14;t++)laterFor(e,t*250,()=>{if(playing(e))ring(e.pos,.9,[110,200,255],"glint",.5)});beam(e.pos,[110,200,255],40);soundAt(e.pos,"magicAccent2",.7,1.1);return true}
function useMagnetDash(e,t){const o=findSwap(e,t);if(!o)return"視線の先に相手がいない";const n=clamp(dist3(e.pos,o.pos)/38,.25,.7);const i=[0,1,2].map(t=>(o.pos[t]-e.pos[t])/n+(t===1?.5*CFG.gravity*n:0))
;fling(e,i,1,n*1e3);boost(e,1.45,2500);trail(e,2500,"glint",[255,90,140],.5);ring(e.pos,.8,[255,90,140],"glint");ring(o.pos,.8,[255,90,140],"glint");soundAt(e.pos,"sweep6",.8,.9);return true}
function useField(e){const t=foes(e,13);if(!t.length)return"近くに敵がいない";const o=e.practice||e.role==="oni"||e.role==="bomb"||e.role==="chaser";const n=e.pos.slice()
;for(let e=0;e<4;e++)later(e*70,()=>ring(n,o?12-e*3:1+e*3,[255,90,140],"glint",.6));soundAt(n,"futureStrangePulse",.7,.8);for(const e of t){const t=flat([e.pos[0]-n[0],0,e.pos[2]-n[2]])
;const i=o?-clamp(dist3(e.pos,n)*2.2,5,24):24;fling(e,[t[0]*i,8,t[2]*i],1,400,true);slow(e,.5,1500);trail(e,500,"glint",[255,90,140],.5);big(e,o?"引き寄せられた!":"押し返された!",COL.red,36)}
big(e,t.length+"人を"+(o?"引き寄せた!":"押し返した!"),COL.red,32);return true}function useGlide(e,t){const o=flat(t);fling(e,[o[0]*21,onGround(e)?17:10,o[2]*21],1,4e3);e.floatId=e.flingId;e.floatUntil=now()+4e3
;ring(e.pos,.9,[235,245,255],"glint",.5);trail(e,4e3,"glint",[225,240,255],.5);soundAt(e.pos,"drumSwish1",.7,.9);return true}function glideStep(e){const t=call("getVelocity",e.id)
;if(!t||t[1]>-1.5)return;const o=flat(look(e));call("setVelocity",e.id,o[0]*20,-1.5,o[2]*20);call("preventFallDamageNextGrounding",e.id)}function useUpdraft(e){
for(const t of around(e,8,t=>!t.dummy&&allied(e,t)).concat(e)){const o=call("getVelocity",t.id)||[0,0,0];fling(t,[o[0],26,o[2]],1,700);boost(t,1.4,4e3);beam(t.pos,[225,240,255],40,3)
;trail(t,700,"arrow",[225,240,255],.5);if(t!==e)big(t,"上昇気流!",COL.white,32)}soundAt(e.pos,"bigDrumSwish1",.9,1);return true}function usePhase(e,t){const o=flat(t)
;const n=t=>[e.pos[0]+o[0]*t,e.pos[1],e.pos[2]+o[2]*t];let i=0;for(let e=.5;e<=3.5&&!i;e+=.5)if(!bodyFree(n(e)))i=e;let r=null
;for(let t=i+.5;i&&t<=i+7.5&&!r;t+=.25)if(inArena(n(t),.35,zoneOf(e))&&bodyFree(n(t)))r=n(t);ghost(e.pos,500);soundAt(e.pos,"warperPhase1",.7,1.6);if(r){teleport(e,r);ring(r,.8,[200,130,255],"glint")}
fling(e,[o[0]*(r?20:31),6,o[2]*(r?20:31)],r?0:2,350);trail(e,500,"soul_0",[200,130,255]);return true}function useDecoys(e){e.invisUntil=now()+3e3;boost(e,1.45,3e3);for(let t=0;t<8;t++){
const o=t/8*Math.PI*2;const n=[e.pos[0]+Math.cos(o)*2.5,e.pos[1],e.pos[2]+Math.sin(o)*2.5];if(inArena(n,.35,zoneOf(e))&&bodyFree(n))ghost(n,3e3)}ghost(e.pos,3e3)
;burst([e.pos[0],e.pos[1]+.8,e.pos[2]],"soul_0",60,[200,130,255],{r:1.5,h:1,power:4,size:.6});soundAt(e.pos,"warperPhase2",.8,1.3);big(e,"分身!",COL.purple,36);return true}function useDive(e,t){
const o=flat(t);const n=()=>{fling(e,[o[0]*9,-28,o[2]*9],0,200);e.dive=now()};if(onGround(e)){fling(e,[o[0]*12,15,o[2]*12],1,350);laterFor(e,350,()=>{if(playing(e)&&e.role!=="frozen"&&!e.hold)n()})
}else n();trail(e,800,"z-particle",[255,230,90],.5);soundAt(e.pos,"sweep6",.8,.8);return true}function diveLand(e){const t=now()-e.dive<3e3;e.dive=0;if(!t||e.role==="frozen")return;boost(e,1.6,4e3)
;for(const t of foes(e,6))slow(t,.35,2e3);preset("stomp",e.pos,2.2);for(let t=0;t<4;t++)laterFor(e,t*60,()=>ring(e.pos,1+t*1.6,[255,230,90],"glint",.5));trail(e,4e3,"z-particle",[255,230,90],.5)
;shake(e,.3,200);soundAt(e.pos,"zapAccent1",.6,1.1)}function useBolt(e,t){const o=findSwap(e,t);if(!o||allied(e,o)||o.role==="frozen"||o.safeUntil>now())return"視線の先に敵がいない"
;const n=foes(e,40).filter(e=>e===o||dist3(e.pos,o.pos)<=5);for(const e of n){slow(e,.15,2500,"Yellow Glass");for(let t=0;t<3;t++)later(t*80,()=>beam(e.pos,[255,240,120],50,6))
;preset("yellowFirecrackerLarge",e.pos);shake(e,.6,350);big(e,"落雷!",COL.gold,40)}soundAt(o.pos,"zapAccent2",.9,.9);big(e,n.length>1?n.length+"人に落雷!":o.name.slice(0,16)+" に落雷!",COL.gold,32);return true
}const trapsOf=e=>traps.filter(t=>t.owner===e);function floorUnder(e){let t=fl(e[1]+.05);for(let o=0;o<6&&!solid(e[0],t-1,e[2]);o++)t--;return solid(e[0],t-1,e[2])&&!solid(e[0],t,e[2])?t:null}
function useTrap(e){const t=floorUnder(e.pos);if(t===null)return"床の上で使おう";const o=trapsOf(e);if(o.length>=3)dropTraps([o[0]]);traps.push({id:"trap"+ ++trapSeq,owner:e,practice:e.practice,
pos:[e.pos[0],t,e.pos[2]],readyAt:now()+600,seen:[]});small(e,"罠を設置 ("+trapsOf(e).length+"/3)",COL.ice);sound(e,"rpgMetalClick",.7,.8);tickTraps(true);return true}function dropTraps(e){
for(const t of e)for(const e of t.seen)if(P[e.id]===e)call("clearDirectionArrow",e.id,t.id);traps=traps.filter(t=>e.indexOf(t)<0)}
const trapFoes=(e,t)=>targets(e.owner).filter(o=>o!==e.owner&&!allied(e.owner,o)&&o.role!=="frozen"&&o.safeUntil<now()&&!((o.iceSafe||0)>now())&&Math.sqrt((o.pos[0]-e.pos[0])**2+(o.pos[2]-e.pos[2])**2)<=t&&o.pos[1]>e.pos[1]-1.5&&o.pos[1]<e.pos[1]+Math.max(2.8,t-1))
;function tickTraps(e){dropTraps(traps.filter(e=>P[e.owner.id]!==e.owner||!playing(e.owner)||e.practice!==e.owner.practice||e.owner.mKit!=="trapper"));for(const t of traps){if(e===true||tickN%10===0){
for(const e of t.practice?[t.owner]:players(t.owner.room)){const o=t.seen.indexOf(e);if(allied(t.owner,e)){call("setDirectionArrow",e.id,t.id,[t.pos[0],t.pos[1]+.3,t.pos[2]],"罠",true,{color:COL.ice})
;if(o<0)t.seen.push(e)}else if(o>=0){t.seen.splice(o,1);call("clearDirectionArrow",e.id,t.id)}}}if(t.readyAt>now()||!t.practice&&t.owner.room.phase!=="play")continue;const o=trapFoes(t,2.5)
;if(o.length)springTrap(t,o)}}function springTrap(e,t){dropTraps([e]);for(const e of t)iceUp(e);ring(e.pos,2.5,[150,230,255],"glint",.6);preset("lightBlueFirecrackerLarge",e.pos)
;soundAt(e.pos,"glass1",1,.8);big(e.owner,t.map(e=>e.name.slice(0,12)).slice(0,2).join("、")+" が罠にかかった!",COL.ice,32);sound(e.owner,"exp_collect",.7,1.3)}function iceUp(e){e.slowUntil=0;if(!e.dummy){
e.flingId++;e.boostUntil=e.invisUntil=e.hookUntil=e.floatUntil=e.dive=e.burnUntil=e.ball=e.ballUntil=0;e.buffer="";call("setVelocity",e.id,0,0,0)}else e.vel=null;slow(e,0,3e3,"Ice")
;e.iceSafe=now()+4500;if(!e.dummy)syncMove(e);big(e,"罠にかかった! 氷漬け",COL.ice,40);shake(e,.4,250);for(let t=0;t<10;t++)later(t*300,()=>{if(!iced(e))return;beam(e.pos,[150,230,255],24,5)
;ring(e.pos,.9,[190,240,255],"glint",.5);if(t%2===0)preset("glowingOuter",e.pos)})}function useTrapBlast(e){const t=trapsOf(e);if(!t.length)return"罠を置いていない";let o=0;for(const e of t){
const t=trapFoes(e,5);if(t.length){o+=t.length;springTrap(e,t)}}if(!o)return"罠の近くに敵がいない";big(e,o+"人を氷漬けにした!",COL.ice,36);return true}
const ownerHere=(e,t)=>P[e.owner.id]===e.owner&&playing(e.owner)&&e.session===e.owner.session&&e.owner.mKit===t;const flatDist=(e,t)=>Math.sqrt((e[0]-t[0])**2+(e[2]-t[2])**2)
;const portalsOf=e=>portals.filter(t=>t.owner===e&&t.session===e.session);const PORTAL_RGB=[[80,170,255],[255,160,60]];function usePortal(e){const t=floorUnder(e.pos);const o=[e.pos[0],t,e.pos[2]]
;if(t===null||!bodyFree(o))return"床の上で使おう";const n=portalsOf(e);if(n.length>=2)portals=portals.filter(e=>e!==n[0]);const i=n[n.length-1];const r=now()+25e3;if(i)i.until=r;portals.push({owner:e,
session:e.session,pos:o,color:i?1-i.color:0,until:r});e.inPortal=true;small(e,i?"ポータルがつながった!":"もう1つ置くとつながる",COL.blue);ring(o,1,PORTAL_RGB[i?1-i.color:0],"glint",.6);soundAt(o,"warperPhase1",.6,1.2)
;return true}function warp(e,t){if(!bodyFree(t.pos)){small(e,"出口がふさがっている",COL.gray);return false}const o=e.pos.slice();ghost(o,400);teleport(e,[t.pos[0],t.pos[1]+.02,t.pos[2]]);e.inPortal=true
;boost(e,1.4,2500);for(const e of[o,t.pos]){ring(e,1,PORTAL_RGB[t.color],"glint",.6);beam(e,PORTAL_RGB[t.color],30,3)}soundAt(o,"warperPhase2",.6,1.4);soundAt(t.pos,"warperPhase2",.7,1.4);return true}
function useRecall(e){const t=portalsOf(e).sort((t,o)=>dist3(o.pos,e.pos)-dist3(t.pos,e.pos));if(!t.length)return"ポータルを置いていない";if(dist3(t[0].pos,e.pos)<2.5)return"ほかの場所で使おう"
;const o=around(e,5,t=>!t.dummy&&!t.practice&&allied(e,t));if(!warp(e,t[0]))return"出口がふさがっている";boost(e,1.5,3e3);for(const e of o)if(!iced(e)&&!e.hold&&warp(e,t[0]))big(e,"緊急ワープ!",COL.blue,32)
;big(e,"緊急ワープ!",COL.blue,36);return true}function tickPortals(){portals=portals.filter(e=>e.until>now()&&ownerHere(e,"portal"))
;if(tickN%6===0)for(const e of portals)ring(e.pos,.9,PORTAL_RGB[e.color],"glint",.45);for(const e of all()){if(!playing(e)||e.role==="frozen"||e.hold||iced(e))continue
;const t=portals.filter(t=>(e===t.owner||!e.practice&&e.room===t.owner.room&&allied(t.owner,e))&&flatDist(e.pos,t.pos)<1.1&&e.pos[1]>t.pos[1]-.6&&e.pos[1]<t.pos[1]+1.8)[0];if(!t){e.inPortal=false
;continue}if(e.inPortal)continue;e.inPortal=true;const o=portalsOf(t.owner).filter(e=>e!==t)[0];if(o)warp(e,o)}}function addFire(e,t,o){const n=floorUnder(t)
;if(n===null||!inArena([t[0],n,t[2]],.2,zoneOf(e)))return;const i=fires.filter(t=>t.owner===e);if(i.length>=40)fires=fires.filter(e=>e!==i[0]);fires.push({owner:e,session:e.session,pos:[t[0],n,t[2]],
until:now()+o})}function useFlame(e,t){const o=flat(t);fling(e,[o[0]*24,6,o[2]*24],2,350);boost(e,1.5,3500);e.burnUntil=now()+3500;e.fireAt=null;preset("orangeFirecrackerLarge",e.pos)
;trail(e,3500,"pixel_puff_6",[255,130,40],.5);soundAt(e.pos,"cannonFire1",.4,1.6);return true}function leaveFire(e){if(e.fireAt&&dist3(e.fireAt,e.pos)<1.5)return;e.fireAt=e.pos.slice()
;addFire(e,e.pos,4e3)}function useFireRing(e){for(let t=0;t<20;t++){const o=t/20*Math.PI*2;addFire(e,[e.pos[0]+Math.cos(o)*4.5,e.pos[1]+1,e.pos[2]+Math.sin(o)*4.5],5e3)}
ring(e.pos,4.5,[255,150,50],"pixel_puff_6",.8);preset("redFirecrackerLarge",e.pos);shake(e,.3,200);soundAt(e.pos,"cannonFire2",.6,1.3);big(e,"炎の輪!",COL.orange,36);return true}function tickFires(){
fires=fires.filter(e=>e.until>now()&&ownerHere(e,"flame"));fires.forEach((e,t)=>{if((tickN+t)%8===0)burst([e.pos[0],e.pos[1]+.2,e.pos[2]],"pixel_puff_6",7,t%2?[255,90,30]:[255,180,50],{r:.45,h:.5,
power:2,size:.55,life:.6,dir1:[-.1,.8,-.1],dir2:[.1,1.4,.1]});for(const t of targets(e.owner)){if((t.burnSafe||0)>now()||allied(e.owner,t)||t.role==="frozen"||t.safeUntil>now()||iced(t))continue
;if(flatDist(t.pos,e.pos)<1.1&&t.pos[1]>e.pos[1]-.6&&t.pos[1]<e.pos[1]+1.5)burn(t,e)}})}function burn(e,t){e.burnSafe=now()+2e3;const o=flat([e.pos[0]-t.pos[0],0,e.pos[2]-t.pos[2]])
;fling(e,[(o[0]||0)*5,9,(o[2]||0)*5],1,300,true);slow(e,.4,2e3);preset("orangeFirecrackerSmall",e.pos);trail(e,1500,"pixel_puff_6",[255,130,40],.5);soundAt(e.pos,"firecracker1",.5,1.2)
;big(e,"あちち!",COL.orange,40);shake(e,.4,250);small(t.owner,e.name.slice(0,16)+" が炎に触れた!",COL.orange)}const TRICKS={
main:[["runner","main"],["jumper","sub"],["blaster","main"],["teleporter","main"],["phantom","main"],["glider","main"]],
sub:[["runner","sub"],["ninja","sub"],["guardian","sub"],["glider","sub"],["phantom","sub"]]};function trickOf(e,t){const o=TRICKS[t];if(e.trick[t]===undefined)e.trick[t]=fl(Math.random()*o.length)
;const[n,i]=o[e.trick[t]];return KITS[n][i]}function useTrick(e){return(t,o)=>{const n=trickOf(t,e).use(t,o);if(n!==true)return n;const i=TRICKS[e].length
;t.trick[e]=(t.trick[e]+1+fl(Math.random()*(i-1)))%i;small(t,"次: "+trickOf(t,e).name,COL.green);return true}}function useBall(e,t){const o=flat(t);fling(e,[o[0]*12,-26,o[2]*12],0,250);e.ball=now()
;trail(e,600,"bubble",[255,235,90],.45);soundAt(e.pos,"sweep6",.6,1);return true}function useBallMode(e,t){const o=flat(t);e.ballUntil=now()+5e3;fling(e,[o[0]*16,13,o[2]*16],1,450)
;big(e,"ボールモード!",COL.green,36);preset("bouncinessOuter",e.pos);soundAt(e.pos,"bigDrumSwish2",.7,1.5);return true}function ballLand(e){const t=now();const o=e.ball&&t-e.ball<3e3
;const n=e.ballUntil>t&&t-e.flungAt>250;e.ball=0;if(!o&&!n||e.role==="frozen"||e.hold||iced(e))return;e.ballAt=t;e.lookDir=look(e);const i=flat(e.lookDir);fling(e,[i[0]*17,o?17:13,i[2]*17],1,500)
;preset("bouncinessInner",e.pos);ring(e.pos,.8,[255,235,90],"bubble",.5);burst(e.pos,"bubble",16,[255,235,90],{power:7,size:.4,dir1:[-.6,.6,-.6],dir2:[.6,1.2,.6]})
;trail(e,500,"bubble",[255,235,90],.45);soundAt(e.pos,"bigDrumSwish2",.6,o?1.5:1.8);comboUp(e,"バウンド");if(e.ballUntil<=t)return;const r=foes(e,4);for(const e of r){slow(e,.45,1500)
;big(e,"ドスン!",COL.gold,36);shake(e,.5,250)}if(r.length){preset("stomp",e.pos,2);ring(e.pos,4,[255,235,90],"glint",.6)}}function useBlink(e,t){let o=null;for(let n=7;n>=1.5&&!o;n-=.5){
for(const i of[0,.5,1]){const r=[e.pos[0]+t[0]*n,e.pos[1]+t[1]*n+i,e.pos[2]+t[2]*n];if(i&&t[1]>.3)break;if(fl(r[1]+.02)>fl(r[1]))r[1]=fl(r[1])+1;if(inArena(r,.35,zoneOf(e))&&bodyFree(r)){o=r;break}}}
if(!o)return"ここでは使えない";const n=e.pos.slice();ghost(n,500);preset("purpleFirecrackerLarge",n);for(let e=0;e<=5;e++){const t=e/5
;burst([n[0]+(o[0]-n[0])*t,n[1]+.9+(o[1]-n[1])*t,n[2]+(o[2]-n[2])*t],"soul_0",7,[190,120,255],{r:.25,power:1,size:.5})}soundAt(n,"warperPhase1",.8,1.3);teleport(e,o);const i=flat(t)
;fling(e,[i[0]*13,4,i[2]*13],0,350);ring(o,.7,[220,170,255],"glint");beam(o,[210,150,255],30,2);trail(e,250,"soul_0",[190,120,255]);return true}function findSwap(e,t){
const o=e.mKit==="teleporter"?18:26;let n=null;let i=99;for(const r of targets(e)){if(r===e)continue;const s=[r.pos[0]-e.pos[0],r.pos[1]+.9-e.pos[1]-1.5,r.pos[2]-e.pos[2]]
;const a=s[0]*t[0]+s[1]*t[1]+s[2]*t[2];if(a<=0||a>o||a>=i)continue;const l=Math.sqrt(Math.max(0,s[0]*s[0]+s[1]*s[1]+s[2]*s[2]-a*a));if(l<=1.6+.12*a){n=r;i=a}}return n}function useSwap(e,t){
const o=findSwap(e,t);if(!o)return"視線の先に相手がいない";const n=e.pos.slice();const i=o.pos.slice();teleport(e,i);teleport(o,n);for(const t of[e,o]){t.noTouchUntil=Math.max(t.noTouchUntil,now()+400)
;preset("magentaFirecrackerLarge",t.pos);ring(t.pos,.9,[255,130,255],"glint",.5);beam(t.pos,[255,120,255],50,4);shake(t,.5,300)}ghost(n,600);ghost(i,600);for(let e=0;e<=8;e++){const t=e/8
;burst([n[0]+(i[0]-n[0])*t,n[1]+1+(i[1]-n[1])*t,n[2]+(i[2]-n[2])*t],"soul_0",6,[255,130,255],{r:.2,power:1,size:.5})}big(e,"スワップ!",COL.purple,40);big(o,e.name+" と入れ替わった!",COL.purple,32)
;soundAt(n,"warperPhase2",.8,1);soundAt(i,"warperPhase2",.8,1);return true}function useRewind(e){const t=now()-3e3;let o=null;for(const n of e.hist)if(n.t<=t||!o)o=n
;if(!o||now()-o.t<1e3)return"まだ戻れない";let n=o.p.slice();if(!bodyFree(n))n[1]+=1;if(!bodyFree(n))return"戻る場所がふさがっている";e.hist.filter(e=>e.t>=o.t).forEach((e,t)=>{
burst([e.p[0],e.p[1]+.9,e.p[2]],"glint",9,[255,220,110],{size:.5,power:1,h:.8});if(t%4===0)ghost(e.p,700)});preset("yellowFirecrackerLarge",e.pos);soundAt(e.pos,"pulseFromTheDark",.7,1.6)
;teleport(e,n);call("setVelocity",e.id,0,0,0);preset("yellowFirecrackerLarge",n);ring(n,.9,[255,215,90],"glint",.5);beam(n,[255,215,90],40);shake(e,.3,200);soundAt(n,"magicAccent1",.7,1.2);e.hist=[]
;return true}function useTimeStop(e){const t=foes(e,7);if(!t.length)return"近くに敵がいない";const o=e.pos.slice();for(let e=0;e<4;e++)later(e*80,()=>ring(o,1+e*2,[255,215,90],"glint",.6))
;burst([o[0],o[1]+.5,o[2]],"glint",120,[255,215,90],{r:5,h:3,power:.6,size:.5,life:2});preset("yellowFirecrackerLarge",o);soundAt(o,"suspenseRiser",.7,1.8);soundAt(o,"pulseFromTheDark",.7,.8)
;for(const e of t){slow(e,.4,2e3,"Yellow Glass");ring(e.pos,.7,[255,215,90],"glint");big(e,"時間が遅くなった!",COL.gold,36)}big(e,t.length+"人の時間を止めた!",COL.gold,32);return true}function useRocket(e,t){
const o=flat(t);fling(e,[o[0]*17,16.5+Math.max(0,t[1])*3,o[2]*17],1,600);preset("orangeFirecrackerLarge",e.pos);preset("redFirecrackerLarge",e.pos);preset("stomp",e.pos,1.5)
;burst(e.pos,"pixel_puff_6",50,[255,140,40],{r:.6,power:9,size:.8,life:.7});ring(e.pos,1,[255,170,60],"pixel_puff_6",.6);trail(e,800,"pixel_puff_6",[255,130,40],.6);shake(e,.5,300)
;soundAt(e.pos,"cannonFire1",.8,1.2);return true}function useShockwave(e){const t=around(e,6,e=>e.safeUntil<now());if(!t.length)return"近くに相手がいない";const o=e.pos.slice();preset("stomp",o,3)
;preset("orangeFirecrackerLarge",o,1.5);for(let e=0;e<4;e++)later(e*60,()=>ring(o,1+e*1.7,[255,150,60],"pixel_puff_6",.8));burst([o[0],o[1]+.4,o[2]],"pixel_puff_6",80,[255,150,60],{r:1,power:16,
size:.8,life:.6,dir2:[1,.3,1]});shake(e,.5,350);soundAt(o,"cannonFire2",1,.9);soundAt(o,"hauntedHorrorImpact",.6,1.4);for(const o of t){let t=flat([o.pos[0]-e.pos[0],0,o.pos[2]-e.pos[2]])
;if(!t[0]&&!t[2])t=flat(e.lookDir);fling(o,[t[0]*15,10,t[2]*15],1,300,true);trail(o,700,"pixel_puff_6",[255,170,80],.6);preset("orangeFirecrackerSmall",o.pos);big(o,"吹き飛ばされた!",COL.orange,36)
;shake(o,.7,400)}big(e,t.length+"人を吹き飛ばした!",COL.orange,32);return true}const isAir=(e,t,o)=>call("getBlock",e,t,o)==="Air";function placeTemp(e,t,o,n){const i=e.filter(e=>isAir(e[0],e[1],e[2]))
;for(const e of i)call("setBlock",e[0],e[1],e[2],t);temps.push({room:M,cells:i,block:t,until:now()+o,...n})}function removeTemp(e){
for(const t of e.cells)if(call("getBlock",t[0],t[1],t[2])===e.block)call("setBlock",t[0],t[1],t[2],"Air")}function usePad(e){const t=fl(e.pos[0]),o=fl(e.pos[2]);let n=fl(e.pos[1]+.05)
;if(isAir(t,n-1,o)&&n-1>=at(zoneOf(e).at,0,0,0)[1])n--;if(!isAir(t,n,o)||!inArena([t+.5,n,o+.5],0,zoneOf(e))||solid(t,n+1,o)||solid(t,n+2,o))return"ここには置けない"
;placeTemp([[t,n,o]],"Block of Emerald",5e3,{kind:"pad",practice:e.practice,x:t+.5,y:n+1,z:o+.5});for(const i of e.practice?trainees():players()){
if(Math.abs(i.pos[0]-t-.5)<.8&&Math.abs(i.pos[2]-o-.5)<.8&&i.pos[1]>n-1.7&&i.pos[1]<n+1&&i.role!=="frozen"){teleport(i,[i.pos[0],n+1.05,i.pos[2]]);bounce(i)}}bounce(e);return true}function bounce(e){
if(now()-e.bouncedAt<400||e.role==="frozen"||e.hold)return;e.bouncedAt=now();const t=call("getVelocity",e.id)||[0,0,0];fling(e,[t[0]*1.2,19,t[2]*1.2],1,500);preset("jumpBoostInner",e.pos)
;preset("greenFirecrackerSmall",e.pos);ring(e.pos,.7,[90,255,150],"glint",.5);burst(e.pos,"arrow",26,[90,255,150],{power:9,size:.5,dir1:[-.2,1,-.2],dir2:[.2,1.5,.2]})
;trail(e,700,"arrow",[90,255,150],.45);soundAt(e.pos,"bigDrumSwish2",.8,1.4);comboUp(e,"ジャンプ台")}function useGate(e){const t=fl(e.pos[0]),o=fl(e.pos[2]);let n=fl(e.pos[1]+.05)
;for(let e=0;e<4&&!solid(t,n-1,o);e++)n--;const i=[];for(let r=-1;r<=1;r++)for(let s=-1;s<=1;s++){if(inArena([t+r+.5,n,o+s+.5],0,zoneOf(e))&&isAir(t+r,n,o+s)&&solid(t+r,n-1,o+s))i.push([t+r,n,o+s])}
if(!i.length)return"床の上で使おう";placeTemp(i,"Yellow Carpet",6e3,{kind:"gate",practice:e.practice,owner:e.id,x:t+.5,y:n,z:o+.5});preset("speedInner",[t+.5,n,o+.5],1.5)
;preset("yellowFirecrackerLarge",[t+.5,n,o+.5]);ring([t+.5,n,o+.5],1.6,[255,225,90],"glint",.5);soundAt(e.pos,"futureStrangePulse",.7,1.2);return true}function tickTemps(){const e=now()
;for(const t of temps){if(t.until<=e){removeTemp(t);t.done=true;continue}if(t.kind==="wall"||!t.practice&&(!t.room||t.room.phase!=="play"))continue
;if(tickN%5===0)burst([t.x,t.y+.1,t.z],t.kind==="pad"?"arrow":"z-particle",8,t.kind==="pad"?[90,255,150]:[255,225,90],{r:t.kind==="pad"?.4:1.4,power:3,size:.35,life:.8,dir1:[0,.8,0],dir2:[0,1.3,0]})
;const o=t.kind==="gate"?P[t.owner]:null;for(const n of t.practice?trainees():players(t.room)){const i=n.pos[1]-t.y
;if(t.kind==="pad"&&Math.abs(n.pos[0]-t.x)<.8&&Math.abs(n.pos[2]-t.z)<.8&&i>-.15&&i<.3)bounce(n);if(o&&Math.abs(n.pos[0]-t.x)<1.7&&Math.abs(n.pos[2]-t.z)<1.7&&i>-.2&&i<1.2&&allied(o,n)){
if(n.boostUntil<e){small(n,"スピードアップ!",COL.gold);sound(n,"exp_collect",.6,1.5);trail(n,3e3,"z-particle",[255,225,90])}if(n.boostUntil<e+2800)boost(n,Math.max(1.4,n.boostUntil>e?n.boostMul:0),3e3)}}}
if(temps.some(e=>e.done))temps=temps.filter(e=>!e.done)}function clearTemps(){for(const e of temps)if(e.room===M)removeTemp(e);temps=temps.filter(e=>e.room!==M)}
const waiting=()=>all().filter(e=>!e.inMatch&&!e.afk&&e.ready);const at=(e,t,o,n)=>[CFG.arena.x+(e.dx||0)+t,CFG.arena.y+(e.dy||0)+o,CFG.arena.z+(e.dz||0)+n];const ap=(e,t,o)=>at(stage.at,e,t,o)
;const lp=(e,t,o)=>at(CFG.lobby,e,t,o);const LOBBY_SPAWN=[11,0,16.5];const oneIn=(e,t)=>clamp(Math.round(e/(t||4)),1,Math.max(1,e-1));const bombCount=e=>oneIn(e,CFG.bombPer);function startOni(e){
for(const t of e)setRole(t,"runner");if(M.solo)return;const t=oneIn(e.length,CFG.oniPer[M.mode]);for(const o of shuffle(e).slice(0,t)){o.firstOni=true;setRole(o,"oni")}}function newOni(e){
const t=pick(e);if(!t)return;t.anchor=null;t.firstOni=true;setRole(t,"oni");syncMove(t);big(t,"あなたが新しい鬼!",COL.red,48);tellOthers([t],t.name+" が新しい鬼になった",COL.red);soundMatch("horrorAccent1",.6,1.2)}
function giveBomb(e){setRole(e,"bomb");e.hadBomb=true;e.invisUntil=0}function nextBombs(e){const t=shuffle(e).slice(0,bombCount(e.length));M.roundEndsAt=now()+CFG.bombSec*1e3;for(const e of t){
giveBomb(e);e.lockUntil=now()+CFG.passLockMs;big(e,"あなたが爆弾持ち!",COL.orange,48)}tellOthers(t,t.length>1?"爆弾持ちは "+t.length+"人!":t[0].name+" が爆弾持ち!",COL.orange)}function explode(){const e=withRole("bomb")
;for(const t of e){t.role="spec";t.hudDirty=true}for(const t of e)guard("explode",()=>{const e=t.pos;setRole(t,"spec");preset("redFirecrackerLarge",e,1);preset("orangeFirecrackerLarge",e,1.5)
;preset("stomp",e,2);soundAt(e,"cannonFire",1,.8,60);for(const t of players())if(dist3(t.pos,e)<10)shake(t,.6,400);spectate(t);big(t,"爆発! 脱落...",COL.red,48,1800)})
;if(e.length)tellOthers(e,e.map(e=>e.name.slice(0,16)).slice(0,4).join("、")+" が爆発した!",COL.red);const t=players();if(t.length<=1)return endMatch(t,(t[0]?t[0].name:"")+" の勝利!",COL.orange);nextBombs(t)}
function spectate(e){e.boostUntil=e.slowUntil=e.invisUntil=0;call("clearInventory",e.id);opt(e,"customButtons",[]);opt(e,"fallDamage",false);opt(e,"airJumpCount",0);opt(e,"canFly",true)
;teleport(e,ap(...stage.watch));syncMove(e);call("setItemSlot",e.id,3,"Red Concrete",null,{customDisplayName:"ロビーへ戻る",customDescription:"右クリックで戻る"});call("setItemSlot",e.id,4,"Iron Sword",null,{
customDisplayName:"練習部屋",customDescription:"右クリックで入る"});opt(e,"highlightedHotbarSlots",[3,4]);say(e,"観戦モード: ジャンプ 2 回で飛べます。4番のアイテムでロビー、5番で練習部屋へ行けます",COL.gray)}function startRooms(){
const e=shuffle(waiting()).sort((e,t)=>MODE_KEYS.indexOf(votes.mode[e.id])-MODE_KEYS.indexOf(votes.mode[t.id]));const t=Math.min(freeStages().length,Math.ceil(e.length/CFG.roomMax))
;for(let o=0;o<t;o++){const n=e.slice(fl(o*e.length/t),fl((o+1)*e.length/t));guard("start",()=>startMatch(decideMode(n),decideStage(n),n))}clearVotes()}function clearVotes(){votes={mode:{},stage:{}}
;votesChanged()}function startMatch(e,t,o){if(!mapReady||build||!o.length||freeStages().indexOf(t)<0)return false;const n={stage:STAGES[t],mode:e,phase:"intro",ids:o.map(e=>e.id),solo:o.length<2,
playAt:now()+CFG.introSec*1e3,endsAt:0,roundEndsAt:0,passLockUntil:0,warned:false,count:o.length};lobbyEndsAt=0;rooms.push(n);inRoom(n,()=>openMatch(o));return true}function openMatch(e){
const t=MODES[M.mode];for(const t of e){quitPractice(t);Object.assign(t,freshMatchState(t.kit));t.inMatch=true;t.room=M;t.creative=call("getClientOption",t.id,"creative")===true}t.start(e)
;const o=shuffle(stage.lead);const n=shuffle(stage.spawns);let i=0,r=0;for(const s of e){const e=FAST_ROLES[s.role]||s.role==="crown";enterArena(s,e?o[i++%o.length]:n[r++%n.length],e)
;const a=ROLES[s.role];big(s,t.name,t.color,56,1500);small(s,"ステージ: "+stage.name,stage.color);if(s.st.games<3)say(s,COMBO_HELP,COL.green);laterFor(s,500,()=>big(s,"あなたは "+a.label,a.color,40,1500))}
if(M.solo)say(e[0],"1人なので練習モードです (コインと勝敗なし)",COL.gray);for(let e=3;e>=1;e--){later((CFG.introSec-e)*1e3,()=>{if(M.phase!=="intro")return;for(const t of joined()){big(t,String(e),COL.white,64,800)
;sound(t,"game_start_countdown_0"+(4-e),.5,1)}},true)}}function armKit(e,t){if(e.practice&&t){e.flingId++;Object.assign(e,{mKit:t,cd:{main:0,sub:0},cooling:{main:false,sub:false},buffer:"",
hookUntil:0,hist:[],boostUntil:0,invisUntil:0,surgeUntil:0,trail:null},freshAir())}const o=KITS[e.mKit];opt(e,"fallDamage",!o.noFall);opt(e,"airJumpCount",0);opt(e,"crosshairText","")
;opt(e,"customButtons",[{id:"main",icon:o.main.item,keycode:"KeyR",description:o.main.name},{id:"sub",icon:o.sub.item,keycode:"KeyF",description:o.sub.name}]);call("clearInventory",e.id)
;if(byItem(o))giveItem(e,"main");giveItem(e,"sub");call("setSelectedInventorySlotI",e.id,0)}function readyBody(e){if(e.creative)call("setClientOption",e.id,"creative",false);lockItems(e,true)
;opt(e,"canFly",false);opt(e,"movementBasedFovScale",CFG.speedFov);call("setHealth",e.id,100)}function enterArena(e,t,o){readyBody(e);armKit(e)
;opt(e,"highlightedHotbarSlots",byItem(KITS[e.mKit])?[0,1]:[0]);const n=ap(t[0],t[1],t[2]);holdAt(e,n);const i=ap(stage.size/2,0,stage.size/2);const r=o?-1:1
;call("setCameraDirection",e.id,[(i[0]-n[0])*r||.1,r<0?-.6:0,(i[2]-n[2])*r||.1])}function beginPlay(){const e=now();const t=MODES[M.mode];M.phase="play"
;M.endsAt=e+(CFG.modeSec[M.mode]||(M.solo?120:36e3))*1e3;if(t.begin)t.begin();for(const e of joined()){release(e);e.hudDirty=true;big(e,"START!",COL.gold,64,1e3)
;sound(e,"game_start_countdown_final",.6,1);const t=ROLES[e.role];laterFor(e,700,()=>small(e,t.goal||"能力を試そう",t.color));const o=KITS[e.mKit]
;laterFor(e,1900,()=>small(e,(byItem(o)?"1番のアイテム: ":"空中でもう一度ジャンプ: ")+o.main.name,o.color));laterFor(e,3100,()=>small(e,(byItem(o)?"2":"1")+"番のアイテム: "+o.sub.name,o.color))
;laterFor(e,6e3,()=>opt(e,"highlightedHotbarSlots",[]))}}function endMatch(e,t,o){if(!M||M.phase==="result")return;M.phase="result";M.resultUntil=now()+CFG.resultSec*1e3;clearTemps();const n=M.solo
;for(const i of joined()){const r=e.indexOf(i)>=0;call("clearDirectionArrow",i.id,null);i.boostUntil=i.slowUntil=i.invisUntil=0;i.hold=null;const s=i.role==="runner";if(i.role==="frozen"){
i.anchor=null;i.role="runner";applyLook(i)}opt(i,"highlightedHotbarSlots",[]);syncMove(i);i.hudDirty=true;if(n){big(i,"練習終了",COL.white,48,2500);continue}big(i,t,o,48,3e3)
;laterFor(i,600,()=>big(i,r?"WIN!":"LOSE",r?COL.gold:COL.gray,56,2500));if(r){i.wins++;const e=["yellow","red","lightBlue","lime","magenta"]
;e.forEach((e,t)=>laterFor(i,t*450,()=>preset(e+"FirecrackerLarge",[i.pos[0]+Math.random()*3-1.5,i.pos[1]+1.5,i.pos[2]+Math.random()*3-1.5])))}sound(i,r?"crowdCheer":"lowDrum1",.7,1)
;const a=CFG.coin.join+(r?CFG.coin.win:0);recordMatch(i,r,a,s);i.coins+=a;laterFor(i,1200,()=>showCoins(i,a))}if(n)return;sayHere(MODES[M.mode].name+"  "+t,o)
;if(e.length)sayHere("勝者: "+e.map(e=>"【"+titleOf(e.title).name+"】"+e.name).join(", ").slice(0,300),COL.gold)}function recordMatch(e,t,o,n){const i=e.st;i.games++;i.earned+=o
;i.bestTags=Math.max(i.bestTags,e.mTags);if(e.comboBest>1)say(e,"最高コンボ: "+e.comboBest+(e.comboBest>i.bestCombo?"  自己ベスト更新!":"  (自己ベスト "+i.bestCombo+")"),COL.gold)
;i.bestCombo=Math.max(i.bestCombo,e.comboBest);i.streak=t?i.streak+1:0;i.bestStreak=Math.max(i.bestStreak,i.streak);if(t){if(n&&(M.mode==="infection"||M.mode==="freeze_tag"))i.escapes++
;if(M.mode==="crown_tag")i.crownWins++;if(M.mode==="hot_potato"){i.bombWins++;if(!e.hadBomb&&M.count>=3)i.cleanBomb++}}checkTitles(e,2200)}function closeMatch(){const e=joined();clearTemps()
;rooms=rooms.filter(e=>e!==M);M=null;for(const t of e)backToLobby(t);votesChanged()}function backToLobby(e){if(lobbyEndsAt)lobbyEndsAt=Math.max(lobbyEndsAt,now()+8e3);e.inMatch=false;e.room=null
;if(e.creative)call("setClientOption",e.id,"creative",true);enterLobby(e)}function leaveSpec(e){if(!M||M.phase!=="play"||e.role!=="spec")return false;recordMatch(e,false,CFG.coin.join,false)
;e.coins+=CFG.coin.join;M.ids=M.ids.filter(t=>t!==e.id);backToLobby(e);showCoins(e,CFG.coin.join);return true}function leaveMatch(e){if(!M||M.ids.indexOf(e.id)<0)return;M.ids=M.ids.filter(t=>t!==e.id)
;if(!M.ids.length)return closeMatch();if(M.phase==="result"||M.solo||e.role==="spec")return;tellOthers([],e.name+" が退出",COL.gray)
;if(M.mode!=="hot_potato"&&M.ids.length<2)return endMatch([],"人数不足で終了",COL.gray);MODES[M.mode].left(e)}function tryTouch(e,t,o){if(!e||!t||e===t||!inPlay(e)||!inPlay(t)||e.room!==t.room)return
;const n=now();if(e.role==="frozen"||iced(e)||n<e.noTouchUntil||n<t.safeUntil)return;MODES[M.mode].touch(e,t,o)}const TOUCHERS={oni:["runner"],runner:["frozen"],bomb:["alive"],chaser:["crown"]}
;function closeEnough(e,t){const o=[0,1,2].map(o=>e.pos[o]-t.pos[o]);const n=e.prev&&t.prev?[0,1,2].map(o=>e.prev[o]-t.prev[o]):o;const i=[o[0]-n[0],o[1]-n[1],o[2]-n[2]];const r=i[0]*i[0]+i[2]*i[2]
;const s=r>1e-4&&r<16?clamp(-(n[0]*i[0]+n[2]*i[2])/r,0,1):1;const a=n[0]+i[0]*s,l=n[1]+i[1]*s,c=n[2]+i[2]*s;const u=FAST_ROLES[e.role]?CFG.oniTouch:0;const f=CFG.touchDist+u
;return a*a+c*c<=f*f&&Math.abs(l)<=CFG.touchHeight+u}function touchNear(){const e=players();for(const t of e){for(const o of e){const e=TOUCHERS[t.role];if(!e||t===o||e.indexOf(o.role)<0)continue
;if(!closeEnough(t,o))continue;tryTouch(t,o,"near");if(!M||M.phase!=="play")return}}}function nearest(e,t){let o=null;let n=Infinity;for(const i of t){if(i===e)continue
;const t=dist3(i.pos,e.pos)+(i.invisUntil>now()?500:0);if(t<n){n=t;o=i}}return o}function updateArrows(){const e={oni:["runner","逃走者",COL.blue],bomb:["alive","渡す相手",COL.orange],
chaser:["crown","王冠",COL.gold],runner:["frozen","救出",COL.ice]};for(const t of players()){const o=e[t.role];const n=o&&nearest(t,withRole(o[0]))
;if(n)call("setDirectionArrow",t.id,"target",[n.pos[0],n.pos[1]+1,n.pos[2]],o[1],true,{color:o[2]});else if(t.arrow)call("clearDirectionArrow",t.id,"target");t.arrow=!!n}}function matchSecond(){
const e=now();if(M.phase==="play"){const t=MODES[M.mode];if(t.everySec)t.everySec();for(const e of players()){if(!M.solo&&SURVIVE_ROLES[e.role]&&++e.survive>=CFG.coin.surviveSec){e.survive=0
;e.st.earned+=CFG.coin.survive;addCoins(e,CFG.coin.survive)}if(!inArena(e.pos,-1))teleport(e,ap(...pick(stage.spawns)))}const o=M.mode==="hot_potato"&&!M.solo?M.roundEndsAt:M.endsAt
;const n=Math.ceil((o-e)/1e3);if(n<=5&&n>0)soundMatch("uiClick",.4,n<=3?1.2:1);if(n<=30&&!M.warned&&M.mode!=="hot_potato"){M.warned=true;for(const e of joined())big(e,"残り30秒!",COL.red,40)}}
for(const e of withRole("spec"))if(!inArena(e.pos,-1))teleport(e,ap(...stage.watch))}function matchTick(){const e=now();if(M.phase==="intro"&&e>=M.playAt)beginPlay();if(M.phase==="play"){
const t=MODES[M.mode];if(t.everyTick&&!M.solo)t.everyTick();else if(e>=M.endsAt){if(M.solo)endMatch([],"",COL.white);else t.timeUp()}if(M.phase!=="play")return;guard("touch",touchNear)
;if(M.phase!=="play")return;for(const e of players())guard("kit",()=>tickKit(e));if(M.phase!=="play")return;if(tickN%2===0)tickDodge();if(tickN%4===0)updateArrows()
}else if(M.phase==="result"&&e>=M.resultUntil)closeMatch()}function lockItems(e,t){for(const o of["canChange","inventoryItemsMoveable","useFullInventory","canCraft","canPickUpItems"])opt(e,o,!t)}
const LOBBY_ITEMS=[{item:"Gold Coin",name:"Kitショップ",does:"開く",page:"kit"},{item:"Diamond",name:"モード投票",does:"開く",page:"mode"},{item:"Gold Key",name:"ステージ投票",does:"開く",page:"stage"},{item:"Star Alloy",
name:"称号",does:"開く",page:"title"},{item:"Iron Sword",name:"練習部屋",does:"入る",run:e=>enterPractice(e)}];const RANK_SLOT=6;const LANG_SLOT=8;function giveJoinItem(e){
call("setItemSlot",e.id,e.practice?4:LOBBY_ITEMS.length,e.afk?"Gray Concrete":"Lime Concrete",null,{customDisplayName:"試合への参加: "+(e.afk?"OFF":"ON"),
customDescription:"右クリックで切り替え。OFF の間は、練習部屋にいても試合に呼ばれない"})}function toggleJoin(e){if(now()-e.joinAt<300)return;e.joinAt=now();e.afk=!e.afk;e.hudDirty=true;if(!e.inMatch){applyLook(e);updateBoard(e)
;if(mapReady)giveJoinItem(e)}small(e,"試合への参加: "+(e.afk?"OFF":"ON"),e.afk?COL.gray:COL.green);sound(e,"uiClick",.4,e.afk?.8:1.2);say(e,e.afk?"次の試合から参加しません。もう一度切り替えると戻ります":"次の試合から参加します",COL.gray)}
const isBuilder=e=>!e.inMatch&&!e.practice&&isAdmin(e)&&call("getClientOption",e.id,"creative")===true;function lobbyItems(e){LOBBY_ITEMS.forEach((t,o)=>call("setItemSlot",e.id,o,t.item,null,{
customDisplayName:t.name,customDescription:"右クリックで"+t.does}));giveJoinItem(e);call("setItemSlot",e.id,RANK_SLOT,"Gold Bar",null,{customDisplayName:"ランキング",customDescription:"右クリックで開く"})
;call("setItemSlot",e.id,LANG_SLOT,"Book",null,{customDisplayName:"言語 / Language",customDescription:"右クリックで言語を選ぶ"})}function enterLobby(e){quitPractice(e);Object.assign(e,freshMatchState(e.kit))
;e.hold=null;e.role="lobby";e.ready=!!mapReady;call("clearDirectionArrow",e.id,null);opt(e,"canFly",false);opt(e,"fallDamage",false);opt(e,"airJumpCount",0);opt(e,"customButtons",[])
;opt(e,"crosshairText","");opt(e,"highlightedHotbarSlots",[]);opt(e,"movementBasedFovScale",1);opt(e,"middleTextLower","");applyLook(e);syncMove(e);refreshShops(e);e.hudDirty=true;if(!mapReady)return
;lockItems(e,!isBuilder(e));opt(e,"showKillfeed",false);opt(e,"visionMinLightColour","#8c8c8c");call("clearInventory",e.id);lobbyItems(e);call("setSelectedInventorySlotI",e.id,0)
;call("setHealth",e.id,100);const t=all().indexOf(e);holdAt(e,lp(LOBBY_SPAWN[0]-2+t%5,LOBBY_SPAWN[1],LOBBY_SPAWN[2]),true);call("setCameraDirection",e.id,[0,0,-1])}function lobbySecond(){
if(build||!mapReady){lobbyEndsAt=0;return}const e=waiting().length;if(e<CFG.minPlayers||!freeStages().length){lobbyEndsAt=0;return}if(!lobbyEndsAt){lobbyEndsAt=now()+CFG.lobbySec*1e3
;for(const e of waiting())sound(e,"drumSwish1",.4,1);return}const t=Math.ceil((lobbyEndsAt-now())/1e3);if(t<=0)startRooms();else if(t<=5)for(const e of waiting())sound(e,"uiClick",.3,1)}
function keepInLobby(e){if(e.hold||!mapReady||!e.ready)return;if(e.practice){if(!inArena(e.pos,-1,ROOM))holdAt(e,at(ROOM.at,...ROOM.spawn),true);return}const t=isBuilder(e);lockItems(e,!t);if(t)return
;const o=lp(-1.5,-2,-1.5);const n=lp(LOBBY+1.5,LOBBY_H+1,LOBBY+1.5);for(let t=0;t<3;t++)if(e.pos[t]<o[t]||e.pos[t]>n[t])return holdAt(e,lp(...LOBBY_SPAWN),true)}const ROOM={at:CFG.practice,size:24,
height:Math.max(14,CFG.ceiling.practice),spawn:[12,0,20.5]};const DUMMY_SPOTS=[{name:"練習人形 A",p:[10,0,11.5]},{name:"練習人形 B",p:[14,0,11.5]},{name:"動く人形",p:[12,0,7.5],walk:3.5}]
;function enterPractice(e,t){if(e.inMatch&&!leaveSpec(e))return say(e,"試合中は入れません",COL.gray);if(!mapReady||build)return say(e,"マップの準備中です",COL.gray);if(e.practice){if(t&&t!==e.mKit){armKit(e,t)
;practiceTools(e);small(e,KITS[t].name+" に変更",KITS[t].color)}return}const o=call("getClientOption",e.id,"creative")===true;Object.assign(e,freshMatchState(t||e.kit));e.practice=true;e.creative=o
;readyBody(e);armKit(e);practiceTools(e);setRole(e,"practice");holdAt(e,at(ROOM.at,ROOM.spawn[0]-2+all().indexOf(e)%5,ROOM.spawn[1],ROOM.spawn[2]),true);call("setCameraDirection",e.id,[0,0,-1])
;big(e,"練習部屋",COL.green,48,1500)
;say(e,"能力のアイテムは右クリックで使います。常時型のKitは、空中でもう一度ジャンプすると移動技が出ます。Kitは持っていない物も選べます。"+(e.afk?"試合への参加はOFFなので、ここにいられます。":"試合が始まると自動で移動します。ずっと練習したいときは、5番のアイテムで参加をOFFにしてください。"),COL.gray)
;say(e,COMBO_HELP,COL.green)}function practiceTools(e){call("setItemSlot",e.id,2,"Gold Coin",null,{customDisplayName:"Kitを変える",customDescription:"右クリックで開く"})
;call("setItemSlot",e.id,3,"Red Concrete",null,{customDisplayName:"ロビーへ戻る",customDescription:"右クリックで戻る"});giveJoinItem(e);refreshPracticeShop(e);applyLook(e);e.hudDirty=true}function quitPractice(e){
if(!e.practice)return;e.practice=false;if(e.creative)call("setClientOption",e.id,"creative",true)}function makeDummies(){clearDummies();dummies=DUMMY_SPOTS.map(e=>{const t=at(ROOM.at,...e.p)
;const o=call("attemptCreateMeshEntity","Person",{size:1,pose:"standing",textures:{head:"trader_blue"}},e.name);if(o)call("setPosition",o,t[0],t[1],t[2]);return{id:o,dummy:true,name:e.name,home:t,
walk:e.walk||0,step:0,pos:t.slice(),vel:null,homeAt:0,slowMul:1,slowUntil:0,safeUntil:0,noTouchUntil:0,touchedAt:0,tag:""}}).filter(e=>e.id)}function clearDummies(){const e=DUMMY_SPOTS.map(e=>e.name)
;for(const t of call("getEntitiesInRect",at(ROOM.at,-1,-1,-1),at(ROOM.at,ROOM.size,ROOM.height,ROOM.size))||[]){if(!P[t]&&e.indexOf(String(call("getEntityName",t)))>=0)call("deleteMeshEntity",t)}
dummies=[]}function moveDummy(e,t){e.pos=t.slice();e.vel=null;e.homeAt=now()+3e3;call("setPosition",e.id,t[0],t[1],t[2])}function tickDummy(e){const t=now();const o=e.slowUntil>t;if(e.vel){
e.vel[1]-=CFG.gravity*.05;for(const t of[0,2,1]){const o=e.pos.slice();o[t]+=e.vel[t]*.05;if(inArena(o,.3,ROOM)&&bodyFree(o))e.pos=o;else{if(t===1&&e.vel[1]<0)e.vel[0]=e.vel[2]=0;e.vel[t]=0}}
call("setPosition",e.id,e.pos[0],e.pos[1],e.pos[2])}else if(e.walk&&!e.homeAt){e.step+=.045*(o?e.slowMul:1);e.pos=[e.home[0]+Math.sin(e.step)*e.walk,e.home[1],e.home[2]]
;call("setPosition",e.id,e.pos[0],e.pos[1],e.pos[2])}if(e.homeAt&&t>=e.homeAt){preset("whiteFirecrackerSmall",e.pos);moveDummy(e,[e.home[0]+Math.sin(e.step)*e.walk,e.home[1],e.home[2]]);e.homeAt=0}
const n=iced(e);const i=o?(n?"氷漬け ":"鈍足 ")+((e.slowUntil-t)/1e3).toFixed(1)+"秒":"近づくとタッチの練習";if(i!==e.tag){e.tag=i;if(n!==!!e.ice){e.ice=n
;call("setTargetedPlayerSettingForEveryone",e.id,"overlayColour",n?"#7fdfff":null,true)}share(e.id,"nameTagInfo",{content:[txt(e.name,COL.white)],subtitle:[txt(i,o?COL.gold:COL.gray)]})}}
function tickPractice(){const e=trainees();if(!e.length){if(dummies.length)clearDummies();return}if(!dummies.length){const e=at(ROOM.at,...ROOM.spawn)
;if(tickN%20!==0||!call("isBlockInLoadedChunk",fl(e[0]),e[1],fl(e[2])))return;makeDummies()}for(const e of dummies)guard("dummy",()=>tickDummy(e));for(const t of e){if(t.hold)continue
;guard("practice",()=>tickKit(t));for(const e of dummies){if(now()-e.touchedAt<1500||!closeEnough(t,e))continue;e.touchedAt=now();hitFx(e.pos,"redFirecrackerSmall","exp_levelup",.6,1.2)
;big(t,"タッチ!",COL.red,36);refund(t)}}}function draft(e,t){const o=e-1;const n=[];const i=e=>[o-e[3],e[1],o-e[5],o-e[0],e[4],o-e[2],e[6]];const r=(...e)=>n.push(e);const s=(...e)=>n.push(e,i(e))
;const a=(e,t,o,n,i,r,s,a)=>{e(t,r,o,n,r,i,a);e(t+1,r,o+1,n-1,r,i-1,s)};r(-1,-1,-1,e,t,e,"Light Blue Glass");r(-1,-1,-1,e,4,e,"Gray Concrete");r(0,0,0,o,t-1,o,"Air");return{ops:n,rot:i,add:r,both:s,
deck:a}}function frame(e,t,o,n){for(const i of n){for(const n of[-1,t]){e(i,5,n,i,o,n,"White Concrete");e(n,5,i,n,o,i,"White Concrete")}e(i,o,-1,i,o,t,"White Concrete")}}function towerPlan(){
const e=STAGES.tower.base;const{ops:t,rot:o,add:n,both:i,deck:r}=draft(e,STAGES.tower.height);n(0,-1,0,e-1,-1,e-1,"Cyan Neon");n(1,-1,1,e-2,-1,e-2,"Light Gray Concrete");for(let t=4;t<e-4;t+=8){
n(t,-1,1,t,-1,e-2,"White Concrete");n(1,-1,t,e-2,-1,t,"White Concrete")}n(11,-1,11,28,-1,28,"White Concrete");n(12,-1,12,27,-1,27,"Gray Concrete");frame(n,e,STAGES.tower.height,[-1,7,15,24,32,e])
;r(n,13,13,26,26,4,"Cyan Concrete","Cyan Neon");r(n,15,15,24,24,9,"Yellow Concrete","Yellow Neon");r(n,17,17,22,22,14,"Red Concrete","Red Neon");i(24,4,19,25,4,20,"Air");i(19,9,22,20,9,23,"Air")
;n(18,0,18,21,13,21,"White Concrete");for(const e of[2,7,12])n(18,e,18,21,e,21,"Light Blue Neon");for(let e=0;e<5;e++){i(11,Math.max(0,e-1),14+e*2,12,e,15+e*2,"Light Gray Concrete")
;i(15+e*2,Math.max(5,4+e),13,16+e*2,5+e,14,"Light Gray Concrete")}for(const[e,t,o]of[[15,16,10],[17,18,11],[19,19,12],[20,20,13],[21,22,14]]){i(15,Math.max(10,o-1),e,16,o,t,"Light Gray Concrete")}
i(8,0,8,10,17,10,"White Concrete");r(i,7,7,11,11,8,"White Concrete","Purple Neon");i(8,13,8,10,13,10,"Purple Neon");i(8,17,8,10,17,10,"Purple Neon");i(9,17,9,9,17,9,"White Concrete")
;i(14,15,14,16,15,16,"White Neon");i(11,16,11,12,16,12,"White Neon");const s=[["Red",e=>e],["Orange",o]];for(const[e,o]of s){const n=(...e)=>t.push(o(e));r(n,0,0,5,5,5,e+" Concrete",e+" Neon")
;n(5,0,5,5,4,5,e+" Concrete");for(let t=0;t<5;t++)n(6,Math.max(0,t-1),12-t*2,7,t,13-t*2,e+" Concrete");for(let t=0;t<4;t++)n(0,5+t,6+t*2,1,6+t,7+t*2,e+" Concrete")}
i(6,5,0,33,5,2,"Light Gray Concrete");i(6,5,2,33,5,2,"Magenta Neon");i(0,10,14,2,10,25,"Light Gray Concrete");i(2,10,14,2,10,25,"Magenta Neon");i(3,9,19,14,9,20,"Glass");for(const e of[17,22]){
n(e,0,5,e,7,9,"Gray Concrete");n(e,7,5,e,7,9,"Lime Neon")}i(12,0,6,12,0,6,"Strong Jump Pad");return t}function boxPlan(){const e=STAGES.box.base
;const{ops:t,add:o,both:n,deck:i}=draft(e,STAGES.box.height);o(0,-1,0,e-1,-1,e-1,"Orange Neon");o(1,-1,1,e-2,-1,e-2,"Light Gray Concrete");o(11,-1,1,12,-1,e-2,"White Concrete")
;o(1,-1,11,e-2,-1,12,"White Concrete");frame(o,e,STAGES.box.height,[-1,7,16,e]);i(o,8,8,15,15,4,"Orange Concrete","Orange Neon");o(11,4,11,12,4,12,"Air");i(o,10,10,13,13,9,"Red Concrete","Red Neon")
;for(let e=0;e<4;e++)n(6,Math.max(0,e-1),8+e,7,e,8+e,"Light Gray Concrete");n(9,5,7,10,5,7,"Light Gray Concrete");n(9,5,6,10,6,6,"Light Gray Concrete");n(9,6,4,10,7,5,"Light Gray Concrete")
;n(9,8,3,10,8,3,"Light Gray Concrete");n(0,8,0,23,8,2,"Cyan Concrete");n(0,8,2,23,8,2,"Cyan Neon");n(12,8,4,12,8,8,"White Neon");n(0,6,9,2,6,14,"Magenta Neon");n(0,6,10,1,6,13,"Light Gray Concrete")
;n(3,5,13,7,5,14,"Glass");n(4,0,4,5,9,5,"White Concrete");n(4,4,4,5,4,5,"Purple Neon");n(4,9,4,5,9,5,"Purple Neon");n(11,0,3,11,0,3,"Strong Jump Pad");return t}function shaftPlan(){
const e=STAGES.shaft.base;const{ops:t,add:o,both:n,deck:i}=draft(e,STAGES.shaft.height);o(0,-1,0,e-1,-1,e-1,"Purple Neon");o(1,-1,1,e-2,-1,e-2,"Light Gray Concrete")
;o(6,-1,6,13,-1,13,"White Concrete");frame(o,e,STAGES.shaft.height,[-1,6,13,e]);o(8,0,8,11,21,11,"White Concrete");for(const e of[3,9,14,19])o(8,e,8,11,e,11,"Purple Neon")
;for(const[e,t]of[[6,"Cyan"],[11,"Yellow"]]){i(o,6,6,13,13,e,t+" Concrete",t+" Neon");o(8,e,8,11,e,11,"White Concrete");for(const t of[6,12])for(const n of[6,12])o(t,e,n,t+1,e,n+1,"Air")}
i(o,6,6,13,13,22,"Red Concrete","Red Neon");n(0,0,6,1,0,6,"Light Gray Concrete");n(0,0,5,1,1,5,"Light Gray Concrete");n(0,0,4,1,2,4,"Light Gray Concrete");for(const[e,t]of[[3,"Cyan"],[13,"Orange"]]){
n(0,e,0,3,e,3,t+" Neon");n(0,e,0,2,e,2,t+" Concrete");n(16,e+5,0,19,e+5,3,"Yellow Neon");n(17,e+5,0,19,e+5,2,"Yellow Concrete");for(let t=0;t<4;t++)n(4+t*3,e+1+t,0,6+t*3,e+1+t,1,"Light Gray Concrete")
}for(let e=0;e<4;e++)n(18,9+e,4+e*3,19,9+e,6+e*3,"Light Gray Concrete");n(18,19,4,19,19,5,"Light Gray Concrete");n(18,20,6,19,20,7,"Light Gray Concrete");n(18,21,8,19,21,10,"Light Gray Concrete")
;n(14,21,9,17,21,10,"Glass");n(10,6,2,11,6,5,"Glass");n(14,11,10,17,11,11,"Glass");n(5,0,5,5,0,5,"Strong Jump Pad");return t}function practicePlan(){
const{ops:e,add:t,deck:o}=draft(ROOM.size,ROOM.height);const n=ROOM.size;t(0,-1,0,n-1,-1,n-1,"Lime Neon");t(1,-1,1,n-2,-1,n-2,"Light Gray Concrete");frame(t,n,ROOM.height,[-1,7,16,n])
;t(9,-1,19,14,-1,21,"Lime Concrete");t(7,-1,5,16,-1,14,"Lime Neon");t(8,-1,6,15,-1,13,"Gray Concrete");t(1,0,8,1,8,13,"Purple Concrete");t(6,0,8,6,8,13,"Purple Concrete");t(1,8,8,1,8,13,"Purple Neon")
;t(6,8,8,6,8,13,"Purple Neon");o(t,1,14,6,17,8,"Purple Concrete","Purple Neon");o(t,19,3,22,6,4,"Red Concrete","Red Neon");o(t,19,9,22,12,7,"Red Concrete","Red Neon")
;o(t,19,15,22,18,10,"Red Concrete","Red Neon");t(1,0,3,2,0,4,"Yellow Concrete");t(1,0,1,2,1,2,"Yellow Concrete");t(5,2,1,6,2,2,"Yellow Neon");t(9,3,1,10,3,2,"Yellow Neon")
;t(13,4,1,14,4,2,"Yellow Neon");t(17,4,1,18,4,2,"Yellow Neon");t(17,0,20,17,0,20,"Strong Jump Pad");return e}const SPAWN_BLOCK="Blue Neon";function lobbyPlan(){const e=[];const t=(...t)=>e.push(t)
;const o=LOBBY;t(-1,-1,-1,o,LOBBY_H,o,"Glass");t(-1,-1,-1,o,0,o,"White Concrete");t(0,0,0,o-1,LOBBY_H-1,o-1,"Air");for(const e of[-1,o])for(const n of[-1,o])t(e,0,n,e,LOBBY_H,n,"White Concrete")
;for(const e of[7,14]){t(e,LOBBY_H,-1,e,LOBBY_H,o,"White Concrete");t(-1,LOBBY_H,e,o,LOBBY_H,e,"White Concrete")}for(const e of[0,o-1])for(const n of[0,o-1]){t(e,0,n,e,LOBBY_H-1,n,"White Concrete")
;t(e,3,n,e,3,n,"Cyan Neon")}t(0,-1,0,o-1,-1,o-1,"Cyan Neon");t(1,-1,1,o-2,-1,o-2,"White Concrete");t(3,-1,10,18,-1,11,"Gray Concrete");t(6,-1,5,15,-1,14,"Gray Concrete")
;t(7,-1,6,14,-1,13,"Cyan Concrete");t(8,-1,15,13,-1,17,SPAWN_BLOCK);t(9,0,9,12,0,12,"Yellow Neon");t(10,0,10,11,0,11,"Yellow Concrete");for(const[e,n]of[[1,"Light Blue"],[17,"Lime"]]){
t(e,0,9,e+3,0,12,n+" Neon");t(e+1,0,10,e+2,0,11,n+" Concrete");const i=e<10?0:o-1;t(i,0,8,i,4,13,n+" Concrete");t(i,1,9,i,3,12,n+" Neon")}t(4,0,0,5,0,1,"Lime Concrete")
;t(7,0,0,8,1,1,"Yellow Concrete");t(10,0,0,11,2,1,"Orange Concrete");t(13,3,0,20,3,1,"Red Neon");t(14,3,0,19,3,0,"Red Concrete");return e}const NPCS=[{key:"kit",name:"Kitショップ",p:[11,1,11],
prompt:"Kitと称号を見る",head:"trader_black",color:COL.gold,page:"kit"},{key:"vote",name:"投票所",p:[3,1,11],prompt:"モードとステージに投票",head:"trader",color:COL.blue,page:"mode"},{key:"practice",name:"練習部屋",
p:[19,1,11],prompt:"練習部屋に入る",head:"trader_blue",color:COL.green,run:e=>enterPractice(e)}];function grow(e,t,o){const n=o/t;const i=e=>e*2<=t?Math.round(e*n):o-Math.round((t-e)*n)
;const r=e=>e<0?-1:e>=t?o:i(e);const s=e=>e<0?-1:e>=t?o:i(e+1)-1;return e.map(e=>[r(e[0]),e[1],r(e[2]),s(e[3]),e[4],s(e[5]),e[6]])}function region(e,t,o,n){const i=t+2;return{base:e,s:i,h:o+2,plan:n,
cells:new Array(i*i*(o+2)).fill(0),names:["Air"],op:0,y:null}}function oldRegions(){const e=String(call("getLobbyDbValue","pta_map")||"").split(",").map(Number);const t=CFG.arena
;if(e.length<16||e.some(e=>!isFinite(e))||e[1]!==t.x||e[2]!==t.y||e[3]!==t.z)return[];const o=[22,14,26,14,8].map((t,o)=>Math.max(t,e[16+o]||0));const n=e[21]||1
;return[[0,40*n,o[0]],[7,24*n,o[1]],[10,20*n,o[2]],[13,24,o[3]],[4,22,o[4]]].map(([o,n,i])=>({base:o?[t.x+e[o],t.y+e[o+1],t.z+e[o+2]]:[t.x,t.y,t.z],s:Math.round(n)+2,h:i+2,plan:[],op:0,old:true}))}
const covers=(e,t,o,n)=>t>=e.base[0]-1&&t<e.base[0]-1+e.s&&n>=e.base[2]-1&&n<e.base[2]-1+e.s&&o>=e.base[1]-1&&o<e.base[1]-1+e.h;function startBuild(e){
if(build)return say(e,"すでに建築中です ("+buildPercent()+"%)",COL.gray);if(rooms.length)return say(e,"試合中は建築できません。!stop で終了してください",COL.red);build={by:e.id,phase:"plan",at:0,placed:0,skipped:0,done:0,total:0,
jobs:[],waitSince:0,
regions:[region(lp(0,0,0),LOBBY,LOBBY_H,lobbyPlan()),...STAGE_KEYS.map(e=>region(at(STAGES[e].at,0,0,0),STAGES[e].size,STAGES[e].height,grow(STAGES[e].plan(),STAGES[e].base,STAGES[e].size))),region(at(ROOM.at,0,0,0),ROOM.size,ROOM.height,practicePlan())]
};build.fresh=build.regions.slice();for(const e of oldRegions()){const[t,o,n]=e.base;if(!build.fresh.some(i=>covers(i,t-1,o-1,n-1)&&covers(i,t+e.s-2,o+e.h-2,n+e.s-2)))build.regions.push(e)}
lobbyEndsAt=0;for(const e of trainees())enterLobby(e);holdAt(e,lp(...LOBBY_SPAWN));sayAll("マップを建築しています。少し待ってください。",COL.gold)}const buildPercent=()=>build&&build.total?fl(build.done/build.total*100):0
;function planStep(){let e=9e3;for(;build.at<build.regions.length;build.at++){const t=build.regions[build.at];for(;t.op<t.plan.length;t.op++){if(e<=0)return;const[o,n,i,r,s,a,l]=t.plan[t.op]
;let c=t.names.indexOf(l);if(c<0)c=t.names.push(l)-1;for(let l=t.y===null?n+1:t.y;l<=s+1;l++){if(e<=0){t.y=l;return}for(let e=i+1;e<=a+1;e++){const n=(l*t.s+e)*t.s
;for(let e=o+1;e<=r+1;e++)t.cells[n+e]=c}e-=(r-o+1)*(a-i+1)}t.y=null}}for(const e of build.regions){const t=[e.base[0]-1,e.base[1]-1,e.base[2]-1];const o=[t[0]+e.s-1,t[1]+e.h-1,t[2]+e.s-1]
;const n=t.map(e=>fl(e/32));for(let i=n[1];i*32<=o[1];i++)for(let r=n[0];r*32<=o[0];r++)for(let s=n[2];s*32<=o[2];s++){const n=[r,i,s].map((e,o)=>Math.max(t[o],e*32))
;const a=[r,i,s].map((e,t)=>Math.min(o[t],e*32+31));const l=(a[0]-n[0]+1)*(a[1]-n[1]+1)*(a[2]-n[2]+1);build.jobs.push({r:e,lo:t,a:n,b:a,n:l,i:0});build.total+=l}}build.phase="place"}
function placeStep(){let e=CFG.buildPerTick;let t=CFG.scanPerTick;let o=0;while(build.jobs.length&&e>0&&t>0&&o<build.jobs.length){const n=build.jobs[0];const i=n.b[0]-n.a[0]+1,r=n.b[2]-n.a[2]+1
;if(!call("isBlockInLoadedChunk",n.a[0],n.a[1],n.a[2])||!call("isBlockInLoadedChunk",n.b[0],n.b[1],n.b[2])){build.jobs.push(build.jobs.shift());o++;continue}build.waitSince=0
;for(;n.i<n.n&&e>0&&t>0;n.i++,t--,build.done++){if((t&63)===0&&api.isNearInterrupt())return;const o=n.a[0]+n.i%i,s=n.a[2]+fl(n.i/i)%r,a=n.a[1]+fl(n.i/(i*r))
;if(n.r.old&&build.fresh.some(e=>covers(e,o,a,s)))continue;const l=n.r.old?"Air":n.r.names[n.r.cells[((a-n.lo[1])*n.r.s+s-n.lo[2])*n.r.s+o-n.lo[0]]];const c=call("getBlock",o,a,s);if(c===l)continue
;if(c==="Unloaded")break;call("setBlock",o,a,s,l);build.placed++;e--}if(n.i>=n.n)build.jobs.shift();else if(e>0&&t>0){build.jobs.push(build.jobs.shift());o++}}
if(!build.jobs.length)return finishBuild();if(o>=build.jobs.length)waitForChunk()}function waitForChunk(){const e=now();if(!build.waitSince){build.waitSince=e;build.moved=false;return}
const t=P[build.by];const o=build.jobs[0];if(e-build.waitSince>1500&&t&&!build.moved){build.moved=true;holdAt(t,[(o.a[0]+o.b[0])/2,o.b[1]+3,(o.a[2]+o.b[2])/2])}if(e-build.waitSince>CFG.chunkWaitMs){
build.jobs.shift();build.skipped+=o.n-o.i;build.done+=o.n-o.i;build.waitSince=0}}function finishBuild(){const e=build;build=null;const t=P[e.by];mapPartial=e.skipped>0;if(e.skipped){if(t){release(t)
;say(t,"一部のチャンクが読み込まれず、"+e.skipped+" マスを飛ばしました。もう一度 !buildmap を実行してください。",COL.red)}}else{mapReady=true;call("setLobbyDbValue","pta_map",mapKey());sayAll("マップ完成! ("+e.placed+" ブロックを設置)",COL.green)}
removeNpc();if(mapReady)for(const e of all())enterLobby(e)}
const mapKey=()=>[MAP_VERSION].concat(...[CFG.arena,CFG.lobby,CFG.box,CFG.shaft,CFG.practice,CFG.ceiling].map(e=>Object.keys(e).map(t=>e[t])),CFG.wide).join(",");function checkMap(){
if(mapReady||build)return;const e=mapReady;mapReady=guard("map",()=>api.getLobbyDbValue("pta_map")===mapKey(),false);if(!mapReady&&!mapPartial){const e=lp(LOBBY_SPAWN[0],-1,LOBBY_SPAWN[2])
;if(call("isBlockInLoadedChunk",fl(e[0]),e[1],fl(e[2]))&&call("getBlock",fl(e[0]),e[1],fl(e[2]))===SPAWN_BLOCK)mapReady=true}if(mapReady&&e!==null)for(const e of all())if(!e.inMatch)enterLobby(e)}
function mapLost(){mapReady=false;call("setLobbyDbValue","pta_map","");for(const e of all()){e.ready=false;quitPractice(e);if(!e.hold)continue;release(e);teleport(e,e.joinPos)
;if(isAdmin(e))say(e,"マップが見つかりません。!buildmap を実行してください。",COL.gold)}}const OLD_NPC=/^(投票: |ショップ \/ 投票)/;function removeNpc(){const e=NPCS.map(e=>e.name)
;for(const t of call("getEntitiesInRect",lp(-1,-1,-1),lp(LOBBY+1,LOBBY_H,LOBBY+1))||[]){if(P[t])continue;const o=String(call("getEntityName",t))
;if(e.indexOf(o)>=0||OLD_NPC.test(o))call("deleteMeshEntity",t)}npcIds={}}function ensureNpc(){if(!mapReady||build)return;const e=lp(...NPCS[0].p)
;if(!call("isBlockInLoadedChunk",fl(e[0]),e[1],fl(e[2])))return;if(!Object.keys(npcIds).length)removeNpc();for(const e of NPCS){if(npcIds[e.key])continue
;const t=call("attemptCreateMeshEntity","Person",{size:1,pose:"standing",textures:{head:e.head}},e.name);if(!t)continue;npcIds[e.key]=t;const o=lp(...e.p);call("setPosition",t,o[0],o[1],o[2])
;const n={canAttack:false,interactable:true,interactionPrompt:e.prompt,nameTagInfo:{content:[txt(e.name,e.color)],subtitle:[txt("右クリック",COL.gray)]}};for(const e in n)share(t,e,n[e])}}
function labels(e){const t=e.id;call("setClientOption",t,"lobbyLeaderboardInfo",{name:{displayName:"名前",sortPriority:0},title:{displayName:"称号",sortPriority:1},role:{displayName:"役割",sortPriority:2},
kit:{displayName:"Kit",sortPriority:3},coins:{displayName:"コイン",sortPriority:4},wins:{displayName:"勝利",sortPriority:5},tags:{displayName:"タッチ",sortPriority:6}})
;call("configureShopCategoryForPlayer",t,"kit",{customTitle:"Kit",autoSelectCategory:true,sortPriority:4});call("configureShopCategoryForPlayer",t,"mode",{customTitle:"モード投票",sortPriority:3})
;call("configureShopCategoryForPlayer",t,"stage",{customTitle:"ステージ投票",sortPriority:2});call("configureShopCategoryForPlayer",t,"title",{customTitle:"称号",sortPriority:1})
;call("configureShopCategoryForPlayer",t,"practice",{customTitle:"練習部屋",sortPriority:0});for(const e in RANKS)call("configureShopCategoryForPlayer",t,RANKS[e].page,{customTitle:RANKS[e].title,
sortPriority:e==="wins"?-1:-2});call("configureShopCategoryForPlayer",t,"language",{customTitle:"言語 / Language",sortPriority:-3})}function addPlayer(e){if(P[e])return;const t=newPlayer(e)
;t.joinPos=t.pos.slice();P[e]=t;loadPlayer(t);if(mapReady===null)checkMap();labels(t);call("setTargetedPlayerSettingForEveryone",e,"canAttack",true,true)
;call("setEveryoneSettingForPlayer",e,"canAttack",true,true);for(const t of["Speed","Slowness","Invisible"])call("removeEffect",e,t)
;for(const t of["HeadMesh","TorsoNode"])call("updateEntityNodeMeshAttachment",e,t,null);call("setCurrency",e,"coins",{amount:t.coins,icon:"coins",iconColour:"gold",persistent:false});enterLobby(t)
;if(mapReady)say(t,"PARKOUR TAG ARENA へようこそ。アイテムかNPCを右クリックすると、Kit・投票・称号・練習部屋を使えます。",COL.gold);else if(isAdmin(t))say(t,"マップが未建築です。!buildmap を実行してください。",COL.gold);if(t.lang!=="ja"){showShared(t)
;laterFor(t,2e3,()=>showShared(t))}if(!t.langSet)laterFor(t,2e3,()=>{if(!t.langSet&&!t.shopAt&&!t.inMatch&&!t.practice)call("openShop",t.id,false,"language")})}function removePlayer(e){const t=P[e]
;if(!t)return;if(t.room&&!t.room.solo&&t.room.phase!=="result")t.st.streak=0;savePlayer(t);delete P[e];delete shared[e];if(votes.mode[e]||votes.stage[e]){delete votes.mode[e];delete votes.stage[e]
;votesChanged()}inRoom(t.room,()=>leaveMatch(t))}function everySecond(){const e=call("getPlayerIds")||[];for(const t of e)guard("add",()=>addPlayer(t))
;for(const t in P)if(e.indexOf(t)<0)guard("remove",()=>removePlayer(t));checkMap();guard("rank",updateRanking);guard("npc",ensureNpc)
;for(const e of rooms.slice())guard("matchSecond",()=>inRoom(e,matchSecond));guard("lobbySecond",lobbySecond);for(const e of all()){if(!e.inMatch)guard("keep",()=>keepInLobby(e))
;guard("hud",()=>updateHud(e));guard("save",()=>savePlayer(e))}}tick=()=>{guard("tick",()=>{clock=api.now();tickN++;for(const e of all()){const t=call("getPosition",e.id);e.prev=e.pos;if(t)e.pos=t
;if(e.hold)keepHold(e);else if(e.role==="frozen"&&e.anchor)keepFrozen(e);syncMove(e)}runTasks();if(build)guard("build",build.phase==="plan"?planStep:placeStep);if(temps.length)guard("temps",tickTemps)
;if(traps.length)guard("traps",tickTraps);if(portals.length)guard("portals",tickPortals);if(fires.length)guard("fires",tickFires);for(const e of rooms.slice())guard("match",()=>inRoom(e,matchTick))
;guard("practice",tickPractice);if(now()>=nextSecAt){nextSecAt=now()+1e3;everySecond()}else{for(const e of all())if(e.hudDirty||e.flashUntil&&e.flashUntil<now()){if(e.flashUntil<now())e.flashUntil=0
;guard("hud",()=>updateHud(e))}}})};onPlayerJoin=e=>{guard("join",()=>addPlayer(e))};onPlayerLeave=e=>{guard("leave",()=>removePlayer(e))};onPlayerDamagingOtherPlayer=(e,t)=>{
guardFor("hit",e,()=>tryTouch(P[e],P[t],"hit"));return"preventDamage"};onPlayerReceivingKnockback=()=>0;onAttemptKillPlayer=e=>{guardFor("kill",e,()=>{const t=P[e];if(!t)return;call("setHealth",e,100)
;if(playing(t)){slow(t,.5,1500);big(t,"着地失敗!",COL.red,32);sound(t,"fallsmall",.8,.8)}});return"preventDeath"};onRespawnRequest=()=>mapReady?lp(...LOBBY_SPAWN):undefined;function rightClick(e,t){
const o=P[e];if(!o)return;const n=call("getSelectedInventorySlotI",e);if(o.practice&&n===2)return openShop(o,"practice");if(o.practice&&n===3){o.shopAt=now();return enterLobby(o)}if(o.role==="spec"){
if(n===3&&leaveSpec(o))o.shopAt=now();if(n===4)enterPractice(o);return}if(o.practice&&n===4)return toggleJoin(o);if(o.inMatch||o.practice)return useItem(o,n===0&&byItem(KITS[o.mKit])?"main":"sub")
;if(!mapReady)return;const i=t&&NPCS.filter(e=>npcIds[e.key]===t)[0]||LOBBY_ITEMS[n];if(!i&&n===RANK_SLOT)return openShop(o,"rankWins");if(!i&&n===LANG_SLOT)return openShop(o,"language")
;if(!i)return n===LOBBY_ITEMS.length?toggleJoin(o):undefined;if(i.run)i.run(o);else openShop(o,i.page)}onPlayerAltAction=(e,t,o,n,i,r)=>{guardFor("alt",e,()=>rightClick(e,r))}
;onPlayerClick=(e,t,o,n,i,r,s)=>{if(t)guardFor("click",e,()=>rightClick(e,s))};onPlayerPressedButton=(e,t)=>{guardFor("button",e,()=>{if(!playing(P[e]))return;if(t==="main")moveButton(P[e])
;if(t==="sub")useItem(P[e],"sub")})};onPlayerJump=e=>{guardFor("jump",e,()=>{if(P[e])onJump(P[e])})};onBlockStandStart=(e,t,o,n,i)=>{if(i!=="Block of Emerald")return;guardFor("stand",e,()=>{
const i=P[e];if(playing(i)&&temps.some(e=>e.kind==="pad"&&e.cells.some(e=>e[0]===t&&e[1]===o&&e[2]===n)))bounce(i)})};onPlayerBoughtShopItem=(e,t,o)=>{guardFor("shop",e,()=>{const n=P[e];if(!n)return
;if(t==="kit")chooseKit(n,o);if(BALLOTS[t])vote(n,t,o);if(t==="title")chooseTitle(n,o);if(t==="language")setLang(n,o);if(t==="practice"&&KITS[o])enterPractice(n,o)})};onPlayerAttemptChangeBlock=e=>{
const t=guard("change",()=>!!P[e]&&isBuilder(P[e]),false);if(!t)return"preventChange"};onPlayerDropItem=e=>{if(mapReady)return"preventDrop"};onEntityDeleted=e=>{delete shared[e]
;for(const t in npcIds)if(npcIds[t]===e)delete npcIds[t];dummies=dummies.filter(t=>t.id!==e)};doPeriodicSave=()=>{for(const e of all())savePlayer(e)};onClose=()=>{for(const e of all())savePlayer(e)}
;const findMode=e=>MODE_KEYS.filter((t,o)=>t===String(e).toLowerCase()||MODES[t].name===e||String(o+1)===e)[0]
;const findStage=e=>STAGE_KEYS.filter((t,o)=>t===String(e).toLowerCase()||STAGES[t].name===e||String(o+1)===e)[0];const findKit=e=>KIT_KEYS.filter(t=>t===String(e).toLowerCase()||KITS[t].name===e)[0]
;const COMMANDS={help(e){
say(e,"!shop  Kitショップ   !vote <モード>  !stage <ステージ>  投票   !kit <Kit>  装備   !title  称号   !practice [Kit]  練習部屋の出入り   !lobby  ロビーへ戻る   !stats  記録   !rank  ランキング   !afk  試合への参加の切り替え   !lang  言語",COL.gray)
;say(e,"モード: "+MODE_KEYS.map((e,t)=>t+1+"="+MODES[e].name).join("  "),COL.gray);say(e,"ステージ: "+STAGE_KEYS.map((e,t)=>t+1+"="+STAGES[e].name).join("  "),COL.gray)
;if(isAdmin(e))say(e,"管理者: !buildmap  !start [モード] [ステージ]  !stop  !coins [名前] <数>  !debug",COL.gold)},shop(e){openShop(e,"kit")},vote(e,t){const o=findMode(t[0])
;if(o)vote(e,"mode",o);else openShop(e,"mode")},stage(e,t){const o=findStage(t[0]);if(o)vote(e,"stage",o);else openShop(e,"stage")},title(e,t){const o=TITLES.filter(e=>e.key===t[0]||e.name===t[0])[0]
;if(o)chooseTitle(e,o.key);else openShop(e,"title")},kit(e,t){const o=findKit(t[0]);if(!o)say(e,"Kit: "+KIT_KEYS.map(e=>e+"="+KITS[e].name).join("  "),COL.gray);else chooseKit(e,o)},practice(e,t){
if(e.practice&&!t[0])return enterLobby(e);const o=findKit(t[0]);if(t[0]&&!o)return COMMANDS.kit(e,[]);enterPractice(e,o)},stats(e){
say(e,"コイン "+e.coins+"   勝利 "+e.wins+"   タッチ "+e.tags+"   最高 "+e.st.bestStreak+"連勝   Kit "+e.kits.length+"/"+KIT_KEYS.length+"   最高コンボ "+e.st.bestCombo+"   称号 "+e.titles.length+"/"+TITLES.length,COL.gold)
},lobby(e){if(e.practice)return enterLobby(e);if(e.inMatch&&!leaveSpec(e))say(e,"試合中はロビーへ戻れません",COL.gray)},rank(e,t){openShop(e,t[0]==="tags"||t[0]==="タッチ"?"rankTags":"rankWins")},afk:toggleJoin,
lang(e,t){const o=String(t[0]||"").toLowerCase();const n=Object.keys(LANGS).filter(e=>e===o||LANGS[e].name.toLowerCase()===o)[0];if(n)setLang(e,n);else openShop(e,"language")}};const ADMIN_COMMANDS={
buildmap(e){startBuild(e)},start(e,t){if(!mapReady||build)return say(e,"先に !buildmap でマップを作ってください",COL.red);const o=waiting();if(!o.length)return say(e,"参加できるプレイヤーがいません",COL.red)
;if(!freeStages().length)return say(e,"空いているステージがありません",COL.red);const n=t[0]?findMode(t[0]):decideMode();if(!n)return say(e,"モード: "+MODE_KEYS.map((e,t)=>t+1+"="+e).join("  "),COL.red)
;const i=t[1]?findStage(t[1]):decideStage();if(!i)return say(e,"ステージ: "+STAGE_KEYS.map((e,t)=>t+1+"="+e).join("  "),COL.red)
;if(isBusy("stage",i))return say(e,STAGES[i].name+" は試合中です。ほかのステージを選んでください",COL.red);startMatch(n,i,o);clearVotes()},stop(e){if(!rooms.length)return say(e,"試合中ではありません",COL.red)
;for(const e of M?[M]:rooms.slice())inRoom(e,()=>{sayHere("管理者が試合を中止しました",COL.gray);closeMatch()})},coins(e,t){const o=fl(Number(t[t.length-1]));const n=t.slice(0,-1).join(" ")
;const i=n?all().filter(e=>e.name.toLowerCase()===n.toLowerCase())[0]:e;if(!t.length||!isFinite(o))return say(e,"使い方: !coins [名前] <数>",COL.red);if(!i)return say(e,n+" はいません",COL.red);addCoins(i,o)
;savePlayer(i);say(e,i.name+" のコイン: "+i.coins,COL.gold)},debug(e){
say(e,"map="+mapReady+" rooms="+(rooms.map(e=>e.mode+"/"+e.phase+"/"+e.ids.length).join(",")||"-")+" players="+all().length+" tasks="+tasks.length+" temps="+temps.length+" errors="+errCount,COL.gray)
;for(const t of errs.slice(-5))say(e,t,COL.red)}};onPlayerChat=(e,t)=>{const o=P[e];const n=String(t).trim();if(!o||n[0]!=="!"&&n[0]!=="！")return;guardFor("command",e,()=>{
const e=n.slice(1).trim().split(/\s+/);const t=e.shift().toLowerCase();if(Object.prototype.hasOwnProperty.call(COMMANDS,t))return COMMANDS[t](o,e)
;if(Object.prototype.hasOwnProperty.call(ADMIN_COMMANDS,t)){return isAdmin(o)?ADMIN_COMMANDS[t](o,e):say(o,"管理者だけが使えるコマンドです",COL.red)}say(o,"!help でコマンド一覧を表示します",COL.gray)});return false};
// ここが最後の行。これが見えなければ、途中で切れている
