// 3ページ共通の、絵を動かす仕組み。絵を1つずつ順番に動かして、短い出来事を見せる。
// 場面は show-top.js（TOP）と show-sub.js（先生の方へ・団体の方へ）に書く
// ・動きは element.animate で付け、終わると外れる。画面の外では全部やめるので、描画用の層が残らない
// ・JavaScript が動かないとき、動きを減らす設定のとき、途中で失敗したときは、止まった完成形のまま
(() => {
  const root = document.documentElement;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!Element.prototype.animate || !("IntersectionObserver" in window)) return;

  // =====================================================================
  // 動きの強弱はここだけで変える。3ページとも同じ設定（1 が今の強さ。1.3 で3割増し、0.7 で3割減）
  // =====================================================================
  const TUNE = {
    size: 1, //  動く幅：跳ぶ高さ、傾き、伸び縮み、腕や持ち物の振れ、粒の飛ぶ距離
    speed: 1, // 速さ：大きいほど速い
    rest: 1, //  場面と場面のあいだの静かな時間：大きいほど長い
    bits: 1, //  紙吹雪・星・ハート・音符の数：0 で出さない
  };
  // 人の動きの基準（TUNE.size が掛かる）
  const HOP = 0.1; //     跳ぶ高さ（身長に対する割合）
  const SQUASH = 0.045; // 踏み切りと着地の伸び縮み
  const LEAN = 4.5; //    体の傾き（度）
  const SWING = 1.45; //  腕・手・頭・持ち物の振れ（各場面の角度に掛ける）

  const STOP = {}; // 画面の外に出て、途中でやめた印
  const all = (sel, el = document) => [...el.querySelectorAll(sel)];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  const acts = new Set();
  const tidy = new Set(); // 失敗したときに、置き場所などを完成形へ戻す処理
  let dead = false;
  const broken = (e) => { // 想定外の失敗：全部やめて、止まった完成形に戻す
    if (e === STOP || dead) return;
    dead = true;
    acts.forEach((a) => a.stop());
    tidy.forEach((f) => f());
    root.classList.remove("is-show");
    root.classList.add("is-still");
    root.dataset.show = String((e && e.stack) || e);
  };

  // ---------- 1回分の演技。stop() で、動きも待ち時間もまとめてやめる ----------
  class Act {
    constructor() { this.live = true; this.undo = new Set(); acts.add(this); }
    job(promise, undo) {
      this.undo.add(undo);
      const end = () => this.undo.delete(undo);
      promise.then(end, end); // ここで受けておくので、待つ人がいない動きを中止してもエラーにならない
      return promise;
    }
    play(el, frames, ms, opt = {}) {
      if (!this.live) throw STOP;
      const list = [].concat(el);
      const done = Promise.all(list.map((one) => {
        const a = one.animate(frames, { easing: "linear", fill: "backwards", ...opt, duration: ms / TUNE.speed, delay: (opt.delay || 0) / TUNE.speed });
        return this.job(a.finished.then(() => {}, () => { throw STOP; }), () => a.cancel());
      })).then(() => {});
      done.catch(() => {});
      return done;
    }
    wait(ms) {
      if (!this.live) throw STOP;
      let quit;
      return this.job(new Promise((ok, ng) => {
        const t = setTimeout(ok, ms / TUNE.speed);
        quit = () => { clearTimeout(t); ng(STOP); };
      }), () => quit());
    }
    rest(ms) { return this.wait(ms * TUNE.rest * TUNE.speed); } // 静かな時間
    stop() { this.live = false; acts.delete(this); [...this.undo].forEach((f) => f()); }
  }
  // 待たずに並行して動かす
  const go = (p) => { p.catch(broken); return p; };

  // host が十分見えたら run を始め、画面の外に出たらやめる。また見えたら、もう一度
  const show = (host, run, { ratio = 0.5, end = () => {} } = {}) => {
    if (!host) return;
    let act = null;
    tidy.add(end);
    new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      if (!e.isIntersecting && act) { act.stop(); act = null; end(); }
      else if (e.intersectionRatio >= ratio && !act && !dead) {
        act = new Act();
        const now = act;
        Promise.resolve().then(() => run(now)).catch(broken);
      }
    }, { threshold: [0, ratio] }).observe(host);
  };

  // ---------- 形 ----------
  const UP = "cubic-bezier(0.25, 0.6, 0.4, 1)";
  const DOWN = "cubic-bezier(0.6, 0, 0.8, 0.5)";
  const SOFT = "ease-in-out";
  // 1コマの形。x y は px、r は度、sx sy は伸び縮み。at は時間の位置（0〜1）
  const form = ({ x = 0, y = 0, r = 0, sx = 1, sy = 1, at, ease = SOFT } = {}) => {
    const k = TUNE.size, f = { transform: `translate(${x * k}px, ${y * k}px) rotate(${r * k}deg) scale(${1 + (sx - 1) * k}, ${1 + (sy - 1) * k})`, easing: ease };
    if (at !== undefined) f.offset = at;
    return f;
  };
  // 小さく1回跳ぶ：軽くためて、跳んで、着地する
  const jump = (act, el, { h = HOP, r = 0, delay = 0 } = {}, ms = 760) => act.play(el, [
    form(), form({ sx: 1 + SQUASH, sy: 1 - SQUASH, at: 0.24, ease: UP }), form({ y: -h * el.offsetHeight, r, at: 0.5, ease: DOWN }),
    form({ sx: 1 + SQUASH, sy: 1 - SQUASH, at: 0.76 }), form()], ms, { delay });
  // 体を少し傾けて戻る
  const lean = (act, el, r = LEAN, ms = 1200) => act.play(el, [form(), form({ r, at: 0.35 }), form({ r, at: 0.6 }), form()], ms);
  // 部品（腕・旗など）。もとの軸のまま回す
  const turn = (...deg) => deg.map((d) => ({ rotate: `${d * SWING * TUNE.size}deg`, easing: SOFT }));
  const part = (el, ...names) => names.flatMap((n) => all(`.c-part--${n}`, el));
  const swing = (act, el, names, deg, ms, opt) => act.play(part(el, ...names), turn(...deg), ms, opt);
  const nod = (act, el) => swing(act, el, ["head"], [0, 4, 0, 3, 0], 1000);

  // ---------- 紙吹雪・星・煙・音符。1つの場面につき canvas 1枚で描き、終わったら消す ----------
  const INK = "#16324f";
  const COLORS = ["#ffd23f", "#f7941d", "#1763ad", "#8cc6ee", "#ffffff", "#e4572e"];
  const DRAW = {
    confetti(c, p) { c.scale(1, Math.cos(p.t * p.spin)); c.fillRect(-p.s / 2, -p.s / 3.2, p.s, p.s / 1.6); },
    star(c, p) {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, q = p.s * (i % 2 ? 0.45 : 1); c.lineTo(Math.sin(a) * q, -Math.cos(a) * q); }
      c.closePath(); c.fill(); c.stroke();
    },
    dirt(c, p) { const q = p.s * Math.sin(Math.PI * Math.min(1, 0.25 + (p.t / p.life) * 0.75)); c.beginPath(); c.arc(0, 0, Math.max(0, q), 0, 7); c.fill(); c.stroke(); },
    line(c, p) { const q = p.s * (1 - p.t / p.life); c.strokeStyle = p.c; c.lineWidth = p.w || 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(q, 0); c.stroke(); },
    note(c, p) { c.beginPath(); c.moveTo(p.s * 0.3, p.s * 0.5); c.lineTo(p.s * 0.3, -p.s * 0.7); c.lineTo(p.s * 0.85, -p.s * 0.35); c.lineWidth = p.s * 0.2; c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, p.s * 0.5, p.s * 0.4, p.s * 0.3, -0.3, 0, 7); c.fill(); c.stroke(); },
    heart(c, p) { const q = p.s; c.beginPath(); c.moveTo(0, q * 0.8); c.bezierCurveTo(-q * 1.5, -q * 0.3, -q * 0.6, -q * 1.1, 0, -q * 0.35); c.bezierCurveTo(q * 0.6, -q * 1.1, q * 1.5, -q * 0.3, 0, q * 0.8); c.fill(); c.stroke(); },
    sheet(c, p) { c.scale(1, 0.55 + 0.45 * Math.cos(p.t * p.spin)); const q = p.s; c.fillRect(-q * 0.4, -q * 0.5, q * 0.8, q); c.strokeRect(-q * 0.4, -q * 0.5, q * 0.8, q); c.fillStyle = "#f7941d"; c.fillRect(-q * 0.28, -q * 0.36, q * 0.56, q * 0.16); c.lineWidth = 1.5; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-q * 0.26, q * (0 + i * 0.14)); c.lineTo(q * 0.24, q * (0 + i * 0.14)); c.stroke(); } },
  };
  class Fx {
    constructor(host, before, words = []) { this.host = host; this.before = before; this.words = words; /* words：粒をかけたくない文字 */ this.list = []; this.tick = this.tick.bind(this); }
    // el の中の位置（割合）を、この canvas の上の位置に直す
    at(el, x, y) { this.open(); const r = el.getBoundingClientRect(), h = this.canvas.getBoundingClientRect(); return [r.left + r.width * x - h.left, r.top + r.height * y - h.top]; }
    open() {
      if (this.canvas) return;
      this.canvas = document.createElement("canvas");
      this.canvas.className = "c-fx";
      this.canvas.setAttribute("aria-hidden", "true");
      this.host.insertBefore(this.canvas, this.before || null);
      const w = this.canvas.offsetWidth, h = this.canvas.offsetHeight;
      this.k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.2e6 / Math.max(1, w * h)));
      this.canvas.width = w * this.k; this.canvas.height = h * this.k; this.w = w; this.h = h;
      this.c = this.canvas.getContext("2d");
      const o = this.canvas.getBoundingClientRect();
      this.keep = this.words.map((el) => { const r = el.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]; });
      this.last = 0;
      this.raf = requestAnimationFrame(this.tick);
    }
    add(n, make) {
      this.open();
      for (let i = 0; i < Math.round(n * TUNE.bits); i++) {
        const p = { t: 0, r: 0, vr: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, s: 10, c: "#fff", spin: rand(4, 8), ...make(i) };
        ["vx", "vy", "g"].forEach((k) => (p[k] *= TUNE.size));
        this.list.push(p);
      }
    }
    tick(now) {
      const d = (this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016) * TUNE.speed;
      this.last = now;
      const c = this.c;
      c.setTransform(this.k, 0, 0, this.k, 0, 0);
      c.clearRect(0, 0, this.w, this.h);
      this.list = this.list.filter((p) => (p.t += d) < p.life);
      for (const p of this.list) {
        if (p.t < 0) continue;
        p.vy += p.g * d; p.vx *= 1 - p.drag * d; p.vy *= 1 - p.drag * d;
        p.x += p.vx * d + (p.sway ? Math.sin(p.t * 4 + p.spin) * p.sway * d : 0); p.y += p.vy * d; p.r += p.vr * d;
        // 消えぎわ、左右の端、文字の近くでは薄くする
        let see = Math.min(1, (p.life - p.t) * 4, Math.min(p.x, this.w - p.x) / Math.min(p.s, 16));
        for (const [l, t, r, b] of this.keep) see = Math.min(see, (Math.max(l - p.x, p.x - r, t - p.y, p.y - b) - p.s) / 14);
        if (see <= 0) continue;
        c.save(); c.translate(p.x, p.y); c.rotate(p.r);
        c.globalAlpha = see;
        c.fillStyle = p.c; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = c.lineCap = "round";
        DRAW[p.kind](c, p);
        c.restore();
      }
      if (this.list.length) this.raf = requestAnimationFrame(this.tick); else this.close();
    }
    close() {
      if (!this.canvas) return;
      cancelAnimationFrame(this.raf);
      this.canvas.width = this.canvas.height = 0; // メモリをすぐ手放す
      this.canvas.remove();
      this.canvas = null; this.list = [];
    }
    // (x,y) から四方へ、小さく
    burst(x, y, n = 5, kind = "star", { v = 130, s = 9, life = 0.8, colors = ["#ffd23f", "#f7941d", "#ffffff"], g = 90 } = {}) {
      this.add(n, (i) => { const a = -1.57 + ((i + 0.5) / n - 0.5) * 3.6 + rand(-0.15, 0.15), q = v * rand(0.8, 1.1); return { kind, x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g, drag: 1.6, r: rand(-0.4, 0.4), vr: rand(-1.5, 1.5), s: s * rand(0.8, 1.15), life: life * rand(0.85, 1.1), c: pick(colors) }; });
    }
    // 紙吹雪：(x,y) から上へ少し舞い、すぐ消える
    confetti(x, y, n, v = 230, size = 1) { this.add(n, () => { const b = -1.57 + rand(-0.8, 0.8), q = v * rand(0.55, 1.05); return { kind: "confetti", x, y, vx: Math.cos(b) * q, vy: Math.sin(b) * q, g: 230, drag: 1.4, vr: rand(-2.5, 2.5), sway: 26, s: rand(7, 11) * size, life: rand(1.1, 1.7), c: pick(COLORS) }; }); }
    lines(x, y, a0, a1, n, r = 30, s = 16, c = INK, w = 4) { this.add(n, (i) => { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; return { kind: "line", x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, drag: 3, r: a, s, c, w, life: 0.55 }; }); }
  }

  // ---------- 近くの場面が重ならないように、画面の中央に近いものから1つずつ順に始める ----------
  const queue = [];
  let busy = false;
  const next = () => {
    if (busy || !queue.length) return;
    busy = true;
    setTimeout(async () => {
      const far = ({ host, no }) => { const q = host.getBoundingClientRect(); return Math.round(Math.abs(q.top + q.height / 2 - innerHeight / 2) / 90) * 10 + no; }; // 横に並んでいるときは番号順
      queue.sort((a, b) => far(a) - far(b));
      const { act, fn, ok, ng } = queue.shift();
      // 前の出来事の見せ場が済んだころに、次を始める
      try { if (!act.live) throw STOP; const p = fn(); p.then(ok, ng); await Promise.race([p, act.wait(2300)]); } catch (e) { ng(e); }
      busy = false;
      next();
    }, 60);
  };
  const inTurn = (no, host, act, fn) => new Promise((ok, ng) => { queue.push({ no, host, act, fn, ok, ng }); next(); });
  const foot = (...els) => els.forEach((el) => el && (el.style.transformOrigin = "50% 100%"));

  // ---------- お問い合わせ（3ページ共通） ----------
  const contact = () => {
    const art = document.querySelector(".p-contact__art"), tel = art.querySelector(".c-cut--phone"), rays = art.querySelector("img.c-cut"), you = art.querySelector(".c-cut--wave-f"), cfx = new Fx(art, null, all(".p-contact .c-btn--line"));
    foot(tel);
    show(art, async (act) => { // スマホが2回鳴って、気づいた人が手を振る
      await act.wait(500);
      for (let i = 0; i < 2; i++) {
        go(act.play(rays, [{ opacity: 0.2, scale: "0.85" }, { opacity: 1, scale: "1.06", offset: 0.5 }, { opacity: 1, scale: "1" }], 700));
        await act.play(tel, [0, -3.5, 3.5, -3.5, 3.5, -2, 0].map((r) => form({ r })), 640);
        await act.wait(600);
      }
      cfx.burst(...cfx.at(tel, 0.5, 0.08), 4, "heart", { v: 100, s: 9, colors: ["#e4572e", "#f7941d", "#ffd23f"] });
      go(nod(act, you));
      await swing(act, you, ["hand"], [0, -15, 12, -15, 12, 0], 1800);
    }, { end: () => cfx.close() });
  };

  // 場面を始める。使えると分かってから印を付ける（ここから先の見た目は _c-show.scss）
  const start = (...scenes) => {
    root.classList.add("is-show");
    root.style.setProperty("--walk-step", `${0.42 / TUNE.speed}s`); // 歩く足の速さも、同じ設定に合わせる
    try { [...scenes, contact].forEach((scene) => scene()); } catch (e) { broken(e); }
  };

  window.machimachiShow = { TUNE, HOP, SQUASH, LEAN, STOP, all, rand, pick, shuffle, Act, go, show, UP, DOWN, SOFT, form, jump, lean, turn, part, swing, nod, Fx, inTurn, foot, start };
})();
