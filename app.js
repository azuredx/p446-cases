window.P446 = (function () {
  const el = id => document.getElementById(id);
  const fmt = n => Number(n || 0).toLocaleString("ru-RU");
  const esc = s => String(s || "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const TIER_COL = { blue:"#4b69ff", purple:"#8847ff", pink:"#d32ce6", red:"#eb4b4b", gold:"#e5c168" };
  const WEAR_SHORT = { "Factory New":"FN", "Minimal Wear":"MW", "Field-Tested":"FT", "Well-Worn":"WW", "Battle-Scarred":"BS", "Vanilla":"VAN" };
  const WEAR_W = { "Factory New":4, "Minimal Wear":14, "Field-Tested":44, "Well-Worn":14, "Battle-Scarred":24 };

  const STORE_KEY = "p446_lab_v2";
  let store = JSON.parse(localStorage.getItem(STORE_KEY) || '{"bal":25000,"inv":[],"opened":0,"spent":0,"gained":0,"upgHist":[]}');
  if (!Array.isArray(store.inv)) store.inv = [];
  if (!Array.isArray(store.upgHist)) store.upgHist = [];

  const state = { db: null, allSkinsPool: [], soundOn: true, audioCtx: null, readyCbs: [], selectedUpgUids: new Set() };

  // Particles & FX
  const fx = el("fx-canvas"), fctx = fx.getContext("2d");
  let parts = [];
  function rfx() { fx.width = innerWidth; fx.height = innerHeight; }
  rfx(); addEventListener("resize", rfx);
  function burst(color, count = 40, power = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, spd = 2 + Math.random() * power;
      parts.push({ x:fx.width/2, y:fx.height*0.42, vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd-2, s:3+Math.random()*5, c:i%3===0?"#fff":color, life:50+Math.random()*40 });
    }
  }
  function flashScreen(color) {
    const f = el("flash"); f.style.background = `radial-gradient(circle,${color}55,transparent 72%)`; f.style.opacity = "1";
    setTimeout(() => { f.style.opacity = "0"; }, 130);
  }
  function shakeScreen() {
    const w = el("app-wrap"); w.classList.remove("shake"); void w.offsetWidth; w.classList.add("shake");
  }
  (function tickFx() {
    fctx.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => p.life > 0);
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life--;
      fctx.globalAlpha = Math.max(0, p.life / 45); fctx.fillStyle = p.c;
      fctx.fillRect(p.x, p.y, p.s, p.s);
    });
    fctx.globalAlpha = 1; requestAnimationFrame(tickFx);
  })();

  // Audio synth
  function tone(freq, dur = 0.03, vol = 0.07, type = "triangle", endFreq = null) {
    if (!state.soundOn) return;
    try {
      if (!state.audioCtx) state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (state.audioCtx.state === "suspended") state.audioCtx.resume();
      const t = state.audioCtx.currentTime, o = state.audioCtx.createOscillator(), g = state.audioCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(state.audioCtx.destination); o.start(t); o.stop(t + dur + 0.01);
    } catch {}
  }
  function winFanfare(tier) {
    if (tier === "gold") [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.35,0.11,"sine"),i*90));
    else if (tier === "red" || tier === "pink") [440,554,659].forEach((f,i)=>setTimeout(()=>tone(f,0.22,0.09,"triangle"),i*75));
    else tone(392, 0.09, 0.05, "sine", 480);
  }
  function celebrateDrop(w) {
    if (w.tier === "gold") { flashScreen("#e5c168"); shakeScreen(); burst("#e5c168", 95, 12); winFanfare("gold"); }
    else if (w.tier === "red") { flashScreen("#eb4b4b"); shakeScreen(); burst("#eb4b4b", 65, 10); winFanfare("red"); }
    else if (w.tier === "pink") { flashScreen("#d32ce6"); burst("#d32ce6", 32, 8); winFanfare("pink"); }
    else winFanfare("low");
  }

  function pickWear(ws) {
    if (!ws || !ws.length) return "Vanilla";
    const tot = ws.reduce((a,w) => a + (WEAR_W[w] || 10), 0);
    let r = Math.random() * tot;
    for (const w of ws) { r -= (WEAR_W[w] || 10); if (r <= 0) return w; }
    return ws[0];
  }
  function rollTier() {
    const r = Math.random() * 100;
    return r < .26 ? "gold" : r < .9 ? "red" : r < 4.1 ? "pink" : r < 20.08 ? "purple" : "blue";
  }
  function rollItem(cObj) {
    const tier = rollTier(), pool = cObj.pools[tier], sn = pool[Math.floor(Math.random() * pool.length)];
    const sk = state.db.skins[sn] || { image:"", wears:["Field-Tested"], st:false, prices:{"Field-Tested":50} };
    const wear = pickWear(sk.wears), isSt = sk.st && Math.random() < 0.10;
    const val = sk.prices[isSt ? `ST|${wear}` : wear] || sk.prices[wear] || 50;
    let gk = isSt ? (sn.startsWith("★ ") ? `★ StatTrak™ ${sn.slice(2)}` : `StatTrak™ ${sn}`) : sn;
    if (wear !== "Vanilla") gk = `${gk} (${wear})`;
    return { uid:Date.now()+"_"+Math.random().toString(36).slice(2,8), skin:sn, group_key:gk, tier, color:TIER_COL[tier], wear, is_st:isSt, value:val, image:sk.image||"", case_cost:cObj.price, ts:Date.now() };
  }

  function updateHeader() {
    el("bal-val").textContent = fmt(store.bal);
    el("btn-refill").classList.toggle("hidden", store.bal >= 500 || store.inv.length > 0);
    el("inv-cnt").textContent = store.inv.length;
    el("upg-badge").textContent = state.selectedUpgUids.size ? `(${state.selectedUpgUids.size})` : "";
    const roi = store.spent > 0 ? ((store.gained / store.spent) * 100).toFixed(1) : "0.0";
    el("s-n").textContent = fmt(store.opened); el("s-sp").textContent = fmt(store.spent);
    el("s-gn").textContent = fmt(store.gained); el("s-roi").textContent = roi + "%";
  }

  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(store)); updateHeader(); }

  function switchTab(name) {
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === name));
    ["cases","upgrade","inv"].forEach(n => el("view-"+n).classList.toggle("hidden", n !== name));
    if (name === "inv") renderInv();
    if (name === "upgrade" && window.P446Upg) window.P446Upg.render();
  }

  function sellItem(uid) {
    const i = store.inv.findIndex(x => x.uid === uid);
    if (i === -1) return;
    store.bal += store.inv[i].value;
    state.selectedUpgUids.delete(uid);
    store.inv.splice(i, 1); save(); renderInv();
    if (window.P446Upg) window.P446Upg.render();
  }

  function renderInv() {
    const mode = el("inv-sort").value;
    let items = store.inv.slice();
    if (mode === "val_desc") items.sort((a,b) => b.value - a.value);
    else if (mode === "val_asc") items.sort((a,b) => a.value - b.value);
    const sum = items.reduce((a,x) => a + x.value, 0);
    el("inv-sum").textContent = `Всего: ${items.length} предм. · ${fmt(sum)} монет`;
    el("inv-grid").innerHTML = items.map(it => {
      const sel = state.selectedUpgUids.has(it.uid);
      return `<div class="inv-card ${sel?'selected':''}" style="border-bottom-color:${it.color}">
        ${it.image?`<img src="${esc(it.image)}" alt=""/>`:""}
        <div class="nm">${esc(it.group_key)}</div>
        <div class="mono" style="font-size:12px;font-weight:700;color:${it.color}">${fmt(it.value)}</div>
        <div style="display:flex;gap:4px">
          <button class="btn btn-sm ${sel?'btn-gold':'btn-primary'}" style="flex:1" data-itog="${it.uid}">${sel?'В СТАВКЕ':'+ СТАВКА'}</button>
          <button class="btn btn-sm" data-isell="${it.uid}">$</button>
        </div>
      </div>`;
    }).join("") || `<div class="sub">Инвентарь пуст. Открой кейсы!</div>`;

    el("inv-grid").querySelectorAll("[data-itog]").forEach(b => b.onclick = () => {
      const uid = b.dataset.itog;
      if (state.selectedUpgUids.has(uid)) state.selectedUpgUids.delete(uid);
      else state.selectedUpgUids.add(uid);
      updateHeader(); renderInv();
    });
    el("inv-grid").querySelectorAll("[data-isell]").forEach(b => b.onclick = () => sellItem(b.dataset.isell));
  }

  document.querySelectorAll(".tab").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
  el("btn-sound").onclick = () => { state.soundOn = !state.soundOn; el("btn-sound").textContent = state.soundOn ? "ЗВУК: ВКЛ" : "ЗВУК: ВЫКЛ"; };
  el("btn-refill").onclick = () => { store.bal += 10000; save(); if (window.P446Upg) window.P446Upg.render(); };
  el("inv-sort").onchange = renderInv;
  el("btn-sell-trash").onclick = () => {
    let gained = 0;
    store.inv = store.inv.filter(it => {
      if (it.value < 500) { gained += it.value; state.selectedUpgUids.delete(it.uid); return false; }
      return true;
    });
    store.bal += gained; save(); renderInv();
  };
  el("btn-reset-all").onclick = () => {
    store.bal = 25000; store.inv = []; store.opened = 0; store.spent = 0; store.gained = 0; store.upgHist = [];
    state.selectedUpgUids.clear(); save(); renderInv();
    if (window.P446Upg) window.P446Upg.render();
  };

  function onDataReady(cb) { if (state.db) cb(state.db); else state.readyCbs.push(cb); }

  (async function init() {
    const r = await fetch("./data.json?t=" + Date.now());
    state.db = await r.json();
    el("upd-at").textContent = `${state.db.cases.length} кейсов · цены от ${state.db.updated_at}`;

    // Полный пул всех скинов, износов и StatTrak для фильтра в апгрейдере
    const seen = new Set();
    state.db.cases.forEach(c => Object.entries(c.pools).forEach(([tier, arr]) => arr.forEach(sn => {
      const sk = state.db.skins[sn]; if (!sk) return;
      const ws = sk.wears && sk.wears.length ? sk.wears : ["Vanilla"];
      ws.forEach(w => {
        const val = sk.prices[w];
        if (val && val >= 10) {
          const gk = w === "Vanilla" ? sn : `${sn} (${w})`;
          if (!seen.has(gk)) {
            seen.add(gk);
            state.allSkinsPool.push({ skin:sn, group_key:gk, tier, color:TIER_COL[tier], value:val, image:sk.image||"", wear:w, is_st:false });
          }
        }
        if (sk.st) {
          const stVal = sk.prices[`ST|${w}`];
          if (stVal && stVal >= 10) {
            const stName = sn.startsWith("★ ") ? `★ StatTrak™ ${sn.slice(2)}` : `StatTrak™ ${sn}`;
            const gkSt = w === "Vanilla" ? stName : `${stName} (${w})`;
            if (!seen.has(gkSt)) {
              seen.add(gkSt);
              state.allSkinsPool.push({ skin:sn, group_key:gkSt, tier, color:TIER_COL[tier], value:stVal, image:sk.image||"", wear:w, is_st:true });
            }
          }
        }
      });
    })));
    state.allSkinsPool.sort((a,b) => a.value - b.value);

    updateHeader();
    state.readyCbs.forEach(fn => fn(state.db));
  })();

  return { el, fmt, esc, TIER_COL, WEAR_SHORT, store, state, save, updateHeader, switchTab, renderInv, sellItem, burst, flashScreen, shakeScreen, tone, winFanfare, celebrateDrop, rollItem, onDataReady };
})();
