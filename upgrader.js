window.P446Upg = (function () {
  const P = window.P446;
  const el = P.el, fmt = P.fmt, esc = P.esc;
  let extraBal = 1000, upgTarget = null, upgMode = "under", fastMode = false, wheelAngle = 0, spinning = false;

  function selectedItems() {
    return P.store.inv.filter(it => P.state.selectedUpgUids.has(it.uid));
  }

  function stakeTotal() {
    const invSum = selectedItems().reduce((a, x) => a + x.value, 0);
    const coins = invSum > 0 ? Math.max(0, extraBal) : Math.max(0, extraBal || 0);
    return { invSum, coins, total: invSum + coins };
  }

  function getMath() {
    const { total } = stakeTotal();
    const tv = upgTarget ? upgTarget.value : 0;
    const rtp = Number(el("sel-rtp").value) || 96;
    if (total <= 0 || tv <= total) return { sv: total, tv, chance: 0, mult: 0 };
    const chance = Math.min(80, Math.max(0.5, (total / tv) * rtp));
    return { sv: total, tv, chance, mult: tv / total };
  }

  function drawWheel(deg = wheelAngle, chancePct = 0) {
    const c = el("wheel-canvas"), ctx = c.getContext("2d"), cx = 212, cy = 212, r = 178;
    ctx.clearRect(0, 0, 424, 424);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(190,217,254,.09)"; ctx.lineWidth = 22; ctx.stroke();

    if (chancePct > 0) {
      const span = (chancePct / 100) * Math.PI * 2;
      const start = upgMode === "under" ? -Math.PI / 2 : -Math.PI / 2 - span;
      const end = upgMode === "under" ? -Math.PI / 2 + span : -Math.PI / 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, start, end);
      ctx.strokeStyle = "#5ab0d4"; ctx.lineWidth = 22; ctx.stroke();
    }

    ctx.beginPath(); ctx.arc(cx, cy, r - 28, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(190,217,254,.06)"; ctx.lineWidth = 2; ctx.stroke();

    const rad = ((deg - 90) * Math.PI) / 180;
    ctx.save(); ctx.translate(cx + Math.cos(rad) * (r - 1), cy + Math.sin(rad) * (r - 1)); ctx.rotate(rad + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(12, 8); ctx.lineTo(-12, 8); ctx.closePath();
    ctx.fillStyle = "#e5c168"; ctx.shadowColor = "rgba(229,193,104,.8)"; ctx.shadowBlur = 12; ctx.fill();
    ctx.restore();
  }

  function filteredPool() {
    const q = el("tgt-search").value.trim().toLowerCase();
    const w = el("tgt-wear").value;
    const stOnly = el("tgt-st").checked;
    const { total } = stakeTotal();
    return P.state.allSkinsPool.filter(s => {
      if (s.value <= total) return false;
      if (w !== "ALL" && s.wear !== w) return false;
      if (stOnly && !s.is_st) return false;
      if (q && !s.group_key.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderTargets() {
    const list = filteredPool();
    el("tgt-count-hint").textContent = `${list.length} шт`;
    const slice = list.slice(0, 40);
    el("tgt-list").innerHTML = slice.map((s, i) => `
      <div class="t-row" data-ti="${i}">
        ${s.image?`<img src="${esc(s.image)}" alt=""/>`:""}
        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${s.color}">${esc(s.group_key)}</span>
        <span class="mono" style="color:#fff;font-weight:700">${fmt(s.value)}</span>
      </div>`).join("") || `<div class="sub">Нет подходящих скинов</div>`;
    el("tgt-list").querySelectorAll("[data-ti]").forEach(row => row.onclick = () => {
      upgTarget = slice[Number(row.dataset.ti)]; render();
    });
  }

  function renderHist() {
    const wrap = el("uh-wrap"), strip = el("uh-strip");
    if (!P.store.upgHist.length) { wrap.classList.add("hidden"); return; }
    wrap.classList.remove("hidden");
    strip.innerHTML = P.store.upgHist.map(h => `
      <div class="uh-pill ${h.won ? 'win' : ''}">
        <div class="uh-t" style="color:${h.won ? 'var(--blue-hi)' : '#a1adb9'}">${h.won ? 'WIN x' + h.mult : (h.near !== null && h.near <= 3.5 ? 'MISS ' + h.near.toFixed(1) + '%' : 'MISS')}</div>
        <div class="uh-t">${esc(h.tgtName)}</div>
        <div class="uh-m">${fmt(h.sv)} -> ${fmt(h.tv)} (${h.chance}%)</div>
      </div>`).join("");
  }

  function autoPick(mult) {
    const { total } = stakeTotal();
    const want = Math.max(total * mult, total + 10);
    let pool = filteredPool();
    if (!pool.length) pool = P.state.allSkinsPool.filter(s => s.value > total * 1.05);
    let best = null, bestDiff = Infinity;
    for (const s of pool) {
      if (s.value <= total * 1.05) continue;
      const d = Math.abs(s.value - want);
      if (d < bestDiff) { bestDiff = d; best = s; }
    }
    if (best) { upgTarget = best; render(); }
  }

  function render() {
    const items = selectedItems();
    const { invSum, coins, total } = stakeTotal();
    el("upg-bal-input").value = coins;

    if (items.length) {
      const top = items.reduce((a, b) => b.value > a.value ? b : a, items[0]);
      el("upg-src-box").innerHTML = `${top.image?`<img src="${esc(top.image)}" alt=""/>`:""}
        <div class="mono" style="font-size:18px;font-weight:800;color:var(--gold)">${fmt(total)}</div>
        <div class="src-chips">${items.slice(0, 4).map(it => `<span class="src-chip" data-rmuid="${it.uid}">${esc(it.skin)} ×</span>`).join("")}${items.length>4?`<span class="src-chip">+${items.length-4}</span>`:""}</div>
        ${coins>0?`<div class="sub mono">+ ${fmt(coins)} монет</div>`:""}`;
      el("upg-src-box").querySelectorAll("[data-rmuid]").forEach(ch => ch.onclick = () => {
        P.state.selectedUpgUids.delete(ch.dataset.rmuid);
        if (!P.state.selectedUpgUids.size && extraBal === 0) extraBal = Math.min(P.store.bal, 1000);
        P.updateHeader(); render();
      });
    } else {
      el("upg-src-box").innerHTML = `<div class="mono" style="font-size:28px;font-weight:800;color:var(--gold)">${fmt(coins)}</div><div class="sub">Виртуальные монеты</div>`;
    }

    if (upgTarget) {
      el("upg-tgt-box").innerHTML = `${upgTarget.image?`<img src="${esc(upgTarget.image)}" alt=""/>`:""}
        <div style="font-size:11px;font-weight:700;color:#fff">${esc(upgTarget.group_key)}</div>
        <div class="mono" style="font-size:13px;font-weight:700;color:${upgTarget.color}">${fmt(upgTarget.value)}</div>`;
    } else {
      el("upg-tgt-box").innerHTML = `<div class="sub">Выбери цель или x2</div>`;
    }

    const { chance, mult } = getMath();
    el("w-chance").textContent = chance.toFixed(2) + "%";
    el("w-mult").textContent = "x" + mult.toFixed(2);
    el("btn-flip-zone").textContent = upgMode === "under" ? "НИЖЕ" : "ВЫШЕ";
    drawWheel(wheelAngle, chance);
    renderTargets();
    renderHist();
  }

  function runUpgrade() {
    if (spinning) return;
    const { coins } = stakeTotal();
    const { sv, tv, chance } = getMath();
    if (chance <= 0 || !upgTarget) { el("w-msg").textContent = "ВЫБЕРИ ЦЕЛЬ ДОРОЖЕ"; return; }
    if (coins > P.store.bal) { el("w-msg").textContent = "МАЛО МОНЕТ"; return; }

    const stakedUids = new Set(P.state.selectedUpgUids);
    const targetSnap = { ...upgTarget, uid: Date.now() + "_" + Math.random().toString(36).slice(2, 8), ts: Date.now() };
    P.store.inv = P.store.inv.filter(it => !stakedUids.has(it.uid));
    P.store.bal -= coins;
    P.state.selectedUpgUids.clear();
    P.save();

    spinning = true; el("btn-upgrade").disabled = true; el("w-msg").textContent = "";
    const roll = Math.random() * 100;
    const won = upgMode === "under" ? (roll < chance) : (roll >= 100 - chance);
    const targetDeg = (roll / 100) * 360;
    const startDeg = wheelAngle % 360;
    const endDeg = startDeg + (fastMode ? 360 : 360 * 6) + ((targetDeg - startDeg + 360) % 360);
    const t0 = performance.now(), dur = fastMode ? 220 : 3400;
    let lastBucket = -1;

    (function anim(now) {
      const p = Math.min(1, (now - t0) / dur);
      wheelAngle = startDeg + (endDeg - startDeg) * (1 - Math.pow(1 - p, 4));
      drawWheel(wheelAngle, chance);
      if (!fastMode) {
        const b = Math.floor(wheelAngle / 15);
        if (b !== lastBucket) { lastBucket = b; P.tone(420 + p * 260, 0.02, 0.05, "triangle", 190); }
      }
      if (p < 1) { requestAnimationFrame(anim); return; }

      const dist = upgMode === "under" ? Math.min(roll - chance, 100 - roll) : Math.min((100 - chance) - roll, roll);
      const seed = Math.random().toString(16).slice(2, 10);
      el("pf-line").textContent = `roll ${roll.toFixed(2)}% (${upgMode==='under'?'<=':'>='} ${(upgMode==='under'?chance:100-chance).toFixed(2)}%) · seed ${seed}`;

      P.store.upgHist.unshift({ won, mult:(tv/sv).toFixed(2), chance:chance.toFixed(2), near:won?null:Math.max(0,dist), sv, tv, tgtName:targetSnap.group_key });
      P.store.upgHist = P.store.upgHist.slice(0, 20);

      if (won) {
        P.store.inv.unshift(targetSnap);
        P.state.selectedUpgUids.add(targetSnap.uid);
        extraBal = 0;
        P.flashScreen(targetSnap.color); P.shakeScreen(); P.burst(targetSnap.color, 75, 11); P.winFanfare("gold");
        el("w-msg").textContent = `ЗАХОД! +${fmt(tv)}`;
        autoPick(2);
      } else {
        P.tone(130, 0.28, 0.12, "sawtooth", 70);
        el("w-msg").textContent = dist <= 3.5 ? `ПРОМАХ НА ${dist.toFixed(2)}%` : "НЕ ЗАШЛО";
        extraBal = Math.min(P.store.bal, 1000);
      }
      P.save(); spinning = false; el("btn-upgrade").disabled = false; render();
    })(t0);
  }

  el("btn-set-bal").onclick = () => { extraBal = Math.max(0, Math.min(P.store.bal, parseInt(el("upg-bal-input").value, 10) || 0)); render(); };
  el("btn-upg-clear").onclick = () => { P.state.selectedUpgUids.clear(); extraBal = Math.min(P.store.bal, 1000); P.updateHeader(); render(); };
  el("btn-pick-inv").onclick = () => P.switchTab("inv");
  el("btn-flip-zone").onclick = () => { upgMode = upgMode === "under" ? "over" : "under"; render(); };
  el("sel-rtp").onchange = render;
  el("btn-upg-fast").onclick = () => { fastMode = !fastMode; el("btn-upg-fast").textContent = fastMode ? "АНИМ: ВЫКЛ" : "АНИМ: ВКЛ"; };
  el("btn-upgrade").onclick = runUpgrade;
  el("btn-uh-clear").onclick = () => { P.store.upgHist = []; P.save(); renderHist(); };
  el("tgt-search").oninput = renderTargets;
  el("tgt-wear").onchange = renderTargets;
  el("tgt-st").onchange = renderTargets;
  document.querySelectorAll("[data-mult]").forEach(b => b.onclick = () => autoPick(parseFloat(b.dataset.mult)));

  P.onDataReady(() => autoPick(2));

  return { render, autoPick };
})();
