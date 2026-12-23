(() => {
  // メニュー（dialog なので、Esc で閉じる・フォーカスを中に留めるのはブラウザが行う）
  const menu = document.getElementById("menu");
  document.querySelector("[data-menu-open]").addEventListener("click", () => menu.showModal());
  menu.addEventListener("click", (e) => {
    if (e.target === menu || e.target.closest("a, [data-menu-close]")) menu.close();
  });

  // 画面に入ったら絵や線を出す。動きを減らす設定のときは CSS 側で最初から見せている
  const targets = document.querySelectorAll("[data-in]");
  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    }),
    { rootMargin: "0px 0px -12% 0px" }
  );
  targets.forEach((el) => io.observe(el));

  // 絵の動き（_c-move.scss）。画面に入っている間だけ is-live を付け、外では止める
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const live = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.target.classList.toggle("is-live", e.isIntersecting)),
    { rootMargin: "-6% 0px" }
  );
  document.querySelectorAll("[data-live], .c-cut").forEach((el) => {
    if (!el.parentElement.closest("[data-live], .p-map__walker")) live.observe(el);
  });
  // まとめて動かす区画（data-live）の中でも、画面の外に出た絵は動きを外す（一時停止だと描画用のメモリを持ち続ける）。
  // is-met は、登場の動きを繰り返さないための印
  const off = new IntersectionObserver(
    (entries) => entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting && target.seen) target.classList.add("is-met");
      target.seen = target.seen || isIntersecting;
      target.classList.toggle("is-off", !isIntersecting);
    }),
    { rootMargin: "10% 0px" }
  );
  document.querySelectorAll("[data-live] .c-cut").forEach((el) => off.observe(el));

  // 街の窓の明かり（1回だけ）
  const lamp = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-lit");
      lamp.unobserve(e.target);
    }),
    { rootMargin: "0px 0px -18% 0px" }
  );
  document.querySelectorAll(".c-town").forEach((el) => lamp.observe(el));

  // 4つのアクション：スクロールに合わせて道が伸び、先生がその先を歩く
  const map = document.querySelector(".p-map");
  if (!map) return;
  const walker = map.querySelector(".p-map__walker");
  const roads = [...map.querySelectorAll(".p-map__road")];
  let road, points, length, shown, frame, stopTimer, turn;
  let near = false;
  const words = document.querySelectorAll("#actions-ttl .u-phrase");
  let clear; // 見出しの文字の右端と下端
  let size;

  // 線の太さを保ったまま伸縮する道なので、画面上の長さを測ってから破線で隠す。
  // 見えている道がまだ無いときは false を返し、測れるようになるまで何も動かさない
  const measure = () => {
    road = roads.find((svg) => svg.getBoundingClientRect().width);
    if (!road) return false;
    const [edge, , dash] = road.children;
    const box = road.viewBox.baseVal;
    const sx = road.clientWidth / box.width;
    const sy = road.clientHeight / box.height;
    const total = edge.getTotalLength();
    points = [];
    length = 0;
    for (let i = 0; i <= 240; i++) {
      const p = edge.getPointAtLength((total * i) / 240);
      const q = { x: p.x * sx, y: p.y * sy };
      if (i) length += Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y);
      points.push({ ...q, at: length });
    }
    dash.style.strokeDasharray = "";
    road.gap = getComputedStyle(dash).strokeDasharray.split(",").map(parseFloat);
    shown = size = undefined;
    const m = map.getBoundingClientRect();
    const w = [...words].map((el) => el.getBoundingClientRect());
    clear = { x: Math.max(...w.map((r) => r.right)) - m.left, y: Math.max(...w.map((r) => r.bottom)) - m.top };
    return true;
  };

  const drawRoad = (at) => {
    const [edge, fill, dash] = road.children;
    [edge, fill].forEach((path) => (path.style.strokeDasharray = `${at} ${length * 2}`));
    const [on, off] = road.gap;
    const n = Math.floor(at / (on + off));
    dash.style.strokeDasharray = `${`${on} ${off} `.repeat(n)}${Math.min(on, at - n * (on + off))} ${length * 2}`;
  };

  const drawWalker = (at) => {
    const i = Math.max(1, points.findIndex((p) => p.at >= at));
    const p = points[i];
    walker.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    if (!size || !size.h) size = { w: walker.firstElementChild.offsetWidth, h: walker.firstElementChild.offsetHeight };
    const over = p.x - size.w / 2 < clear.x && p.y - size.h * 0.92 < clear.y;
    walker.classList.toggle("is-gone", over || at > length - 40); // 見出しにかかる間は出さず、道の終わりに着いたら退場する
    walker.classList.toggle("is-back", p.x < points[i - 1].x);
  };

  const tick = () => {
    frame = 0; // 先に戻しておく。途中で止まっても、次のスクロールでまた動き出せる
    if (!road && !measure()) return;
    const r = map.getBoundingClientRect();
    const goal = length * Math.min(1, Math.max(0, (innerHeight * 0.8 - r.top) / r.height));
    const next = shown === undefined ? goal : shown + (goal - shown) * 0.14;
    const moving = Math.abs(goal - next) > 2;
    shown = moving ? next : goal;
    // 道の描き直しは重いので、動いている間は2コマに1回にする
    turn = !turn;
    if (turn || !moving) drawRoad(shown);
    if (near && !map.classList.contains("is-walk")) { // 見えない状態で置いてから大きさを測る
      walker.classList.add("is-gone");
      map.classList.add("is-walk");
    }
    drawWalker(shown);
    if (moving) {
      walker.classList.add("is-step");
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => walker.classList.remove("is-step"), 180);
    }
    if (moving) wake();
  };
  const wake = () => { if (near && !frame) frame = requestAnimationFrame(tick); };
  new IntersectionObserver((entries) => {
    near = entries[entries.length - 1].isIntersecting;
    if (!near) map.classList.remove("is-walk"); // 遠くにいる間は先生を消しておく
    wake();
  }, { rootMargin: "20% 0px" }).observe(map);
  addEventListener("scroll", wake, { passive: true });
  // 地図の大きさが変わったときと、道が見えるようになったときに測り直す
  const resize = new ResizeObserver(() => {
    if (!measure()) return;
    wake();
    if (!near) drawRoad(0);
  });
  [map, ...roads].forEach((el) => resize.observe(el));
})();
