/* ================= 天幕 · 天气舞台 =================
   天空渐变 / 日月轨迹 / 云层 / 星空 / 雨雪雾 / 闪电 / 玻璃水珠
   全部画在两张 canvas 上：#sky 在界面之下，#fx 在界面之上
*/

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;

function hex2rgb(h) {
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgb2css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
function mix(c1, c2, t) {
  const a = hex2rgb(c1), b = hex2rgb(c2);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/* WMO 天气码 → 场景类型 */
export function kindOf(code) {
  const c = Number(code);
  if (c === 0) return 'clear';
  if (c === 1) return 'mostly';
  if (c === 2) return 'partly';
  if (c === 3) return 'cloudy';
  if (c === 45 || c === 48) return 'fog';
  if (c >= 51 && c <= 57) return 'drizzle';
  if (c >= 61 && c <= 65) return 'rain';
  if (c === 66 || c === 67) return 'sleet';
  if (c >= 71 && c <= 77) return 'snow';
  if (c >= 80 && c <= 82) return 'rain';
  if (c === 85 || c === 86) return 'snow';
  if (c >= 95) return 'thunder';
  return 'cloudy';
}

const PHASE = {
  night: { a: '#03080f', b: '#081226', c: '#16264a', sun: '#dfe9ff', accent: '#8fb8ff', scrim: .30 },
  dawn:  { a: '#16224a', b: '#5d3f72', c: '#d9855f', sun: '#ffd7a0', accent: '#ffc79a', scrim: .32 },
  day:   { a: '#14467e', b: '#2a6ea8', c: '#7fa9c9', sun: '#fff4c8', accent: '#bfe3ff', scrim: .38 },
  dusk:  { a: '#0f1730', b: '#40365e', c: '#a55f42', sun: '#ffc38c', accent: '#ffbe94', scrim: .36 },
};

/* 场景对天空的压暗 / 投影色 */
const TINT = {
  clear:   { c: null, w: 0, dark: 0 },
  mostly:  { c: '#7f8ea3', w: .12, dark: .04 },
  partly:  { c: '#74849a', w: .24, dark: .06 },
  cloudy:  { c: '#606c7d', w: .46, dark: .12 },
  fog:     { c: '#79889a', w: .62, dark: .12 },
  drizzle: { c: '#5a6879', w: .5, dark: .14 },
  rain:    { c: '#465668', w: .6, dark: .2 },
  sleet:   { c: '#7f8d9c', w: .55, dark: .12 },
  snow:    { c: '#4d6076', w: .60, dark: .22 },
  thunder: { c: '#2b3448', w: .72, dark: .3 },
};

export function phaseOf(hour, isDay) {
  if (hour >= 5 && hour < 7) return 'dawn';
  if (hour >= 7 && hour < 17) return 'day';
  if (hour >= 17 && hour < 19.2) return 'dusk';
  return isDay ? 'day' : 'night';
}

function cloudSprite(w, h, puffs, blur) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  for (let i = 0; i < puffs; i++) {
    const px = rnd(w * 0.24, w * 0.76);
    const py = rnd(h * 0.44, h * 0.62);
    const r = rnd(h * 0.16, h * 0.30) * blur;
    const grd = g.createRadialGradient(px, py, 0, px, py, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.28)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}

export function createStage(canvasSky, canvasFx) {
  const sky = canvasSky, fx = canvasFx;
  const sctx = sky.getContext('2d');
  const fctx = fx.getContext('2d');

  let W = 0, H = 0, dpr = 1;
  let raf = 0, last = 0, t = 0;
  let level = 'mid';
  let running = true;

  const st = {
    kind: 'partly', phase: 'day', temp: 20, cloud: 40, precip: 0, wind: 8, windDeg: 180,
    hour: new Date().getHours() + new Date().getMinutes() / 60,
    rise: 6.4, set: 18.2, isDay: true,
  };

  let pal = null;
  let sprites = [];
  let moonCv = null;
  let stars = [], clouds = [], drops = [], flakes = [], rains = [], splashes = [], fogs = [], bolts = [];
  let accum = null;           // 积雪列
  let flash = 0, nextBolt = 3;
  let droplets = [];
  let drip = 0;

  function scaleFactor() {
    return level === 'low' ? 0.45 : level === 'high' ? 1.6 : 1;
  }

  /* ---------- 尺寸 ---------- */
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    W = sky.clientWidth || window.innerWidth;
    H = sky.clientHeight || window.innerHeight;
    [sky, fx].forEach((c) => {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    });
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildScene();
  }

  function buildScene() {
    const k = st.kind, n = scaleFactor();
    // 云
    sprites = [
      cloudSprite(360, 200, 14, 1.0),
      cloudSprite(520, 260, 18, 1.15),
      cloudSprite(280, 170, 11, .9),
    ];
    const cloudCount = k === 'clear' ? 1 : k === 'mostly' ? 3 : k === 'fog' ? 4 : 6;
    clouds = [];
    for (let i = 0; i < cloudCount; i++) {
      const sc = rnd(0.55, 1.5);
      clouds.push({
        sp: sprites[i % sprites.length],
        x: rnd(-0.2, 1.1) * W,
        y: rnd(-0.06, 0.52) * H,
        s: sc, v: rnd(4, 13) * (0.4 + st.cloud / 100) * (0.5 + st.wind / 40),
        a: rnd(0.10, 0.24) * (0.35 + Math.min(1, st.cloud / 90)) * (k === 'clear' ? 0.55 : 1),
      });
    }
    // 星
    stars = [];
    const starCount = (st.phase === 'night' ? 170 : st.phase === 'dusk' || st.phase === 'dawn' ? 40 : 0) * (level === 'low' ? .5 : 1);
    for (let i = 0; i < starCount; i++) {
      stars.push({ x: rnd(0, W), y: rnd(0, H * .72), r: rnd(.5, 1.5), p: rnd(0, 6.28), s: rnd(.6, 2) });
    }
    // 雨
    const rainAmt = { drizzle: 90, rain: 190, sleet: 120, thunder: 250 }[k] || 0;
    rains = [];
    for (let i = 0; i < rainAmt * n; i++) {
      rains.push({
        x: rnd(-0.1 * W, 1.1 * W), y: rnd(-H, H),
        len: rnd(9, 26) * (k === 'drizzle' ? .6 : 1),
        v: rnd(520, 900) * (k === 'drizzle' ? .62 : 1),
        w: rnd(.7, 1.5), a: rnd(.16, .5),
      });
    }
    // 雪
    flakes = [];
    const snowAmt = k === 'snow' ? 170 : k === 'sleet' ? 60 : 0;
    for (let i = 0; i < snowAmt * n; i++) {
      flakes.push({
        x: rnd(0, W), y: rnd(-H, H), r: rnd(1, 3.1),
        v: rnd(26, 68), d: rnd(0, 6.28), ds: rnd(.5, 1.7), a: rnd(.5, .95),
      });
    }
    if (snowAmt && !accum) {
      accum = new Array(Math.ceil(W / 12) + 2).fill(0);
    }
    if (!snowAmt) accum = null;
    // 雾带
    fogs = [];
    const fogN = k === 'fog' ? 6 : (k === 'rain' || k === 'drizzle' || k === 'snow' || k === 'cloudy' ? 3 : 1);
    for (let i = 0; i < fogN; i++) {
      fogs.push({
        x: rnd(-W * .3, W), y: rnd(H * .35, H * 1.02),
        rx: rnd(W * .35, W * .75), ry: rnd(H * .06, H * .16),
        v: rnd(6, 26), a: rnd(.05, k === 'fog' ? .17 : .08),
      });
    }
    // 玻璃水珠
    droplets = [];
    const dropN = (k === 'rain' || k === 'thunder' || k === 'drizzle' || k === 'sleet') ? (level === 'low' ? 10 : level === 'high' ? 34 : 22) : 0;
    for (let i = 0; i < dropN; i++) droplets.push(newDroplet());
  }

  function newDroplet(top) {
    return {
      x: rnd(0, W), y: top ? rnd(-40, 0) : rnd(0, H),
      r: rnd(1.4, 4.4), v: rnd(8, 42), tail: 0, stuck: Math.random() < .55,
      s: rnd(0, 6.28),
    };
  }

  /* ---------- 调色 ---------- */
  function palette() {
    const base = PHASE[st.phase] || PHASE.day;
    const tint = TINT[st.kind] || TINT.partly;
    const w = tint.w;
    let c1, c2, c3;
    if (tint.c) {
      c1 = rgb2css(mix(base.a, tint.c, w).map((v) => v * (1 - tint.dark)));
      c2 = rgb2css(mix(base.b, tint.c, w).map((v) => v * (1 - tint.dark * .8)));
      c3 = rgb2css(mix(base.c, tint.c, w * .85).map((v) => v * (1 - tint.dark * .5)));
    } else {
      c1 = base.a; c2 = base.b; c3 = base.c;
    }
    const hours = ((Number.isFinite(st.hour) ? st.hour : 12) + 24) % 24;
    // 数据源可能没有日出日落（如国内接口只给 "07:06" 字符串），这里做兜底，避免 NaN 传给 canvas
    const rise = Number.isFinite(st.rise) ? clamp(st.rise, 0, 23) : 6.4;
    const set = Number.isFinite(st.set) ? clamp(st.set, 0.5, 24) : 18.2;
    let sunX, sunY, sunR;
    // 窄窗口时指标卡更靠左，日月走位置同步往中间收，避免糊在卡片上
    const xa = W < 1000 ? 0.30 : 0.325;
    const xb = W < 1000 ? 0.375 : 0.435;
    const daySpan = Math.max(1, set - rise);
    if (hours >= rise && hours <= set) {
      const p = clamp((hours - rise) / daySpan);
      // 日月只走「大温度」与「四项指标」之间的开放天空带，避免被卡片毛玻璃糊成一团
      sunX = lerp(xa, xb, p) * W;
      sunY = H * (0.16 - 0.075 * Math.sin(p * Math.PI));
    } else {
      const nightLen = Math.max(1, 24 - daySpan);
      let p = hours > set ? (hours - set) / nightLen : (hours + 24 - set) / nightLen;
      sunX = lerp(xa, xb, clamp(p)) * W;
      sunY = H * (0.165 - 0.08 * Math.sin(clamp(p) * Math.PI));
    }
    if (!Number.isFinite(sunX)) sunX = W * 0.5;
    if (!Number.isFinite(sunY)) sunY = H * 0.3;
    const isDayNow = hours >= rise && hours <= set;
    sunR = st.kind === 'fog' || st.kind === 'cloudy' ? 24 : 28;
    // 天空越亮，压暗层越重，保证白色文字与玻璃卡片始终有对比
    const lc = hex2rgb(c2);
    const lum = (0.2126 * lc[0] + 0.7152 * lc[1] + 0.0722 * lc[2]) / 255;
    const scrim = clamp(0.24 + lum * 0.55, 0.24, 0.62);
    const overcast = ['cloudy', 'fog', 'rain', 'sleet', 'snow', 'thunder'].includes(st.kind);
    return { c1, c2, c3, sunX, sunY, sunR, isDayNow, overcast, sunColor: isDayNow ? base.sun : '#dce7ff', accent: base.accent, scrim };
  }

  function applyTheme() {
    pal = palette();
    const root = document.documentElement.style;
    root.setProperty('--accent', pal.accent);
    root.setProperty('--scrim', String(pal.scrim + (st.kind === 'thunder' || st.kind === 'rain' ? .08 : 0)));
    const sunAlpha = pal.isDayNow ? 0.55 : 0.75;
    root.setProperty('--sun-alpha', sunAlpha);
  }

  /* ---------- 绘制：天空 ---------- */
  function drawSky(time) {
    const g = sctx;
    g.clearRect(0, 0, W, H);
    const grd = g.createLinearGradient(0, 0, W * .25, H);
    grd.addColorStop(0, pal.c1);
    grd.addColorStop(0.52, pal.c2);
    grd.addColorStop(1, pal.c3);
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);

    // 地平线暖光
    const hz = g.createRadialGradient(W * .5, H * 1.02, 0, W * .5, H * 1.02, H * .95);
    hz.addColorStop(0, rgba(hex2rgb(pal.accent), pal.isDayNow ? .18 : .12));
    hz.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hz;
    g.fillRect(0, 0, W, H);

    // 星空
    if (stars.length) {
      for (const s of stars) {
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * s.s + s.p));
        g.fillStyle = `rgba(226,238,255,${a * .8})`;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, 6.283);
        g.fill();
      }
    }

    // 日月（阴天/降水时隐去本体，只留很弱的散射）
    const isSun = pal.isDayNow;
    const r = pal.sunR;
    const glowR = r * (pal.overcast ? 4.2 : isSun ? 7.5 : 3.4);
    const glow = g.createRadialGradient(pal.sunX, pal.sunY, r * .2, pal.sunX, pal.sunY, glowR);
    const sc = hex2rgb(pal.sunColor);
    glow.addColorStop(0, rgba(sc, pal.overcast ? .16 : isSun ? .55 : .26));
    glow.addColorStop(.28, rgba(sc, pal.overcast ? .06 : isSun ? .22 : .09));
    glow.addColorStop(1, rgba(sc, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.arc(pal.sunX, pal.sunY, glowR, 0, 6.283);
    g.fill();

    if (!pal.overcast) {
      if (isSun) {
        g.fillStyle = rgba(sc, .95);
        g.beginPath();
        g.arc(pal.sunX, pal.sunY, r, 0, 6.283);
        g.fill();
      } else {
        // 月亮：在离屏画布上做缺角，避免 destination-out 把天空抠穿
        const pad = 2;
        const size = Math.ceil((r + pad) * 2);
        if (!moonCv || moonCv.width !== size) {
          moonCv = document.createElement('canvas');
          moonCv.width = moonCv.height = size;
          const mctx = moonCv.getContext('2d');
          mctx.clearRect(0, 0, size, size);
          mctx.fillStyle = rgba(sc, .95);
          mctx.beginPath();
          mctx.arc(size / 2, size / 2, r, 0, 6.283);
          mctx.fill();
          mctx.globalCompositeOperation = 'destination-out';
          mctx.beginPath();
          mctx.arc(size / 2 + r * .52, size / 2 - r * .28, r * .92, 0, 6.283);
          mctx.fill();
          mctx.globalCompositeOperation = 'source-over';
        }
        g.drawImage(moonCv, pal.sunX - size / 2, pal.sunY - size / 2);
      }
    }

    // 云层
    for (const c of clouds) {
      g.globalAlpha = c.a;
      const w = c.sp.width * c.s * (W / 1240);
      const h = c.sp.height * c.s * (W / 1240);
      g.drawImage(c.sp, c.x - w / 2, c.y - h / 2, w, h);
    }
    g.globalAlpha = 1;
  }

  /* ---------- 绘制：前景天气 ---------- */
  function drawFx(dt) {
    const g = fctx;
    g.clearRect(0, 0, W, H);
    const windRad = (st.windDeg + 180) * Math.PI / 180;
    const windX = Math.sin(windRad) * (6 + st.wind * 1.1);
    const windY = 0;

    // 雾带
    if (fogs.length) {
      for (const f of fogs) {
        f.x += (f.v + st.wind * 1.4) * dt;
        if (f.x - f.rx > W) f.x = -f.rx;
        const grd = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.rx);
        grd.addColorStop(0, `rgba(228,236,246,${f.a})`);
        grd.addColorStop(.55, `rgba(228,236,246,${f.a * .55})`);
        grd.addColorStop(1, 'rgba(228,236,246,0)');
        g.save();
        g.translate(f.x, f.y);
        g.scale(1, f.ry / f.rx);
        g.translate(-f.x, -f.y);
        g.fillStyle = grd;
        g.beginPath();
        g.arc(f.x, f.y, f.rx, 0, 6.283);
        g.fill();
        g.restore();
      }
    }

    // 雨
    if (rains.length) {
      g.lineCap = 'round';
      const slant = windX * 2.2;
      for (const d of rains) {
        d.y += d.v * dt;
        d.x += slant * dt * 60 * 0.02 + 1.4;
        if (d.y > H + 20) {
          if (Math.random() < .35) splashes.push({ x: d.x, y: H - 2, r: 0, a: .5, v: rnd(30, 70) });
          d.y = rnd(-H * .3, -10);
          d.x = rnd(-0.1 * W, 1.1 * W);
        }
        if (d.x > W + 30) d.x = -30;
        g.strokeStyle = `rgba(214,236,255,${d.a})`;
        g.lineWidth = d.w;
        g.beginPath();
        g.moveTo(d.x - slant * .05, d.y - d.len);
        g.lineTo(d.x, d.y);
        g.stroke();
      }
    }

    // 溅水
    if (splashes.length) {
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.r += s.v * dt;
        s.a -= dt * 2.4;
        if (s.a <= 0) { splashes.splice(i, 1); continue; }
        g.strokeStyle = `rgba(222,240,255,${s.a * .8})`;
        g.lineWidth = 1;
        g.beginPath();
        g.ellipse(s.x, s.y, s.r, s.r * .32, 0, 0, 6.283);
        g.stroke();
      }
    }

    // 雪
    if (flakes.length) {
      for (const f of flakes) {
        f.d += f.ds * dt;
        f.y += f.v * dt;
        f.x += Math.sin(f.d) * 14 * dt + windX * dt * .6;
        if (f.y > H - snowHeightAt(f.x)) {
          if (accum) {
            const i = Math.min(accum.length - 1, Math.max(0, Math.round(f.x / 12)));
            accum[i] = Math.min(H * .12, accum[i] + f.r * .22);
          }
          f.y = rnd(-60, -10);
          f.x = rnd(0, W);
        }
        if (f.x > W + 10) f.x = -10;
        if (f.x < -10) f.x = W + 10;
        g.fillStyle = `rgba(245,251,255,${f.a})`;
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, 6.283);
        g.fill();
      }
      // 积雪
      if (accum) {
        const melt = st.kind === 'snow' ? 0 : .55;
        g.beginPath();
        g.moveTo(0, H);
        for (let i = 0; i < accum.length; i++) {
          if (melt) accum[i] = Math.max(0, accum[i] - melt * dt * 6);
          const x = i * 12;
          const wave = Math.sin(t * .7 + i * .35) * 1.2;
          g.lineTo(x, H - accum[i] - wave);
        }
        g.lineTo(W, H);
        g.closePath();
        const sg = g.createLinearGradient(0, H - 40, 0, H);
        sg.addColorStop(0, 'rgba(255,255,255,.92)');
        sg.addColorStop(1, 'rgba(214,230,246,.98)');
        g.fillStyle = sg;
        g.fill();
      }
    }

    // 闪电
    if (st.kind === 'thunder') {
      nextBolt -= dt;
      if (nextBolt <= 0) {
        nextBolt = rnd(4, 13);
        flash = 1;
        const bx = rnd(W * .15, W * .85);
        let y = 0, x = bx, pts = [[x, y]];
        while (y < H * .62) { y += rnd(20, 52); x += rnd(-26, 26); pts.push([x, y]); }
        bolts.push({ pts, a: 1 });
      }
      if (flash > 0) {
        g.fillStyle = `rgba(210,225,255,${flash * .22})`;
        g.fillRect(0, 0, W, H);
        flash -= dt * 3.2;
      }
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.a -= dt * 2.2;
        if (b.a <= 0) { bolts.splice(i, 1); continue; }
        g.strokeStyle = `rgba(235,244,255,${b.a})`;
        g.lineWidth = 1.8;
        g.beginPath();
        b.pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        g.stroke();
      }
    } else { flash = 0; bolts.length = 0; }

    // 玻璃水珠
    for (const d of droplets) {
      if (!d.stuck) {
        d.y += d.v * dt;
        if (d.y > H + 8) { Object.assign(d, newDroplet(true)); }
        d.tail = Math.min(26, d.tail + dt * 22);
      } else if (Math.random() < dt * .18) {
        d.stuck = false; d.v = rnd(10, 46);
      }
      const grd = g.createRadialGradient(d.x - d.r * .3, d.y - d.r * .3, 0, d.x, d.y, d.r * 1.5);
      grd.addColorStop(0, 'rgba(255,255,255,.55)');
      grd.addColorStop(.4, 'rgba(210,235,255,.26)');
      grd.addColorStop(1, 'rgba(190,220,250,.06)');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(d.x, d.y, d.r, d.r * 1.18, 0, 0, 6.283);
      g.fill();
      if (!d.stuck && d.tail > 1) {
        const tg = g.createLinearGradient(d.x, d.y - d.tail, d.x, d.y);
        tg.addColorStop(0, 'rgba(210,235,255,0)');
        tg.addColorStop(1, 'rgba(215,240,255,.20)');
        g.fillStyle = tg;
        g.fillRect(d.x - d.r * .55, d.y - d.tail, d.r * 1.1, d.tail);
      }
    }

    // 云随风移动（在 sky 层更新）
    for (const c of clouds) {
      c.x += (c.v * (0.6 + st.wind / 26)) * dt;
      if (c.x - c.sp.width * c.s > W + 120) c.x = -c.sp.width * c.s;
    }
  }

  function snowHeightAt(x) {
    if (!accum) return 0;
    const i = Math.min(accum.length - 1, Math.max(0, Math.round(x / 12)));
    return accum[i];
  }

  /* ---------- 主循环 ---------- */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running) return;
    const dt = Math.min(.05, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    if (!pal) applyTheme();
    drawSky(t);
    drawFx(dt);
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  /* ---------- 对外 ---------- */
  function setWeather(w) {
    const prevKind = st.kind;
    Object.assign(st, {
      kind: kindOf(w.code),
      temp: w.temp == null ? st.temp : w.temp,
      cloud: w.cloud == null ? (w.code != null ? 60 : st.cloud) : w.cloud,
      precip: w.precip || 0,
      wind: w.wind == null ? st.wind : Math.max(0, w.wind),
      windDeg: w.windDeg == null ? st.windDeg : w.windDeg,
      hour: w.hour == null ? st.hour : w.hour,
      rise: w.rise == null ? st.rise : w.rise,
      set: w.set == null ? st.set : w.set,
      isDay: w.isDay == null ? st.isDay : !!w.isDay,
    });
    st.phase = phaseOf(st.hour, st.isDay);
    applyTheme();
    if (prevKind !== st.kind || !clouds.length) buildScene();
    return st.kind;
  }

  function setLevel(lv) {
    level = ['low', 'mid', 'high'].includes(lv) ? lv : 'mid';
    buildScene();
  }

  function pause() { running = false; }
  function resume() { running = true; last = 0; }

  resize();
  applyTheme();
  start();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));

  return { setWeather, setLevel, resize, pause, resume, state: st, sceneName: () => st.kind };
}

/* 场景中文名 */
export const KIND_CN = {
  clear: '晴', mostly: '晴间多云', partly: '多云', cloudy: '阴', fog: '雾',
  drizzle: '毛毛雨', rain: '雨', sleet: '雨夹雪', snow: '雪', thunder: '雷阵雨',
};
