// TOPの場面。動きの強弱は show.js の先頭の TUNE で変える
(() => {
  if (!window.machimachiShow) return; // 動きを減らす設定のとき、または動かせないとき
  const { TUNE, HOP, LEAN, all, rand, shuffle, go, show, UP, DOWN, SOFT, form, jump, lean, part, swing, nod, Fx, inTurn, foot, start } = window.machimachiShow;

  // =====================================================================
  // 最初の画面：一度に動く主役は1人。ほかの人は、まばたきだけ
  // =====================================================================
  const hero = () => {
    const stage = document.querySelector(".p-hero__stage");
    const get = (sel) => stage.querySelector(sel);
    const fx = new Fx(stage, get("h1"), all("h1 > *, figcaption, .p-hero__lead", stage));
    const [board, bag, sun, cloud] = ["board", "bag", "sun", "cloud"].map((n) => get(`.c-cut--${n}`));
    const photo = get(".c-photo");
    board.style.transformOrigin = "50% 100%";

    // home＝授業の姿、work＝活動の姿。from は登場で歩きはじめる側
    const cast = all(".p-walker", stage).map((fig, i) => ({ fig, body: fig.querySelector(".p-actor"), label: fig.querySelector("figcaption"), ...[
      { name: "editor", home: "editor", work: "editor-press", walk: "editor-walk", from: -1 },
      { name: "farm", home: "farm-class", work: "farm", walk: "farm-walk", from: -1 },
      { name: "nurse", home: "nurse", work: "nurse-flag", walk: "nurse-walk", from: 1 },
    ][i] }));
    const [editor, farm, nurse] = cast;
    const suit = (c, name) => all(".c-cut", c.body).find((el) => el.classList.contains(`c-cut--${name}`));
    const wear = (c, name) => { c.on = name; all(".c-cut", c.body).forEach((el) => el.classList.toggle("is-on", el === suit(c, name))); };
    const cut = (c) => suit(c, c.on);
    const H = (c) => c.fig.offsetHeight;
    const W = () => stage.clientWidth;

    // 1人の動きが重ならないように、順番に並べる
    const hold = (c, fn) => {
      c.wait = (c.wait || 0) + 1;
      const job = (c.job || Promise.resolve()).then(fn);
      const end = () => { c.wait -= 1; };
      c.job = job.then(end, end);
      return job;
    };
    const pop = (act, c) => go(act.play(c.label, [form(), form({ y: -3, sx: 1.05, sy: 1.05, r: 1.5, at: 0.4 }), form()], 700));

    // 体はその場のまま、姿だけをすっと入れかえる（重なりが上の絵を、出すか消す）
    const swap = async (act, c, to, ms = 240) => {
      const a = cut(c), b = suit(c, to);
      if (a === b) return;
      const over = a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
      b.classList.add("is-on");
      await act.play(over ? b : a, over ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], ms);
      wear(c, to);
    };
    // ---- 変身：持ち物が入れかわり、軽くうなずく ----
    const transform = async (act, c, to = c.on === c.work ? c.home : c.work) => {
      await swap(act, c, to);
      if (to === c.work) { fx.burst(...fx.at(c.fig, 0.5, 0.04), 5); pop(act, c); }
      await nod(act, cut(c));
    };

    // ---- 活動の姿での、ひと仕事 ----
    const solo = {
      async editor(act, c) { // ペンで書く。刷り上がった紙が2枚、ひらりと舞う
        go(swing(act, cut(c), ["hand"], [0, -10, 8, -10, 8, 0], 1900));
        go(swing(act, cut(c), ["arm"], [0, 7, -5, 7, -5, 0], 1900));
        await act.wait(900);
        const [x, y] = fx.at(c.fig, 0.35, 0.46), h = H(c);
        fx.add(3, (i) => ({ kind: "sheet", x, y, t: -i * 0.25, vx: [-46, 34, -6][i], vy: -135, g: 80, drag: 0.9, vr: rand(-1, 1), sway: 30, s: h * 0.085, life: 1.7 }));
        await act.wait(1300);
      },
      async farm(act, c) { // かごの野菜が、順にひょこっと顔を出す
        go(lean(act, c.body, LEAN * 0.7, 1700));
        await Promise.all(["c1", "c2", "c3", "leaf"].map((n, i) => act.play(part(cut(c), n), [
          { translate: "0 0", rotate: "0deg", easing: SOFT }, { translate: `0 ${-10 * TUNE.size}%`, rotate: `${[-6, 5, 6, 8][i] * TUNE.size}deg`, offset: 0.45, easing: SOFT }, { translate: "0 0", rotate: "0deg" }], 800, { delay: 200 + i * 260 })));
      },
      async nurse(act, c) { // 旗をゆったり振る
        go(act.play(part(cut(c), "flag"), [0, 1, 2, 3, 4, 5, 6].map((i) => ({ transform: `skewY(${i && i < 6 ? (i % 2 ? 7 : -7) * TUNE.size : 0}deg)`, easing: SOFT })), 2400));
        await swing(act, cut(c), ["arm"], [0, 9, -13, 9, -13, 0], 2400);
      },
    };
    // ---- 授業の姿での、小さなあいさつ ----
    const greet = (act, c) => (c === nurse ? swing(act, cut(c), ["box"], [0, 9, -8, 6, 0], 1500) : (go(swing(act, cut(c), ["arm"], [0, -5, 2, -5, 0], 1500)), swing(act, cut(c), ["hand"], [0, -12, 10, -12, 0], 1500)));

    // ---- 登場：立ち位置の近くから数歩歩いて、軽く止まる ----
    const walkIn = async (act, c, steps, ms) => {
      const x = c.from * c.fig.offsetWidth * steps, s = c.from > 0 ? -1 : 1;
      wear(c, c.walk);
      go(act.play(cut(c), [{ opacity: 0 }, { opacity: 1 }], 350));
      await act.play(c.body, [{ transform: `translateX(${x}px) scaleX(${s})` }, { transform: `scaleX(${s})` }], ms, { easing: "cubic-bezier(0.3, 0.3, 0.5, 1)" });
      wear(c, c.home);
      await act.play(c.body, [form({ r: -c.from * 2 }), form({ r: c.from, at: 0.5 }), form()], 420);
    };
    const entrance = async (act) => {
      cast.forEach((c) => wear(c, ""));
      await Promise.all([
        hold(nurse, async () => { await act.wait(350); await walkIn(act, nurse, 0.55, 1300); await greet(act, nurse); }),
        hold(farm, async () => { await act.wait(1500); await walkIn(act, farm, 0.75, 1500); await greet(act, farm); }),
        hold(editor, async () => { await act.wait(2900); await walkIn(act, editor, 0.6, 1400); await nod(act, cut(editor)); }),
      ]);
    };

    // ---- 山場：コーンホール ----
    const mid = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return [r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top]; };
    const spot = (x, y) => [board.offsetLeft + board.offsetWidth * x, board.offsetTop + board.offsetHeight * y];
    const path = (from, to, high) => Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - 4 * high * t * (1 - t)]; });
    const fly = (act, from, to, high, ms, { r0 = 0, r1 = 0, s1 = 1 } = {}) => {
      const [bx, by] = bag.home, k = bag.size;
      return act.play(bag, path(from, to, high).map(([x, y], i) => ({ transform: `translate(${x - bx}px, ${y - by}px) rotate(${r0 + ((r1 - r0) * i) / 16}deg) scale(${k * (1 + ((s1 - 1) * i) / 16)})` })), ms, { fill: "both" });
    };
    // 袋の弧の高さ。見出しの文字にかからない高さまで下げる
    const arc = (from, to, want) => {
      const s = stage.getBoundingClientRect(), m = bag.offsetWidth * bag.size * 0.6;
      const words = all("h1 > *", stage).map((el) => el.getBoundingClientRect()).map((r) => [r.left - s.left - m, r.right - s.left + m, r.bottom - s.top + m]);
      const clear = (h) => path(from, to, h).every(([x, y]) => words.every(([l, r, b]) => x < l || x > r || y > b));
      for (let h = want; h > want * 0.15; h -= want * 0.05) if (clear(h)) return h;
      return want * 0.5; // 広い画面では見出しの後ろを通る
    };
    const tilt = (act, d = 2) => act.play(board, [form(), form({ r: d }), form({ r: -d * 0.5 }), form()], 520);

    const toss = async (act, how) => {
      await hold(farm, async () => {
        await swap(act, farm, "farm-throw");
        // 腕だけは、投げたと分かる大きさのまま（TUNE.size は掛けない）
        go(act.play(part(cut(farm), "arm"), [{ rotate: "0deg", easing: SOFT }, { rotate: "-78deg", offset: 0.42, easing: SOFT }, { rotate: "-82deg", offset: 0.54, easing: "ease-in" }, { rotate: "8deg", offset: 0.68, easing: UP }, { rotate: "12deg", offset: 0.8, easing: SOFT }, { rotate: "0deg" }], 2000));
        go(act.play(farm.body, [form(), form({ r: -LEAN, at: 0.45 }), form({ r: -LEAN, at: 0.54, ease: "ease-in" }), form({ r: LEAN, at: 0.7 }), form({ r: LEAN * 0.7, at: 0.84 }), form()], 2000));
        await act.wait(2000 * 0.645);
        const from = fx.at(farm.fig, 0.95, 0.24), hole = spot(0.655, 0.24), ms = 1050 + W() * 0.3, want = stage.clientHeight * 0.2;
        bag.classList.add("is-on");
        if (how === "in") await fly(act, from, hole, arc(from, hole, want), ms, { r1: 190, s1: 0.75 });
        if (how === "slide") { // 板の下に乗って、すべって入る
          const low = spot(0.36, 0.72), near = [low[0] + (hole[0] - low[0]) * 0.72, low[1] + (hole[1] - low[1]) * 0.72];
          await fly(act, from, low, arc(from, low, want), ms, { r1: 180 });
          go(tilt(act, 1.2));
          await fly(act, low, near, 0, 800, { r0: 180, r1: 190 });
          await fly(act, near, near, 0, 650, { r0: 190, r1: 190 }); // 入るかな、の間
          await fly(act, near, hole, 0, 420, { r0: 190, r1: 200, s1: 0.75 });
        }
        if (how === "miss") { // 板の角に当たって、板の足もとに落ちる
          const edge = spot(0.36, 0.12), floor = spot(0.03, 0.9); // 札と「写真はイメージです」の文字を避けた所
          await fly(act, from, edge, arc(from, edge, want), ms, { r1: 180 });
          go(tilt(act, -2));
          await fly(act, edge, floor, bag.offsetHeight * 0.5, 620, { r0: 180, r1: 20 });
          await act.wait(500);
        }
      });
      bag.classList.remove("is-on");
      bag.getAnimations().forEach((x) => x.cancel());
      if (how === "miss") { // 首をかしげて、もう一度
        await hold(farm, async () => { go(lean(act, farm.body, -LEAN, 1200)); await nod(act, cut(farm)); });
        await act.rest(900);
        return toss(act, "in");
      }
      const b = spot(0.655, 0.24), sp = W() < 768;
      go(tilt(act));
      fx.confetti(...b, sp ? 14 : 20, sp ? 260 : 380, sp ? 1 : 1.3);
      await hold(farm, async () => { // 手を上げて、小さく1回跳ぶ
        await swap(act, farm, "farm-cheer", 160);
        await jump(act, farm.body);
        await act.wait(500);
        await swap(act, farm, farm.work);
      });
      for (const c of [nurse, editor]) await hold(c, () => swing(act, cut(c), ["arm"], [0, -8, 4, -6, 0], 1100)); // 2人は順に、手もとで応える
    };

    let entered = false, round = 0, now = null;
    const run = async (act) => {
      now = act;
      cast.forEach((c) => { c.job = null; c.wait = 0; wear(c, entered ? c.home : ""); });
      bag.classList.remove("is-on");
      bag.size = W() < 768 ? 1.25 : 1.1; bag.home = mid(bag);
      if (!entered) { await entrance(act); entered = true; }
      await act.rest(1000);
      for (; ; round++) {
        for (const c of shuffle(cast)) { // 1人ずつ「ときどき」の姿へ
          await hold(c, async () => { if (c.on !== c.work) await transform(act, c, c.work); await act.wait(350); await solo[c.name](act, c); });
          await act.rest(rand(900, 1700));
        }
        await toss(act, ["in", "miss", "slide"][round % 3]);
        await act.rest(rand(2600, 3600)); // 静かな時間
        for (const [i, c] of shuffle(cast).entries()) { // 1人ずつ授業の姿へ戻る。あいさつする人は毎回変わる
          await hold(c, async () => { if (c.on !== c.home) await transform(act, c, c.home); if (i === round % 3) await greet(act, c); });
          await act.rest(rand(700, 1300));
        }
        await act.rest(rand(1800, 2600));
      }
    };
    show(stage, run, { ratio: 0.35, end() { fx.close(); now = null; } });

    // 先生をタップすると小さく反応する（リンクやスクロールには触らない）
    stage.addEventListener("click", (e) => {
      if (!now || !entered) return;
      const act = now;
      const hit = cast.map((c) => { const q = c.fig.getBoundingClientRect(); return { c, in: e.clientX > q.left && e.clientX < q.right && e.clientY > q.top && e.clientY < q.bottom, d: Math.abs(e.clientX - q.left - q.width / 2) }; }).filter((q) => q.in).sort((a, b) => a.d - b.d)[0];
      if (!hit) return;
      const { c } = hit;
      if (c.wait) { pop(act, c); return; } // ちょうど動いている人は、札だけ
      c.taps = (c.taps || 0) + 1;
      go(hold(c, () => (c.taps % 2 ? transform(act, c) : jump(act, c.body))));
    });

    // 奥と手前で速さを少し変える（写真、太陽、雲）
    const deep = [[photo, 0.1], [sun, 0.14], [cloud, 0.08]];
    let raf = 0;
    addEventListener("scroll", () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = Math.max(0, scrollY) * TUNE.size;
        if (scrollY < stage.offsetTop + stage.offsetHeight + 100) deep.forEach(([el, k]) => { el.style.translate = `0 ${Math.round(y * k)}px`; });
      });
    }, { passive: true });
  };

  // =====================================================================
  // 4つのアクション：4つとも違う出来事
  // =====================================================================
  const actions = () => {
    const arts = all(".p-scene__art");
    const find = (i) => (n) => arts[i].querySelector(`.c-cut--${n}`);

    { // つたえる：メガホンから、音符がふわっと出る
      const q = find(0), fx = new Fx(arts[0], null, all("#actions-ttl .u-phrase")), who = q("tannin-offer"), horn = q("speaker");
      foot(who); horn.style.transformOrigin = "12% 60%";
      show(arts[0], (act) => inTurn(0, arts[0], act, async () => {
        await act.wait(200);
        for (let i = 0; i < 2; i++) {
          go(act.play(horn, [form(), form({ r: 3, sx: 0.95, sy: 0.95, at: 0.3 }), form({ r: -5, sx: 1.13, sy: 1.13, at: 0.55 }), form()], 1000));
          go(swing(act, who, ["arm"], [0, 3, -5, 0], 1000));
          await act.wait(480);
          const [x, y] = fx.at(horn, 0.85, 0.35), s = who.offsetHeight / 150;
          fx.add(3, (j) => ({ kind: "note", x, y, t: -j * 0.22, vx: [-4, 16, 34][j] * s, vy: [-58, -44, -30][j] * s, drag: 0.5, r: rand(-0.2, 0.2), vr: rand(-0.4, 0.4), sway: 14, s: rand(12, 15) * s, life: rand(1.3, 1.7), c: ["#ffd23f", "#f7941d", "#ffffff"][j] }));
          await act.wait(900);
        }
        await act.wait(500);
      }), { end: () => fx.close() });
    }

    { // つなぐ：先生から店へ線が伸びてつながり、店の人が顔を出して手を振る
      const q = find(1), art = arts[1], fx = new Fx(art), who = q("math-offer"), store = q("shop"), sign = q("sign"), guest = q("wave-f");
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "p-scene__link"); svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = '<path pathLength="1" /><path pathLength="1" />';
      art.append(svg);
      show(art, (act) => inTurn(1, art, act, async () => {
        await act.wait(200);
        go(swing(act, who, ["arm"], [0, 6, -9, 0], 1300));
        await act.wait(500);
        const o = art.getBoundingClientRect(), on = (el, x, y) => { const s = el.getBoundingClientRect(); return [s.left + s.width * x - o.left, s.top + s.height * y - o.top]; };
        const a = on(who, 0.93, 0.32), b = on(store, 0.3, 0.04), d = `M${a[0]} ${a[1]}C${a[0] + 24} ${a[1] - 48} ${b[0] - 56} ${b[1] - 48} ${b[0]} ${b[1]}`;
        const line = all("path", svg); line.forEach((p) => p.setAttribute("d", d));
        svg.classList.add("is-on");
        go(swing(act, sign, ["sa"], [0, 5, -4, 0], 1300, { delay: 400 })); go(swing(act, sign, ["sb"], [0, -5, 4, 0], 1300, { delay: 500 }));
        await act.play(line, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 1100, { easing: "ease-in-out" });
        fx.burst(...fx.at(store, 0.3, 0.04), 4, "heart", { v: 105, s: 8, colors: ["#e4572e", "#f7941d"] });
        const h = guest.offsetHeight;
        guest.classList.add("is-on");
        const up = act.play(guest, [{ transform: `translateY(${h * 0.62}px)`, easing: "ease-out" }, { transform: "none", offset: 0.2 }, { transform: "none", offset: 0.82, easing: "ease-in" }, { transform: `translateY(${h * 0.62}px)` }], 3600);
        go(swing(act, guest, ["hand"], [0, -13, 11, -13, 11, 0], 1800, { delay: 800 }));
        await act.wait(1500);
        go(swing(act, who, ["hand"], [0, 11, -9, 11, 0], 1500));
        await up;
        guest.classList.remove("is-on");
        await act.play(svg, [{ opacity: 1 }, { opacity: 0 }], 400);
        svg.classList.remove("is-on");
      }), { end() { fx.close(); svg.classList.remove("is-on"); guest.classList.remove("is-on"); } });
    }

    { // つくる：ボールが転がってきて、旗がゆれ、先生が手を振る
      const q = find(2), art = arts[2], fx = new Fx(art), tent = q("tent"), flags = q("flags"), who = q("farm-wave"), ball = q("ball"), brush = q("brush");
      foot(who); flags.style.transformOrigin = "0 20%";
      show(art, (act) => inTurn(2, art, act, async () => {
        await act.wait(200);
        const w = ball.offsetWidth, h = ball.offsetHeight, k = TUNE.size;
        go(swing(act, brush, ["pen"], [0, -7, 4, -7, 4, 0], 1700));
        await act.play(ball, [[0.8, 0, -90], [0.5, -0.35, -56], [0.25, 0, -28], [0.1, -0.14, -12], [0, 0, 0]].map(([x, y, r], i) => ({ transform: `translate(${x * w * k}px, ${y * h * k}px) rotate(${r * k}deg)`, easing: i % 2 ? DOWN : UP })), 1500);
        go(act.play(flags, [form(), form({ r: 2.5 }), form({ r: -2 }), form({ r: 1 }), form()], 1900));
        go(act.play(part(tent, "awn"), [0, 5, -4, 3, 0].map((r) => ({ transform: `skewX(${r * k}deg)`, easing: SOFT })), 1900));
        fx.confetti(...fx.at(tent, 0.5, 0.05), 10, 170, 0.9);
        go(swing(act, who, ["arm"], [0, -8, 6, -8, 5, 0], 1700));
        await jump(act, who, { h: HOP * 0.8 }, 760);
        await act.wait(1000);
      }), { end: () => fx.close() });
    }

    { // ささえる：書類に、ハンコがぽんと押される
      const q = find(3), fx = new Fx(arts[3]), paper = q("papers"), a = q("elder-m"), b = q("editor-write");
      foot(paper);
      show(arts[3], (act) => inTurn(3, arts[3], act, async () => {
        await act.wait(200);
        const h = paper.offsetHeight, stamp = part(paper, "stamp"), ms = 2600, k = TUNE.size;
        go(swing(act, b, ["pen"], [0, -5, 3, -5, 3, 0], 1300));
        go(act.play(paper, [form(), form({ sx: 1.13, sy: 1.13, r: -1.5, at: 0.25 }), form({ sx: 1.13, sy: 1.13, at: 0.52 }), form({ sx: 1.15, sy: 1.09, at: 0.57 }), form({ sx: 1.13, sy: 1.13, at: 0.65 }), form({ sx: 1.13, sy: 1.13, at: 0.82 }), form()], ms));
        go(act.play(part(paper, "mark"), [{ opacity: 1 }, { opacity: 0, offset: 0.15 }, { opacity: 0, offset: 0.55 }, { opacity: 1, offset: 0.551 }, { opacity: 1 }], ms));
        go(act.play(stamp, [{ translate: "0 0", easing: SOFT }, { translate: `-23.6% ${-9 - 19 * k}%`, offset: 0.3, easing: SOFT }, { translate: `-23.6% ${-9 - 21 * k}%`, offset: 0.45, easing: DOWN }, { translate: "-23.6% -9%", offset: 0.55 }, { translate: "-23.6% -9%", offset: 0.68, easing: SOFT }, { translate: `-23.6% ${-9 - 14 * k}%`, offset: 0.8, easing: SOFT }, { translate: "0 0" }], ms));
        await act.wait(ms * 0.55);
        fx.lines(...fx.at(paper, 0.6, 0.68), 0, 6.28, 8, h * 0.27, h * 0.14, "#e4572e", 5);
        await act.wait(ms * 0.45);
        go(swing(act, a, ["foot"], [0, -8, 3, -6, 0], 1200));
        await nod(act, b);
      }), { end: () => fx.close() });
    }
  };

  // =====================================================================
  // 事例：3人とも違う動き
  // =====================================================================
  const cases = () => {
    const box = all(".p-case");
    const set = (i, person, prop) => { const el = box[i], who = el.querySelector(`.c-cut--${person}`), thing = el.querySelector(`.p-case__prop`); foot(who, thing); return [el, who, thing, new Fx(el, null, all(".p-case__ttl > *, .p-case__body", el))]; };

    { // 広報紙を少し持ち上げて、2回めくる
      const [, who, paper, fx] = set(0, "editor", "newspaper");
      show(paper, async (act) => {
        await act.wait(500);
        const up = { y: -paper.offsetHeight * 0.08, sx: 1.16, sy: 1.16 };
        go(act.play(paper, [form(), form({ ...up, r: -2.5, at: 0.2 }), form({ ...up, r: 1, at: 0.75 }), form()], 3200));
        go(swing(act, who, ["arm"], [0, -7, 4, -7, 0], 3000)); go(swing(act, who, ["hand"], [0, 9, -8, 9, 0], 3000));
        await act.wait(650);
        for (let i = 0; i < 2; i++) {
          go(act.play(part(paper, "page"), [{ opacity: 1, transform: "none", easing: "ease-in" }, { opacity: 1, transform: "skewY(-12deg) scaleX(0.06)", offset: 0.5, easing: "ease-out" }, { opacity: 1, transform: "skewY(5deg) scaleX(-0.92)", offset: 0.98 }, { opacity: 0, transform: "scaleX(-0.92)" }], 800));
          await act.wait(420);
          const [x, y] = fx.at(paper, 0.5, 0.2);
          fx.add(1, () => ({ kind: "sheet", x, y, vx: i ? 40 : -40, vy: -110, g: 75, drag: 0.8, vr: rand(-1, 1), sway: 28, s: who.offsetHeight * 0.08, life: 1.7 }));
          await act.wait(680);
        }
        await act.wait(900);
      }, { end: () => fx.close() });
    }

    { // にんじんを2回引っぱって、抜けたら小さく跳ぶ
      const [, who, basket, fx] = set(1, "farm-carrot", "basket");
      show(basket, async (act) => {
        await act.wait(500);
        const ms = 2900;
        go(swing(act, who, ["arm"], [0, 30, 22, 30, 22, 30, -6, 0], ms));
        await act.play(who, [form(), form({ r: LEAN, at: 0.2 }), form({ r: -LEAN * 0.6, at: 0.36 }), form({ r: LEAN, at: 0.52 }), form({ r: -LEAN * 0.6, at: 0.66 }), form({ r: LEAN * 0.6, at: 0.76 }), form()], ms * 0.8);
        const s = who.offsetHeight / 240, [x, y] = fx.at(who, 0.85, 0.98);
        fx.add(5, () => ({ kind: "dirt", x, y, vx: rand(-60, 60) * s, vy: rand(-130, -70) * s, g: 330, s: rand(3, 5) * s, life: 0.7, c: "#b9824a" }));
        await jump(act, who);
        fx.burst(...fx.at(who, 0.9, 0.05), 4, "star", { v: 80, s: 7 * s });
        await Promise.all(["c1", "c2", "c3", "leaf"].map((n, i) => act.play(part(basket, n), [{ translate: "0 0", easing: SOFT }, { translate: `0 ${-10 * TUNE.size}%`, rotate: `${(i % 2 ? 6 : -6) * TUNE.size}deg`, offset: 0.45, easing: SOFT }, { translate: "0 0" }], 800, { delay: i * 160 })));
      }, { end: () => fx.close() });
    }

    { // 屋台に旗が張られて、先生が手で案内する
      const [el, who, tent, fx] = set(2, "nurse-offer", "tent"), flags = el.querySelector(".p-case__flags");
      flags.style.transformOrigin = "0 20%";
      show(tent, async (act) => {
        await act.wait(500);
        go(swing(act, who, ["arm"], [0, 6, -11, -8, -11, 0], 2600)); go(swing(act, who, ["hand"], [0, -6, 8, -6, 0], 2600));
        await act.wait(500);
        go(act.play(part(tent, "awn"), [0, 5, -4, 3, 0].map((r) => ({ transform: `skewX(${r * TUNE.size}deg)`, easing: SOFT })), 1900));
        flags.classList.add("is-on");
        await act.play(flags, [{ clipPath: "inset(-10% 100% -10% 0)", transform: "rotate(-4deg)", easing: SOFT }, { clipPath: "inset(-10% 0 -10% 0)", transform: "rotate(1.5deg)", offset: 0.7, easing: SOFT }, { clipPath: "inset(-10% 0 -10% 0)", transform: "none" }], 1300);
        fx.confetti(...fx.at(tent, 0.5, 0), 10, 170, 0.9);
        await nod(act, who);
      }, { end() { fx.close(); flags.classList.remove("is-on"); } });
    }
  };

  // =====================================================================
  // ほかの場所：1か所に1つ
  // =====================================================================
  const others = () => {
    const news = document.querySelector(".p-news"), cup = news.querySelector(".c-cut--trophy > .c-part"), post = cup.closest("summary"), nfx = new Fx(post, post.querySelector(".p-post__head"), [post.querySelector(".p-post__head"), news.querySelector("h2")]);
    cup.style.transformOrigin = "50% 100%";
    show(cup, async (act) => { // トロフィーが小さく跳ねて、紙吹雪が少し
      await act.wait(500);
      go(jump(act, cup, { h: 0.12, r: -4 }, 900));
      await act.wait(450);
      nfx.confetti(...nfx.at(cup, 0.5, 0.15), 9, 170, 0.8);
      await act.wait(700);
      await act.play(cup, [form(), form({ r: 3 }), form({ r: -2 }), form()], 900);
    }, { ratio: 0.9, end: () => nfx.close() });

    const about = document.querySelector(".p-about__scene"), team = ["shirt-m", "nurse", "tannin", "wave-f"].map((n) => about.querySelector(`.c-cut--${n}`));
    foot(...team);
    show(about, async (act) => { // メンバーが端から1人ずつ、あいさつする
      await act.wait(900);
      await lean(act, team[0], LEAN, 900);
      await swing(act, team[1], ["arm"], [0, 4, -22, -18, 0], 1300);
      await swing(act, team[2], ["hand"], [0, -14, 11, -14, 0], 1200);
      go(nod(act, team[3])); await swing(act, team[3], ["hand"], [0, -14, 11, -14, 0], 1200);
    }, { ratio: 0.55 });

    // 黒板の前の先生：本を少し掲げる
    const math = document.querySelector(".p-board__person");
    show(math, async (act) => {
      await act.wait(700);
      go(swing(act, math, ["arm"], [0, -6, -6, 0], 1600));
      await nod(act, math);
    });

    // ひとことの両側の小物（広い画面だけ）：順に小さく跳ねる
    const wish = document.querySelector(".p-wish"), toys = all(".c-cut", wish);
    foot(...toys);
    show(wish, async (act) => { for (const [i, el] of toys.filter((e) => e.offsetHeight).entries()) { await jump(act, el, { h: 0.12, r: i % 2 ? 5 : -5 }, 760); await act.wait(150); } }, { ratio: 0.7 });
  };

  start(hero, actions, cases, others);
})();
