// 「先生の方へ」「団体の方へ」の場面。動きの強弱は show.js の先頭の TUNE で変える（TOPと同じ設定）
(() => {
  if (!window.machimachiShow) return; // 動きを減らす設定のとき、または動かせないとき
  const { TUNE, HOP, LEAN, all, rand, shuffle, go, show, UP, DOWN, SOFT, form, jump, lean, part, swing, nod, Fx, inTurn, foot, start } = window.machimachiShow;
  const one = (sel, el = document) => el.querySelector(sel);
  const cutIn = (el) => (name) => one(`.c-cut--${name}`, el);

  // ---------- 姿の変わる人（machimachi_actor）。home＝止まっているときの姿、walk＝歩く姿 ----------
  const person = (box, home, walk) => {
    const c = { box, home, walk };
    c.suit = (name) => [...box.children].find((el) => el.classList.contains(`c-cut--${name}`));
    c.wear = (name) => { c.on = name; [...box.children].forEach((el) => el.classList.toggle("is-on", el === c.suit(name))); };
    c.cut = () => c.suit(c.on);
    c.wear(home);
    return c;
  };
  // その場で姿だけをすっと入れかえる
  const swap = async (act, c, to, ms = 240) => {
    const a = c.cut(), b = c.suit(to);
    if (a === b) return;
    const over = a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    b.classList.add("is-on");
    await act.play(over ? b : a, over ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], ms);
    c.wear(to);
  };
  // from から to（px）まで歩いて、軽く止まる。足は歩いている間だけ動かす
  const walk = async (act, c, from, to, ms, { fade = false, then = c.home } = {}) => {
    const s = to < from ? -1 : 1, at = (x) => ({ transform: `translateX(${x}px) scaleX(${s})` });
    c.wear(c.walk);
    c.box.classList.add("is-step");
    if (fade) go(act.play(c.cut(), [{ opacity: 0 }, { opacity: 1 }], 350));
    await act.play(c.box, [at(from), at(to)], ms, { easing: "cubic-bezier(0.3, 0.3, 0.5, 1)", fill: "both" });
    c.box.classList.remove("is-step");
    c.wear(then);
    c.box.style.transform = to ? `translateX(${to}px)` : "";
    c.box.getAnimations().forEach((a) => a.cancel());
    if (!to) await act.play(c.box, [form({ r: 2 * s }), form({ r: -s, at: 0.5 }), form()], 420);
  };
  const reset = (...people) => people.forEach((c) => { c.box.classList.remove("is-step"); c.box.style.transform = ""; c.wear(c.home); });
  // 出番まで隠しておく絵（is-wait）。画面の外に出たら、また隠して次に備える
  const wait = (...els) => els.forEach((el) => el.classList.add("is-wait"));
  const come = (...els) => els.forEach((el) => el.classList.remove("is-wait"));

  // =====================================================================
  // 先生の方へ
  // =====================================================================
  const teachers = {
    // 最初の画面：3人が近くから歩いてきて、あとは1人ずつ、毎回違うしぐさをする
    hero() {
      const stage = one(".p-phead__stage"), fx = new Fx(stage, one("h1", stage), all("h1, .p-phead__lead > *", stage));
      const [editor, tannin, math] = all(".p-actor", stage).map((box, i) => person(box, ...[["editor", "editor-walk"], ["tannin", "tannin-walk"], ["math", "math-walk"]][i]));
      const cast = [editor, tannin, math], trail = one(".p-phead__trail path", stage);
      const arm = (act, c, deg, ms) => swing(act, c.cut(), ["arm"], deg, ms), hand = (act, c, deg, ms) => swing(act, c.cut(), ["hand"], deg, ms);
      // 1人に2つずつ。ひと回りごとに入れかわる
      const does = [
        [editor, [
          async (act) => { // 指を立てて「ここがポイント」
            go(arm(act, editor, [0, -6, -6, -6, 0], 2000)); go(hand(act, editor, [0, -6, 5, -6, 0], 2000));
            await act.wait(700);
            fx.burst(...fx.at(editor.box, 0.95, 0.1), 4, "star", { v: 90, s: 8 });
            await act.wait(500);
            await nod(act, editor.cut());
          },
          async (act) => { // 空を見上げて、うなずく
            await swing(act, editor.cut(), ["head"], [0, -5, -5, -5, 0], 1900);
            await nod(act, editor.cut());
          },
        ]],
        [tannin, [
          async (act) => { // 出席簿を持ち上げて見せる
            await swap(act, tannin, "tannin-roll");
            go(arm(act, tannin, [0, 4, -5, -5, -5, 0], 2400));
            await hand(act, tannin, [0, 5, -4, 3, 0, 0], 2400);
            await swap(act, tannin, "tannin");
          },
          async (act) => { go(arm(act, tannin, [0, -5, 2, -5, 2, 0], 1900)); await hand(act, tannin, [0, -12, 10, -12, 10, 0], 1900); }, // 手を振る
        ]],
        [math, [
          async (act) => { // 教科書を開いて、のぞきこむ
            go(arm(act, math, [0, 5, 5, 5, 0], 2600)); go(hand(act, math, [0, -9, -7, -9, 0], 2600));
            await act.wait(400);
            await swing(act, math.cut(), ["head"], [0, 4, 2, 4, 0], 1900);
          },
          async (act) => { // 2人の方へ体を向けて、教科書を掲げる
            go(lean(act, math.box, -LEAN * 0.7, 1900));
            go(arm(act, math, [0, -7, -7, 0], 1900));
            await nod(act, math.cut());
            await act.wait(700);
          },
        ]],
      ];
      let entered = false, round = 0;
      const ready = () => { reset(...cast); if (!entered) cast.forEach((c) => c.wear("")); }; // 登場までは隠しておく（立ち姿が一瞬見えないように）
      ready();
      show(stage, async (act) => {
        if (!entered) {
          await act.wait(350);
          for (const [i, [c, from, ms]] of [[editor, -0.7, 1400], [math, 0.55, 1300], [tannin, -0.6, 1400]].entries()) {
            const job = walk(act, c, c.box.offsetWidth * from, 0, ms, { fade: true });
            if (i < 2) { go(job); await act.wait(1150); } else await job;
          }
          entered = true;
        }
        await act.rest(1000);
        for (; ; round++) {
          for (const [, acts] of shuffle(does)) {
            await acts[round % 2](act);
            await act.rest(rand(1100, 2000));
          }
          // 街へ続く道の線が、もう一度すうっと引かれる
          await act.play(trail, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 2600, { easing: "ease-in-out" });
          await act.rest(rand(2200, 3200));
        }
      }, { ratio: 0.35, end() { fx.close(); ready(); } });
    },

    // 制度の図：書類が自治体へ届いて許可が出る → スキルが地域へ → 対価が戻る。札の順に、1つずつ
    relation() {
      const map = one(".p-relation__map"), q = cutIn(map), farm = q("farm-wave"), nurse = q("nurse"), store = q("shop"), hall = q("cityhall"), tree = q("tree");
      const [left, right, ok] = ["left", "right", "ok"].map((n) => one(`.p-relation__${n}`, map)), fx = new Fx(map, map.firstElementChild, all("h3, li", map));
      const item = document.createElement("span");
      item.className = "p-relation__item is-extra"; item.setAttribute("aria-hidden", "true");
      map.append(item);
      const paper = (mark) => `<path fill="#fff" d="M6 3h21l8 8v30H6z"/><path fill="none" d="M27 3v8h8M12 18h16M12 25h16"/>${mark ? '<circle cx="27" cy="34" r="6" fill="#fff" stroke="#e4572e"/><path d="M24 34h6M27 31v6" stroke="#e4572e"/>' : ""}`;
      const DRAW = { paper: paper(false), pass: paper(true), skill: '<path fill="#ffd23f" d="M21 3l5.6 11.6 12.6 1.8-9.2 8.9 2.2 12.7L21 32l-11.2 6 2.2-12.7L2.800 16.400l12.600-1.800z"/>', coin: '<circle cx="21" cy="22" r="17" fill="#ffd23f"/><circle cx="21" cy="22" r="10" fill="none"/>' };
      // a の絵から b の絵へ渡る。via の札があれば、その下をくぐる（狭い画面では、文字の列にかからないよう札の左端を通る）
      const carry = async (act, kind, a, b, ms, via) => {
        const o = map.getBoundingClientRect(), at = ([el, x, y]) => { const r = el.getBoundingClientRect(); return [r.left + r.width * x - o.left, r.top + r.height * y - o.top]; };
        item.innerHTML = `<svg viewBox="0 0 42 44" fill="none" stroke="#16324f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${DRAW[kind]}</svg>`;
        item.classList.add("is-on");
        const s = at(a), e = at(b), w = item.offsetWidth / 2, h = item.offsetHeight / 2;
        const wide = innerWidth >= 1000, m = via ? (wide ? at([via, 0.5, 0.5]) : [Math.max((s[0] + e[0]) / 2, at([via, 0, 0])[0] + 14), at([via, 0, 0.5])[1]]) : [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2 - (wide ? 40 : 0)];
        const c = m.map((v, i) => 2 * v - (s[i] + e[i]) / 2), on = (t, i) => (1 - t) ** 2 * s[i] + 2 * t * (1 - t) * c[i] + t * t * e[i];
        await act.play(item, Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { transform: `translate(${on(t, 0) - w}px, ${on(t, 1) - h}px) scale(${Math.min(1, 0.4 + Math.min(t, 1 - t) * 6)})` }; }), ms, { easing: "ease-in-out", fill: "both" });
        item.classList.remove("is-on");
        item.getAnimations().forEach((x) => x.cancel());
      };
      // 札が軽く持ち上がり、矢印がその向きへ動く
      const sign = (act, el, side) => {
        const wide = innerWidth >= 1000, d = (n) => ({ translate: wide ? `${n * side}px 0` : `0 ${n * (el === right ? 1 : -1)}px`, easing: SOFT });
        go(act.play(el, [form(), form({ sx: 1.08, sy: 1.08, at: 0.25 }), form({ sx: 1.08, sy: 1.08, at: 0.7 }), form()], 1500));
        return go(act.play(el, [d(0), d(5), d(0), d(5), d(0)], 1500, { pseudoElement: "::before" }));
      };
      const tall = () => map.offsetHeight > innerHeight * 0.75;
      show(map, async (act) => {
        await act.wait(700);
        go(nod(act, nurse));
        await carry(act, "paper", [nurse, 0.4, 0.62], [hall, 0.5, 0.62], 1500);
        go(act.play(part(hall, "flag"), [0, 7, -6, 5, 0].map((r) => ({ transform: `skewY(${r * TUNE.size}deg)`, easing: SOFT })), 1500));
        await act.wait(900);
        sign(act, ok, -1);
        await act.wait(300);
        await carry(act, "pass", [hall, 0.5, 0.62], [nurse, 0.4, 0.62], 1500, ok);
        await swing(act, nurse, ["arm"], [0, -7, 4, 0], 1000);
        await act.rest(700);
        sign(act, left, -1);
        go(swing(act, farm, ["hand"], [0, -13, 11, -13, 0], 1500));
        await act.wait(300);
        await carry(act, "skill", [farm, 0.88, 0.24], [store, 0.5, 0.45], 1500, left);
        go(act.play(part(store, "awn"), [0, 5, -4, 3, 0].map((r) => ({ transform: `skewX(${r * TUNE.size}deg)`, easing: SOFT })), 1700));
        go(swing(act, tree, ["crown"], [0, 2, -2, 0], 1700));
        await act.wait(1000);
        sign(act, right, 1);
        await act.wait(300);
        await carry(act, "coin", [store, 0.75, 0.6], [farm, 0.55, 0.42], 1500, right);
        fx.burst(...fx.at(farm, 0.5, 0.02), 4, "heart", { v: 80, s: 7, colors: ["#e4572e", "#f7941d"] });
        await nod(act, farm);
      }, { ratio: tall() ? 0.55 : 0.75, end() { fx.close(); item.classList.remove("is-on"); } });
    },

    // 2.9倍：座っている先生が顔を上げて、軽く手を上げる
    happy() {
      const box = one(".p-happy__person"), c = person(box, "farm-sit", "");
      show(box, async (act) => {
        await act.wait(700);
        await swing(act, c.cut(), ["head"], [0, 5, 4, -3, 0], 1500);
        await swap(act, c, "farm-sit-wave");
        go(swing(act, c.cut(), ["arm"], [0, -4, 2, -4, 0], 1900));
        await swing(act, c.cut(), ["hand"], [0, -11, 9, -11, 0], 1900);
        await act.wait(300);
        await swap(act, c, "farm-sit");
        await nod(act, c.cut());
      }, { ratio: 0.7, end: () => reset(c) });
    },

    // できること：4つとも違う道具が働く
    support() {
      const arts = all(".p-support__art");
      { // 書類を書きあげて、ハンコを押す
        const q = cutIn(arts[0]), fx = new Fx(arts[0]), paper = q("papers"), who = q("editor-write");
        foot(paper);
        show(arts[0], (act) => inTurn(0, arts[0], act, async () => {
          await act.wait(200);
          go(swing(act, who, ["head"], [0, 3, 3, 0], 1500));
          await swing(act, who, ["pen"], [0, -5, 3, -5, 3, 0], 1500);
          const ms = 2000, k = TUNE.size, stamp = part(paper, "stamp");
          go(act.play(part(paper, "mark"), [{ opacity: 1 }, { opacity: 0, offset: 0.12 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.501 }, { opacity: 1 }], ms));
          go(act.play(stamp, [{ translate: "0 0", easing: SOFT }, { translate: `-23.6% ${-9 - 17 * k}%`, offset: 0.28, easing: SOFT }, { translate: `-23.6% ${-9 - 19 * k}%`, offset: 0.4, easing: DOWN }, { translate: "-23.6% -9%", offset: 0.5 }, { translate: "-23.6% -9%", offset: 0.66, easing: SOFT }, { translate: `-23.6% ${-9 - 13 * k}%`, offset: 0.78, easing: SOFT }, { translate: "0 0" }], ms));
          await act.wait(ms * 0.5);
          go(act.play(paper, [form(), form({ r: -1.5, sx: 1.02, sy: 0.98 }), form({ r: 0.6 }), form()], 420));
          const h = paper.offsetHeight;
          fx.lines(...fx.at(paper, 0.55, 0.72), 0, 6.28, 7, h * 0.17, h * 0.11, "#e4572e", 4);
          await act.wait(ms * 0.5);
          await nod(act, who);
        }), { end: () => fx.close() });
      }
      { // 標識の板がくるりと向きを変えて、行き先を示す
        const q = cutIn(arts[1]), fx = new Fx(arts[1]), post = q("sign"), house = q("house1");
        const flip = (act, n, ms) => act.play(part(post, n), [{ scale: "1 1", easing: "ease-in" }, { scale: "0.08 1", offset: 0.25, easing: "ease-out" }, { scale: "-1 1", offset: 0.5 }, { scale: "-1 1", offset: 0.62, easing: "ease-in" }, { scale: "0.08 1", offset: 0.8, easing: "ease-out" }, { scale: "1 1" }], ms);
        show(arts[1], (act) => inTurn(1, arts[1], act, async () => {
          await act.wait(200);
          await flip(act, "sb", 1700);
          await flip(act, "sa", 1700);
          await swing(act, post, ["sa"], [0, 3, -2, 0], 700);
          fx.burst(...fx.at(house, 0.5, 0.02), 4, "star", { v: 80, s: 7 });
          await act.wait(800);
        }), { end: () => fx.close() });
      }
      { // 筆 → 音符 → ボール → はさみ
        const q = cutIn(arts[2]), fx = new Fx(arts[2]), brush = q("brush"), note = q("note"), ball = q("ball"), craft = q("craft");
        foot(note);
        show(arts[2], (act) => inTurn(2, arts[2], act, async () => {
          await act.wait(200);
          await swing(act, brush, ["pen"], [0, -7, 4, -7, 4, 0], 1500);
          go(act.play(note, [form(), form({ r: 5 }), form({ r: -5 }), form({ r: 3 }), form()], 1100));
          const s = note.offsetHeight / 60, [x, y] = fx.at(note, 0.6, 0.05);
          fx.add(2, (j) => ({ kind: "note", x, y, t: -j * 0.3, vx: [8, 24][j] * s, vy: -34 * s, drag: 0.5, vr: rand(-0.4, 0.4), sway: 10, s: 9 * s, life: 1.2, c: ["#ffd23f", "#f7941d"][j] }));
          await act.wait(1100);
          const w = ball.offsetWidth * 0.18 * TUNE.size;
          await act.play(ball, [0, -w, w * 0.6, 0].map((d) => ({ transform: `translateX(${d}px) rotate(${(d / ball.offsetWidth) * 230}deg)`, easing: SOFT })), 1500);
          const snip = [0, 12, 0, 12, 0];
          go(swing(act, craft, ["ba"], snip.map((d) => -d), 1100));
          await swing(act, craft, ["bb"], snip, 1100);
        }), { end: () => fx.close() });
      }
      { // スマホに知らせが届いて、先生が気づく
        const art = arts[3], q = cutIn(art), tel = q("phone"), who = q("tannin-phone"), badge = document.createElement("span");
        badge.className = "p-support__badge is-extra"; badge.setAttribute("aria-hidden", "true");
        badge.innerHTML = '<svg viewBox="0 0 64 54" stroke="#16324f" stroke-width="4" stroke-linejoin="round"><path fill="#fff" d="M8 4h48q6 0 6 6v24q0 6-6 6H28L16 51V40H8q-6 0-6-6V10q0-6 6-6z"/><g fill="#f7941d" stroke="none"><circle cx="18" cy="22" r="4.5"/><circle cx="32" cy="22" r="4.5"/><circle cx="46" cy="22" r="4.5"/></g></svg>';
        art.append(badge);
        foot(tel);
        show(art, (act) => inTurn(3, art, act, async () => {
          await act.wait(200);
          go(act.play(tel, [0, -3, 3, -3, 3, -1.5, 0].map((r) => form({ r })), 640));
          await act.wait(350);
          badge.classList.add("is-on");
          await act.play(badge, [{ opacity: 0, transform: "scale(0.5)", easing: UP }, { opacity: 1, transform: "scale(1.06)", offset: 0.7, easing: SOFT }, { opacity: 1, transform: "none" }], 420);
          await act.play(all("circle", badge), [{ translate: "0 0", easing: SOFT }, { translate: "0 -4px", easing: SOFT }, { translate: "0 0" }], 500);
          go(swing(act, who, ["arm"], [0, -5, -4, -5, 0], 2000));
          await act.wait(400);
          await nod(act, who);
          await act.wait(900);
          await act.play(badge, [{ opacity: 1 }, { opacity: 0 }], 350);
          badge.classList.remove("is-on");
        }), { end: () => badge.classList.remove("is-on") });
      }
    },

    // 事例：TOPとは違う見せ方で、3人とも別の動き
    cases() {
      const box = all(".p-case");
      const set = (i, a, b) => { const el = box[i], who = one(`.c-cut--${a}`, el), thing = one(`.c-cut--${b}`, el); foot(who, thing); return [who, thing, new Fx(el, null, all(".p-case__ttl > *, .p-case__body", el))]; };
      { // 広報紙を、背中の後ろから出して見せる
        const [who, paper, fx] = set(0, "editor", "newspaper");
        show(paper, async (act) => {
          await act.wait(600);
          const x = -paper.offsetWidth * 0.75;
          go(nod(act, who));
          await act.play(paper, [{ transform: "none", easing: SOFT }, { transform: `translateX(${x}px) rotate(-6deg)`, offset: 0.36 }, { transform: `translateX(${x}px) rotate(-6deg)`, offset: 0.5, easing: UP }, { transform: "translateX(0) rotate(2deg)", offset: 0.88, easing: SOFT }, { transform: "none" }], 2600);
          go(swing(act, who, ["arm"], [0, -6, -6, 0], 1500));
          fx.burst(...fx.at(paper, 0.8, 0.02), 4, "star", { v: 80, s: 8 });
          await act.play(part(paper, "page"), [{ opacity: 1, transform: "none", easing: "ease-in" }, { opacity: 1, transform: "skewY(-10deg) scaleX(0.06)", offset: 0.5, easing: "ease-out" }, { opacity: 1, transform: "skewY(4deg) scaleX(-0.92)", offset: 0.98 }, { opacity: 0, transform: "scaleX(-0.92)" }], 1000);
        }, { end: () => fx.close() });
      }
      { // かごの野菜を確かめてから、にんじんを高く見せる
        const [who, basket, fx] = set(1, "farm-carrot", "basket");
        show(basket, async (act) => {
          await act.wait(600);
          go(swing(act, who, ["head"], [0, 5, 4, 5, 0], 2000));
          await Promise.all(["c1", "c2", "c3", "leaf"].map((n, i) => act.play(part(basket, n), [{ translate: "0 0", easing: SOFT }, { translate: `0 ${-11 * TUNE.size}%`, rotate: `${(i % 2 ? 5 : -5) * TUNE.size}deg`, offset: 0.45, easing: SOFT }, { translate: "0 0" }], 800, { delay: i * 330 })));
          go(swing(act, who, ["arm"], [0, -9, -8, -9, 0], 2200)); go(swing(act, who, ["hand"], [0, 6, -5, 6, 0], 2200));
          await act.wait(600);
          fx.lines(...fx.at(who, 0.9, 0.06), -2.7, -0.4, 4, who.offsetHeight * 0.1, who.offsetHeight * 0.07, "#ffd23f", 6);
          await act.wait(1600);
        }, { end: () => fx.close() });
      }
      { // 屋台から「健康」のハートが上がり、先生がおじぎする
        const [who, tent, fx] = set(2, "nurse-offer", "tent");
        show(tent, async (act) => {
          await act.wait(600);
          go(act.play(part(tent, "awn"), [0, 5, -4, 3, 0].map((r) => ({ transform: `skewX(${r * TUNE.size}deg)`, easing: SOFT })), 1900));
          const [x, y] = fx.at(tent, 0.5, 0.02), s = tent.offsetHeight / 90;
          fx.add(3, (i) => ({ kind: "heart", x: x + [-18, 4, 22][i] * s, y, t: -i * 0.45, vy: -36 * s, vx: [-6, 0, 6][i] * s, drag: 0.4, sway: 10, s: 11 * Math.min(1.6, s), life: 1.7, c: ["#ffffff", "#ffd23f", "#ffffff"][i] }));
          await act.wait(1300);
          go(swing(act, who, ["arm"], [0, 5, -7, -7, 0], 1700));
          await nod(act, who);
        }, { end: () => fx.close() });
      }
    },

    // 相談の流れ：1→4 の順に進み、最後に先生が数歩踏み出す
    flow() {
      const li = all(".p-flow__list > li"), art = li.map((el) => one(".p-flow__art", el)), way = one(".p-flow__way"), fx = new Fx(art[2].parentElement, null, [li[2].lastElementChild]);
      const num = (act, i) => go(act.play(one("h3", li[i]), [{ transform: "none", easing: SOFT }, { transform: `scale(${1 + 0.14 * TUNE.size})`, offset: 0.4, easing: SOFT }, { transform: "none" }], 700, { pseudoElement: "::before" }));
      const c = person(art[3], "editor-walk", "editor-walk"), step = () => Math.min(li[3].offsetWidth * 0.09, art[3].offsetWidth * 0.55);
      foot(art[0], art[2]);
      const ready = () => { reset(c); c.box.style.transform = `translateX(${-step()}px)`; }; // 数歩手前で待つ
      const does = [
        async (act) => { await act.play(art[0], [0, -3, 3, -3, 3, -1.5, 0].map((r) => form({ r })), 700); await act.wait(500); },
        async (act) => { go(swing(act, art[1], ["sa"], [0, 5, -4, 2, 0], 1500)); await act.wait(250); await swing(act, art[1], ["sb"], [0, -5, 4, -2, 0], 1500); },
        async (act) => { // 書類を軽く持ち上げて、確かめた印が付く
          const h = art[2].offsetHeight;
          go(act.play(part(art[2], "mark"), [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }], 1500));
          go(act.play(art[2], [form(), form({ r: -2.5, at: 0.3 }), form({ r: 1.5, at: 0.62 }), form()], 1500));
          await act.wait(880);
          fx.lines(...fx.at(art[2], 0.55, 0.72), 0, 6.28, 7, h * 0.15, h * 0.09, "#e4572e", 4);
          await act.wait(900);
        },
        async (act) => { // 踏み出す
          const x = step();
          await nod(act, c.cut());
          await walk(act, c, -x, x * 0.7, 1800);
          await nod(act, c.cut());
        },
      ];
      ready();
      addEventListener("resize", () => { if (!c.moved) ready(); });
      li.forEach((el, i) => show(art[i], (act) => inTurn(i, way, act, async () => { await act.wait(i ? 150 : 700); num(act, i); if (i === 3) c.moved = true; await does[i](act); }), { ratio: 0.7, end() { if (i === 2) fx.close(); if (i === 3) { c.moved = false; ready(); } } }));
    },

    // よくあるご質問：考えている先生が、質問を開くとうなずく
    faq() {
      const who = one(".p-faq__person");
      let now = null, nods = false;
      foot(who);
      show(who, async (act) => {
        now = act;
        await act.wait(900);
        if (!nods) await swing(act, who, ["head"], [0, 4, 4, 3, 0], 2200); // 首をかしげて考える
      }, { ratio: 0.6, end() { now = null; } });
      all(".p-faq details").forEach((el) => el.addEventListener("toggle", () => {
        if (!el.open || !now || !now.live || nods) return;
        nods = true;
        const act = now;
        go((async () => {
          try { await swing(act, who, ["head"], [0, -4, -4, 0], 700); go(lean(act, who, LEAN * 0.4, 1300)); await nod(act, who); await nod(act, who); } finally { nods = false; }
        })());
      }));
    },
  };

  // =====================================================================
  // 団体の方へ
  // =====================================================================
  const partners = {
    // 最初の画面：地域の人と先生が、順にあいさつする（スマホは2人、広い画面では先生が歩いてくる）
    hero() {
      const stage = one(".p-phead__stage"), q = cutIn(stage), fx = new Fx(stage, one("h1", stage), all("h1, .p-phead__lead > *", stage));
      const man = q("shirt-m"), woman = q("wave-f"), flags = q("flags"), nurse = person(one(".p-actor", stage), "nurse-offer", "nurse-walk");
      foot(man, woman); flags.style.transformOrigin = "50% 0";
      const pc = () => nurse.box.offsetHeight > 0;
      const bow = async (act) => { go(act.play(man, [form(), form({ r: LEAN * 1.3, at: 0.35 }), form({ r: LEAN * 1.3, at: 0.6 }), form()], 1500)); await swing(act, man, ["head"], [0, 5, 5, 0], 1500); };
      const wave = (act, n = 1) => { go(swing(act, woman, ["head"], [0, -3, -3, 0], 1900)); return swing(act, woman, ["hand"], n ? [0, -14, 11, -14, 11, 0] : [0, -10, 8, 0], 1900); };
      const guide = async (act) => { go(swing(act, nurse.cut(), ["arm"], [0, 5, -9, -8, 0], 2000)); await swing(act, nurse.cut(), ["hand"], [0, -6, 8, -6, 0], 2000); };
      const does = [
        async (act) => { // 2人が顔を見合わせて、ハートが上がる
          await swing(act, man, ["head"], [0, 4, 4, 0], 1300);
          await swing(act, woman, ["head"], [0, -5, -5, 0], 1300);
          fx.burst(...fx.at(woman, 0.2, 0.02), 3, "heart", { v: 80, s: 8, colors: ["#e4572e", "#f7941d"] });
          await act.wait(900);
        },
        (act) => act.play(flags, [form(), form({ r: 1.6 }), form({ r: -1.4 }), form({ r: 0.8 }), form()], 2400), // 旗がゆれる
        async (act) => { await wave(act, 0); await act.wait(200); await bow(act); },
        async (act) => { if (!pc()) return bow(act); await guide(act); await nod(act, nurse.cut()); },
      ];
      let entered = false;
      const ready = () => { reset(nurse); if (!entered) nurse.wear(""); };
      ready();
      show(stage, async (act) => {
        await act.wait(900);
        if (!entered) {
          await bow(act);
          await act.wait(200);
          await wave(act);
          if (pc()) { await walk(act, nurse, nurse.box.offsetWidth * 0.55, 0, 1500, { fade: true }); await guide(act); } else nurse.wear("nurse-offer");
          entered = true;
        }
        await act.rest(1400);
        for (;;) for (const fn of shuffle(does)) { await fn(act); await act.rest(rand(1500, 2600)); }
      }, { ratio: 0.35, end() { fx.close(); ready(); } });
    },

    // 連携でできること
    together() {
      const arts = all(".p-together__art");
      { // 先生が店へ歩いて行き、出てきた人と手を振り合う
        const art = arts[0], q = cutIn(art), elder = q("math-offer"), store = q("shop"), guest = q("wave-f"), c = person(one(".p-actor", art), "editor-walk", "editor-walk");
        const ready = () => { reset(c); c.box.style.transform = `translateX(${-c.box.offsetWidth * 0.3}px)`; guest.classList.remove("is-on"); };
        ready();
        show(art, (act) => inTurn(0, art, act, async () => {
          await act.wait(300);
          await swing(act, elder, ["hand"], [0, 8, -7, 8, 0], 1300); // いってらっしゃい
          await walk(act, c, -c.box.offsetWidth * 0.3, 0, 1700);
          await swap(act, c, "editor");
          const x = -guest.offsetWidth * 1.3;
          guest.classList.add("is-on");
          go(act.play(part(store, "awn"), [0, 4, -3, 0].map((r) => ({ transform: `skewX(${r * TUNE.size}deg)`, easing: SOFT })), 1300));
          await act.play(guest, [{ transform: `translateX(${x}px)` }, { transform: "none" }], 1300, { easing: "ease-out" });
          go(swing(act, guest, ["hand"], [0, -13, 11, -13, 11, 0], 1900));
          await act.wait(700);
          go(swing(act, c.cut(), ["arm"], [0, -6, 3, -6, 0], 1700));
          await swing(act, c.cut(), ["hand"], [0, -12, 10, -12, 0], 1700);
          await act.wait(700);
          await act.play(guest, [{ transform: "none" }, { transform: `translateX(${x}px)` }], 1300, { easing: "ease-in" });
          guest.classList.remove("is-on");
          await swap(act, c, "editor-walk");
        }), { end: ready });
      }
      { // 屋台の準備：旗を張る → 板を運び込む → 先生が「準備できました」
        const art = arts[1], q = cutIn(art), flags = q("flags"), tent = q("tent"), board = q("board"), who = q("tannin"), fx = new Fx(art);
        flags.style.transformOrigin = "0 20%"; foot(board, who);
        const ready = () => { wait(flags, board); fx.close(); };
        ready();
        show(art, (act) => inTurn(1, art, act, async () => {
          await act.wait(300);
          await act.play(part(tent, "awn"), [0, 5, -4, 3, 0].map((r) => ({ transform: `skewX(${r * TUNE.size}deg)`, easing: SOFT })), 1100);
          come(flags);
          go(swing(act, who, ["head"], [0, -5, -5, 0], 1700));
          await act.play(flags, [{ clipPath: "inset(-10% 100% -10% 0)", transform: "rotate(-3deg)", easing: SOFT }, { clipPath: "inset(-10% 0 -10% 0)", transform: "rotate(1.5deg)", offset: 0.75, easing: SOFT }, { clipPath: "inset(-10% 0 -10% 0)", transform: "none" }], 1500);
          come(board);
          await act.play(board, [{ transform: `translateX(${board.offsetWidth * 1.3}px) rotate(5deg)`, easing: UP }, { transform: "translateX(0) rotate(-2.5deg)", offset: 0.8, easing: SOFT }, { transform: "none" }], 1300);
          fx.burst(...fx.at(board, 0.4, 0.02), 4, "star", { v: 80, s: 7, colors: ["#ffffff", "#f7941d"] });
          go(swing(act, who, ["arm"], [0, -5, 2, -5, 0], 1600));
          await swing(act, who, ["hand"], [0, -12, 10, -12, 0], 1600);
        }), { end: ready });
      }
    },

    // コーンホール体験会：写真の上の黄色い線に沿って袋が飛び、板をすべって穴に入る。
    // スマホでは先生の絵がないので、画面の右の外から飛んでくる
    cornhole() {
      const stage = one(".p-events__stage"), bag = one(".p-events__bag"), line = one(".p-events__toss"), curve = one("path", line), ttl = one(".p-events__ttl");
      const fx = new Fx(stage, ttl, all(".p-events__ttl, .c-imgnote", stage)), c = person(one(".p-events__person"), "farm-throw", "");
      const pc = () => c.box.offsetHeight > 0;
      // 袋のもとの位置から見た、動く先（画面の幅と高さに対する割合。写真の板の穴に合わせてある）
      const aim = () => {
        const W = stage.clientWidth, H = stage.clientHeight, x = bag.offsetLeft + bag.offsetWidth / 2, y = bag.offsetTop + bag.offsetHeight / 2, to = pc() ? [-0.226, -0.09] : [-0.343, 0.005];
        const box = [line.getBoundingClientRect(), stage.getBoundingClientRect()], left = box[0].left - box[1].left, top = box[0].top - box[1].top, all = curve.getTotalLength();
        const way = Array.from({ length: 25 }, (_, i) => { const p = curve.getPointAtLength((all * i) / 24); return [left + (p.x / 600) * box[0].width - x, top + (p.y / 300) * box[0].height - y]; });
        if (!pc()) way.unshift([way[0][0] + W * 0.03 + bag.offsetWidth, way[0][1] + H * 0.12]);
        return { way, hole: [W * to[0], H * to[1]] };
      };
      const slide = (act, pts, ms, r0, r1, easing = "linear", s1 = 1) => {
        const n = pts.length - 1;
        return act.play(bag, pts.map(([x, y], i) => ({ transform: `translate(${x}px, ${y}px) rotate(${r0 + ((r1 - r0) * i) / n}deg) scale(${1 + ((s1 - 1) * i) / n})` })), ms, { easing, fill: "both" });
      };
      const clear = () => { bag.classList.remove("is-on"); bag.getAnimations().forEach((a) => a.cancel()); };
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const wind = async (act) => { // 腕を引いて、投げる
        go(act.play(part(c.cut(), "arm"), [{ rotate: "0deg", easing: SOFT }, { rotate: "-78deg", offset: 0.42, easing: SOFT }, { rotate: "-82deg", offset: 0.54, easing: "ease-in" }, { rotate: "8deg", offset: 0.68, easing: UP }, { rotate: "12deg", offset: 0.8, easing: SOFT }, { rotate: "0deg" }], 2000));
        go(act.play(c.box, [form(), form({ r: LEAN, at: 0.45 }), form({ r: LEAN, at: 0.54, ease: "ease-in" }), form({ r: -LEAN, at: 0.7 }), form({ r: -LEAN * 0.7, at: 0.84 }), form()], 2000));
        await act.wait(1290);
      };
      const toss = async (act, how) => {
        if (pc()) await wind(act);
        const { way, hole } = aim(), end = way[way.length - 1], ms = 1150 + stage.clientWidth * 0.3;
        bag.classList.add("is-on");
        if (how === "short") { // 手前に落ちて止まる。首をかしげて、もう一度
          const near = way.slice(0, Math.round(way.length * 0.78)), stop = pc() ? [stage.clientWidth * -0.1, stage.clientHeight * 0.16] : [stage.clientWidth * -0.1, stage.clientHeight * 0.18];
          await slide(act, near, ms * 0.8, 0, 130);
          await slide(act, [near[near.length - 1], mix(near[near.length - 1], stop, 0.6), stop], 480, 130, 165, "ease-in");
          await slide(act, [stop, mix(stop, hole, 0.12)], 500, 165, 170, "ease-out");
          if (pc()) go(nod(act, c.cut()));
          await act.wait(900);
          await act.play(bag, [{ opacity: 1 }, { opacity: 0 }], 350);
          clear();
          await act.rest(1100);
          return toss(act, "in");
        }
        await slide(act, way, ms, 0, 170);
        if (how === "edge") { // 穴のふちで、いったん止まる
          const lip = mix(end, hole, 0.62);
          await slide(act, [end, lip], 750, 170, 178, "ease-out");
          await slide(act, [lip, lip], 650, 178, 178);
          await slide(act, [lip, hole], 420, 178, 188, "ease-in", 0.8);
        } else await slide(act, [end, hole], 700, 170, 186, "ease-out", 0.8);
        await act.play(bag, [{ opacity: 1, transform: `translate(${hole[0]}px, ${hole[1]}px) rotate(186deg) scale(0.8)` }, { opacity: 0, transform: `translate(${hole[0]}px, ${hole[1] + bag.offsetHeight * 0.18}px) rotate(190deg) scale(0.35)` }], 260, { easing: "ease-in" });
        clear();
        const x = bag.offsetLeft + bag.offsetWidth / 2 + hole[0], y = bag.offsetTop + bag.offsetHeight / 2 + hole[1], big = pc();
        fx.open();
        fx.confetti(x, y, big ? 18 : 12, big ? 330 : 210, big ? 1.2 : 0.9);
        if (big) { // 手を上げて、小さく1回跳ぶ
          await swap(act, c, "farm-cheer", 160);
          await jump(act, c.box, { h: HOP * 0.8 });
          await act.wait(500);
          await swap(act, c, "farm-throw");
        }
      };
      let round = 0;
      show(stage, async (act) => {
        await act.wait(700);
        for (; ; round++) {
          await toss(act, ["in", "short", "edge"][round % 3]);
          await act.rest(rand(3800, 5200));
        }
      }, { ratio: 0.55, end() { clear(); fx.close(); reset(c); } });
    },

    // イベントの例2つ
    events() {
      const arts = all(".p-events__art");
      { // ボールが転がり、はさみ、筆、音符へと順に伝わる
        const q = cutIn(arts[0]), ball = q("ball"), craft = q("craft"), brush = q("brush"), note = q("note"), fx = new Fx(arts[0]);
        foot(note, craft);
        show(arts[0], (act) => inTurn(0, arts[0], act, async () => {
          await act.wait(300);
          const w = ball.offsetWidth, d = w * 0.3 * TUNE.size;
          await act.play(ball, [0, d, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${(x / w) * 230}deg)`, easing: SOFT })), 1500);
          go(act.play(craft, [form(), form({ r: 4 }), form({ r: -3 }), form()], 1200));
          go(swing(act, craft, ["ba"], [0, -12, 0, -12, 0], 1200));
          await swing(act, craft, ["bb"], [0, 12, 0, 12, 0], 1200);
          await swing(act, brush, ["pen"], [0, -7, 4, -7, 4, 0], 1600);
          const s = note.offsetHeight / 74, [x, y] = fx.at(note, 0.5, 0.05);
          fx.add(3, (j) => ({ kind: "note", x, y, t: -j * 0.28, vx: [-14, 2, 12][j] * s, vy: -34 * s, drag: 0.5, vr: rand(-0.4, 0.4), sway: 10, s: 10 * s, life: 1.3, c: ["#ffd23f", "#f7941d", "#8cc6ee"][j] }));
          await jump(act, note, { h: 0.1, r: -4 }, 900);
          await act.wait(600);
        }), { ratio: 0.6, end: () => fx.close() });
      }
      { // 先生と参加者が、ゆっくり顔を見合わせてうなずく（はしゃいだ動きは付けない）
        const q = cutIn(arts[1]), teacher = q("math-think"), guest = q("sit-m");
        show(arts[1], (act) => inTurn(1, arts[1], act, async () => {
          await act.wait(600);
          go(swing(act, teacher, ["head"], [0, -3, -3, -3, 0], 3600));
          await act.wait(1100);
          await swing(act, guest, ["head"], [0, -4, -4, 0], 2600);
          await act.wait(300);
          await swing(act, teacher, ["head"], [0, 3, 0], 1700);
          await swing(act, guest, ["head"], [0, 3, 0], 1700);
        }), { ratio: 0.6 });
      }
    },

    // 貸出：袋が1つずつ並ぶ
    rental() {
      const kit = one(".p-kit"), svg = one("svg", kit), bags = all(".p-kit__bag", kit);
      const ready = () => wait(...bags);
      ready();
      show(svg, async (act) => {
        await act.wait(400);
        await Promise.all(bags.map(async (bag, i) => {
          await act.wait(i * 230);
          come(bag);
          await act.play(bag, [{ opacity: 0, transform: `translate(${-14 * TUNE.size}px, ${-26 * TUNE.size}px) rotate(${-8 * TUNE.size}deg)`, easing: DOWN }, { opacity: 1, transform: `translate(0, 0) rotate(${2 * TUNE.size}deg)`, offset: 0.75, easing: SOFT }, { opacity: 1, transform: "none" }], 460);
        }));
      }, { ratio: 0.4, end: ready });
    },

    // 学校現場で起きていること：病気休職や教員不足の数字を載せた場所なので、動きは付けない

    // 寄付：コインがびんに入り、先生が軽くおじぎする
    donate() {
      const art = one(".p-donate__art"), q = cutIn(art), elder = q("elder-m"), jar = q("jar"), who = q("editor"), fx = new Fx(art);
      foot(who);
      show(art, async (act) => {
        await act.wait(600);
        go(swing(act, elder, ["head"], [0, 4, 4, 0], 1500));
        const coin = part(jar, "coin"), h = jar.offsetHeight, k = TUNE.size;
        await act.play(coin, [{ translate: "0 0", easing: UP }, { translate: `0 ${-6 * k}%`, offset: 0.4, easing: DOWN }, { opacity: 1, translate: "0 24%", offset: 0.92 }, { opacity: 0, translate: "0 26%" }], 1100, { fill: "both" });
        fx.lines(...fx.at(jar, 0.5, 0.2), -2.5, -0.64, 4, h * 0.14, h * 0.09, "#f7941d", 4);
        go(act.play(who, [form(), form({ r: -LEAN, at: 0.35 }), form({ r: -LEAN, at: 0.62 }), form()], 1900));
        await swing(act, who, ["head"], [0, 5, 5, 0], 1900); // 軽くおじぎ
        coin.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        // 次のコインが、座っている人の手もとからゆっくり届く
        const dx = elder.offsetLeft + elder.offsetWidth * 0.62 - jar.offsetLeft - jar.offsetWidth / 2, dy = h * 0.3;
        go(swing(act, elder, ["foot"], [0, -6, 2, 0], 1300));
        await act.play(coin, Array.from({ length: 13 }, (_, i) => { const t = i / 12; return { opacity: Math.min(1, t * 5), translate: `${dx * (1 - t)}px ${dy * (1 - t) - 4 * h * 0.16 * t * (1 - t)}px` }; }), 1300, { easing: "ease-in-out" });
      }, { ratio: 0.6, end() { fx.close(); part(jar, "coin").forEach((el) => el.getAnimations().forEach((a) => a.cancel())); } });
    },
  };

  start(...Object.values(one(".p-phead--teacher") ? teachers : partners));
})();
