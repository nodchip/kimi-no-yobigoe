// 2D作画の比較用。時刻を指定しても同じ絵と雨になるよう、再生履歴を持たない。
window.createMioScene = async function (canvas, battle) {
  const ctx = canvas.getContext("2d")
  async function load(name) {
    const img = new Image()
    img.src = "art/" + name + ".webp"
    await img.decode()
    return img
  }
  // 戦闘時は描画済みの背景を取り込み、全身と同じ照明を原画にも適用する。
  const [background, call, reach, smile] = await Promise.all([
    battle ? canvas : load("station-rain"),
    ...["mio-call", "mio-reach", "mio-smile"].map(battle?.loadActor ?? load)
  ])
  // 時刻はカット冒頭からの秒数。少ない枚数の比較にも同じ原画を使う。
  const cuts = [
    {
      label:"呼びかけ", duration:0.56, pose:0.34,
      starts:[0, 0.06, 0.12, 0.16, 0.20, 0.26, 0.38],
      still:[5], limited:[0,4,6], limitedStarts:[0,0.20,0.38]
    },
    {
      label:"安堵の笑顔", duration:1.65, pose:1.45,
      starts:[0, 0.32, 0.38, 0.52, 0.60, 0.88],
      still:[5], limited:[0,2,5], limitedStarts:[0,0.38,0.60]
    }
  ]
  function timings(cut, mode) {
    if (mode === "still") return [0]
    return mode === "limited" ? cut.limitedStarts : cut.starts
  }

  // 窓や照明は、澪の髪の細い輪郭よりも柔らかく見せる。
  const plate = document.createElement("canvas")
  plate.width = 1280
  plate.height = 720
  const bg = plate.getContext("2d")
  bg.filter = "blur(3px)"
  bg.drawImage(background, -14, -8, 1308, 736)

  // 追加した中割りの線が一瞬だけ鋭くならないよう、他のセルと同じ解像度で描く。
  const inbetween = document.createElement("canvas")
  inbetween.width = inbetween.height = 512
  inbetween.getContext("2d").drawImage(reach,0,0,512,512)

  function rain(t) {
    ctx.save()
    ctx.strokeStyle = "#d4eaff"
    ctx.lineCap = "round"
    for (let i=1; i<=270; i++) {
      // 遠くの雨は遅く、短く。屋根や手前の路面には降らせない。
      const depth = (i*79 % 97) / 97
      const x = (i*503.3) % 1320
      const speed = 340 + 600*depth
      const y = (i*129.73 + t*speed) % 760
      const top = 53+x*.079, bottom = 683-x*.104
      if (y < top || y > bottom) continue
      const length = speed/38
      ctx.globalAlpha = (.07+.22*depth) * Math.min(1, (bottom-y)/50, (y-top)/50)
      ctx.lineWidth = .6+depth
      ctx.beginPath()
      ctx.moveTo(x-.16*y,y)
      ctx.lineTo(x-.16*(y+length),y+length)
      ctx.stroke()
    }
    ctx.restore()
  }

  function draw(t, mode="motion") {
    const calling = t < cuts[0].duration
    const cut = cuts[calling ? 0 : 1]
    const local = Math.max(0, calling ? t : t - cuts[0].duration)
    const starts = timings(cut,mode)
    const index = starts.findLastIndex(begin => begin <= local+1e-7)
    const n = mode === "motion" ? index : cut[mode][index]
    ctx.save()
    // 横長の戦闘画面でも人物の縦横比は保ち、背景だけを広げる。
    const scale = canvas.height/720
    const wide = canvas.width/(1280*scale)
    ctx.setTransform(scale,0,0,scale,canvas.width/2,0)
    // 戦闘の前後でカットを分け、笑顔では背景も人物と一緒に寄る。
    ctx.save()
    ctx.scale(wide,wide)
    ctx.translate(-640,-360*(1-1/wide))
    if (!calling) {
      ctx.translate(-65,-104)
      ctx.scale(1.19,1.19)
    }
    ctx.drawImage(plate,0,0)
    if (!battle || battle.rain) rain(t)
    ctx.restore()
    ctx.translate(-640,0)
    // 手首を返す中割りを呼びかけの4枚目と5枚目の間に挿入。
    if (calling && n===4) {
      ctx.drawImage(inbetween, 344, 4, 798, 798)
    } else if (calling) {
      const cell = n > 4 ? n-1 : n
      ctx.drawImage(call, (cell%2)*512, Math.floor(cell/2)*512, 512, 512, 345, 10, 800, 800)
    } else {
      // シートには行ごとに異なる余白がある。肩と髪留めを揃える。
      const top = [70,643,1215][Math.floor(n/2)]
      ctx.drawImage(smile, (n%2)*444, top, 443, 520, 382, 10, 655.64, 769.6)
    }
    ctx.restore()
    return {cut, index, count:starts.length}
  }
  return {cuts,draw,timings}
}
