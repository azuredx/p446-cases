(function () {
  const P = window.P446;
  const el = P.el, fmt = P.fmt, esc = P.esc;
  let selectedCount = 1, spinning = false;
  const TIER_ODDS = { gold: "0.26%", red: "0.64%", pink: "3.20%", purple: "15.98%", blue: "79.92%" };

  function currentCase() {
    const db = P.state.db;
    return db ? db.cases[Number(el("sel-case").value)] : null;
  }

  function renderIdleConveyor() {
    const cObj = currentCase(); if (!cObj) return;
    el("conveyors-list").innerHTML = `<div class="tape-row"><div class="tape" style="transform:translateX(-66px)">${
      Array.from({ length: 12 }, () => P.rollItem(cObj)).map(it =>
        `<div class="slot" style="border-bottom-color:${it.color}">${it.image?`<img class="slot-img" src="${esc(it.image)}" alt=""/>`:""}<div class="slot-name">${esc(it.skin)}</div><div class="slot-meta"><span>${it.is_st?'ST ':''}${P.WEAR_SHORT[it.wear]||""}</span><span class="mono" style="color:var(--blue-hi)">${fmt(it.value)}</span></div></div>`
      ).join("")
    }</div></div>`;
  }

  function renderContents() {
    const box = el("contents-box"), cObj = currentCase(), db = P.state.db;
    if (!cObj || !db) return;
    const html = ["gold", "red", "pink", "purple", "blue"].map(tier => {
      const list = cObj.pools[tier] || [];
      if (!list.length) return "";
      const cards = list.map(sn => {
        const sk = db.skins[sn] || {};
        const w = sk.wears && sk.wears.includes("Field-Tested") ? "Field-Tested" : ((sk.wears && sk.wears[0]) || "Vanilla");
        const val = (sk.prices && sk.prices[w]) || 0;
        return `<div class="mini-card" style="border-bottom-color:${P.TIER_COL[tier]}">
          ${sk.image?`<img src="${esc(sk.image)}" alt=""/>`:""}
          <div style="font-size:10px;color:#fff;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sn)}</div>
          <div class="mono" style="font-size:10px;color:var(--muted)">${fmt(val)}</div>
        </div>`;
      }).join("");
      return `<div style="margin-bottom:10px"><div class="mono" style="font-size:10px;color:${P.TIER_COL[tier]};font-weight:700;margin-bottom:6px">${tier.toUpperCase()} · ${TIER_ODDS[tier]} (${list.length})</div><div class="contents-grid">${cards}</div></div>`;
    }).join("");
    box.innerHTML = `<div class="info-box">${html}</div>`;
  }

  function showResults(wins, caseCost) {
    const area = el("rev-area"); area.classList.remove("hidden");
    const best = wins.reduce((a, b) => b.value > a.value ? b : a, wins[0]);
    const totalVal = wins.reduce((a, b) => a + b.value, 0);
    const totalCost = caseCost * wins.length;

    if (wins.length === 1) {
      const w = wins[0], mult = (w.value / Math.max(1, caseCost)).toFixed(2);
      area.innerHTML = `<div class="reveal" style="border-color:${w.color};box-shadow:0 0 28px ${w.color}22">
        <div class="rev-top">
          ${w.image?`<img class="rev-img" src="${esc(w.image)}" style="border-color:${w.color}66" alt=""/>`:""}
          <div style="flex:1;min-width:0">
            <div style="font-size:14px;font-weight:700;color:#fff">${esc(w.group_key)}</div>
            <div class="mono" style="font-size:11px;color:var(--muted);margin-top:3px">Кейс ${fmt(caseCost)} · <span style="color:${w.value>=caseCost?'var(--blue-hi)':'var(--muted)'}">x${mult}</span></div>
          </div>
          <div class="mono" style="font-size:20px;font-weight:800;color:${w.color}">${fmt(w.value)}</div>
        </div>
        <div class="act-row">
          <button class="btn btn-primary" id="rev-upg" style="flex:1">В АПГРЕЙДЕР</button>
          <button class="btn" id="rev-sell" style="flex:1">ПРОДАТЬ (+${fmt(w.value)})</button>
        </div>
      </div>`;
      el("rev-upg").onclick = () => {
        P.state.selectedUpgUids.clear();
        P.state.selectedUpgUids.add(w.uid);
        P.updateHeader(); P.switchTab("upgrade");
        if (window.P446Upg) window.P446Upg.autoPick(2);
      };
      el("rev-sell").onclick = () => { P.sellItem(w.uid); area.classList.add("hidden"); };
      return;
    }

    const uids = new Set(wins.map(x => x.uid));
    area.innerHTML = `<div class="reveal" style="border-color:${best.color}">
      <div class="mono" style="display:flex;justify-content:space-between;font-size:11px;color:var(--muted)">
        <span>ОТКРЫТО x${wins.length} (${fmt(totalCost)})</span>
        <span style="color:${totalVal>=totalCost?'var(--blue-hi)':'#fff'}">ВЫБИТО: ${fmt(totalVal)}</span>
      </div>
      <div class="rev-grid">${wins.map(w => `
        <div class="mini-card" style="border-bottom-color:${w.color}">
          ${w.image?`<img src="${esc(w.image)}" alt=""/>`:""}
          <div style="font-size:9px;color:#fff;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(w.skin)}</div>
          <div class="mono" style="font-size:10px;font-weight:700;color:${w.color}">${fmt(w.value)}</div>
        </div>`).join("")}</div>
      <div class="act-row">
        <button class="btn btn-primary" id="rev-best-upg" style="flex:1">ЛУЧШИЙ В АПГРЕЙД</button>
        <button class="btn" id="rev-sell-all" style="flex:1">ПРОДАТЬ ВСЁ (+${fmt(totalVal)})</button>
      </div>
    </div>`;

    el("rev-best-upg").onclick = () => {
      P.state.selectedUpgUids.clear();
      P.state.selectedUpgUids.add(best.uid);
      P.updateHeader(); P.switchTab("upgrade");
      if (window.P446Upg) window.P446Upg.autoPick(2);
    };
    el("rev-sell-all").onclick = () => {
      let gained = 0;
      P.store.inv = P.store.inv.filter(it => {
        if (uids.has(it.uid)) { gained += it.value; P.state.selectedUpgUids.delete(it.uid); return false; }
        return true;
      });
      P.store.bal += gained; P.save(); area.classList.add("hidden");
    };
  }

  function openCases(fast = false) {
    const cObj = currentCase();
    if (!cObj || spinning) return;
    spinning = true; el("btn-open").disabled = el("btn-fast").disabled = true;

    const count = selectedCount;
    const isCompact = count >= 3;
    const slotW = isCompact ? 114 : 140;
    const halfSlot = isCompact ? 53 : 66;
    const winIdx = 28;
    const wins = Array.from({ length: count }, () => P.rollItem(cObj));
    const tapesData = wins.map(w => {
      const arr = Array.from({ length: 34 }, () => P.rollItem(cObj));
      arr[winIdx] = w;
      return arr;
    });

    const listEl = el("conveyors-list");
    listEl.innerHTML = tapesData.map((arr, i) => `
      <div class="tape-row ${isCompact?'compact':''}">
        <div class="tape" id="tape-${i}" style="transform:translateX(0px);transition:none">
          ${arr.map(it => `<div class="slot" style="border-bottom-color:${it.color};background:radial-gradient(circle at 50% 35%,${it.color}1c,#121b26 72%)">
            ${it.image?`<img class="slot-img" src="${esc(it.image)}" alt=""/>`:`<div style="height:${isCompact?32:56}px"></div>`}
            <div class="slot-name">${esc(it.skin)}</div>
            <div class="slot-meta"><span>${it.is_st?'ST ':''}${P.WEAR_SHORT[it.wear]||""}</span><span class="mono" style="color:var(--blue-hi);font-weight:700">${fmt(it.value)}</span></div>
          </div>`).join("")}
        </div>
      </div>`).join("");

    const finishAll = () => {
      wins.forEach(w => {
        P.store.inv.unshift(w);
        P.store.opened += 1; P.store.spent += cObj.price; P.store.gained += w.value;
      });
      P.store.inv = P.store.inv.slice(0, 160);
      P.save();
      const best = wins.reduce((a, b) => b.value > a.value ? b : a, wins[0]);
      P.celebrateDrop(best);
      showResults(wins, cObj.price);
      spinning = false; el("btn-open").disabled = el("btn-fast").disabled = false;
    };

    const shifts = wins.map(() => -(winIdx * slotW + halfSlot + (Math.random() - 0.5) * (isCompact ? 54 : 74)));
    if (fast) {
      shifts.forEach((sh, i) => { el(`tape-${i}`).style.transform = `translateX(${sh}px)`; });
      P.tone(520, 0.04, 0.06);
      finishAll();
      return;
    }

    let lastIdx = -1;
    const leadTape = el("tape-0");
    (function track() {
      if (!spinning || !leadTape) return;
      const tr = getComputedStyle(leadTape).transform;
      if (tr && tr !== "none") {
        const idx = Math.floor(Math.abs(new DOMMatrix(tr).m41) / slotW);
        if (idx !== lastIdx) { lastIdx = idx; P.tone(580 + (idx / winIdx) * 280, 0.022, 0.055, "triangle", 220); }
      }
      requestAnimationFrame(track);
    })();

    let maxDur = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      shifts.forEach((sh, i) => {
        const dur = 2.65 + i * 0.14;
        if (dur > maxDur) maxDur = dur;
        const t = el(`tape-${i}`);
        t.style.transition = `transform ${dur.toFixed(2)}s cubic-bezier(.11,.85,.15,1)`;
        t.style.transform = `translateX(${sh}px)`;
        setTimeout(() => {
          if (wins[i].tier === "gold" || wins[i].tier === "red") {
            P.burst(wins[i].color, 26, 8);
            P.tone(wins[i].tier === "gold" ? 880 : 660, 0.16, 0.08, "sine");
          }
        }, dur * 1000);
      });
      setTimeout(finishAll, (2.65 + (count - 1) * 0.14) * 1000 + 120);
    }));
  }

  function simCase(cObj, runs) {
    let tot = 0, wins = 0, gold = 0, red = 0, best = { value: 0, group_key: "" };
    for (let i = 0; i < runs; i++) {
      const d = P.rollItem(cObj); tot += d.value;
      if (d.value >= cObj.price) wins++;
      if (d.tier === "gold") gold++; else if (d.tier === "red") red++;
      if (d.value > best.value) best = d;
    }
    const avg = Math.round(tot / runs);
    return { avg, ev: (avg / Math.max(1, cObj.price)) * 100, wp: (wins / runs) * 100, gold, red, best };
  }

  el("case-count-pills").querySelectorAll("[data-cnt]").forEach(btn => btn.onclick = () => {
    selectedCount = Number(btn.dataset.cnt);
    el("case-count-pills").querySelectorAll("[data-cnt]").forEach(b => b.classList.toggle("active-pill", b === btn));
  });
  el("btn-open").onclick = () => openCases(false);
  el("btn-fast").onclick = () => openCases(true);
  el("sel-case").onchange = () => {
    const c = currentCase();
    if (c) el("case-img").src = c.image || "";
    renderIdleConveyor();
    if (!el("contents-box").classList.contains("hidden")) renderContents();
  };
  el("btn-contents").onclick = () => {
    const box = el("contents-box");
    box.classList.toggle("hidden");
    if (!box.classList.contains("hidden")) renderContents();
  };
  el("btn-ev").onclick = () => {
    const cObj = currentCase(); if (!cObj) return;
    const r = simCase(cObj, 10000);
    el("ev-box").classList.remove("hidden");
    el("ev-box").innerHTML = `<b>${esc(cObj.name)}</b> (${fmt(cObj.price)}) · Ср. дроп <b style="color:var(--blue-hi)">${fmt(r.avg)}</b> · EV <b>${r.ev.toFixed(1)}%</b> · Шанс + <b>${r.wp.toFixed(1)}%</b> · Золото: ${r.gold} · Красн: ${r.red} · Топ: <b style="color:var(--gold)">${esc(r.best.group_key)} (${fmt(r.best.value)})</b>`;
  };
  el("btn-rank").onclick = () => {
    const box = el("rank-box"), db = P.state.db; if (!db) return;
    if (!box.classList.contains("hidden")) { box.classList.add("hidden"); return; }
    const ranked = db.cases.map((c, idx) => ({ idx, c, r: simCase(c, 2000) })).sort((a, b) => b.r.ev - a.r.ev);
    el("tb-rank").innerHTML = ranked.map(x => `<tr data-ci="${x.idx}"><td style="color:#fff">${esc(x.c.name)}</td><td class="num">${fmt(x.c.price)}</td><td class="num" style="color:var(--blue-hi)">${fmt(x.r.avg)}</td><td class="num" style="color:${x.r.ev>=70?'var(--gold)':'#dce4ec'};font-weight:700">${x.r.ev.toFixed(1)}%</td><td class="num">${x.r.wp.toFixed(1)}%</td></tr>`).join("");
    el("tb-rank").querySelectorAll("tr").forEach(tr => tr.onclick = () => {
      el("sel-case").value = tr.dataset.ci;
      el("sel-case").onchange();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    box.classList.remove("hidden");
  };

  P.onDataReady(db => {
    el("sel-case").innerHTML = db.cases.map((c, i) => `<option value="${i}">${esc(c.name)} (${fmt(c.price)})</option>`).join("");
    if (db.cases[0]) el("case-img").src = db.cases[0].image || "";
    renderIdleConveyor();
  });
})();
