import { setScreen, Screens } from "./screens.js";
import { state, recalcDiscount, nextDay, gainLevelTest, giveTestLoot, applyMoney } from "./state.js";
import { connect, api } from "./net.js";
import { upgradeCost, canUpgrade, upgradeSkill } from "./stats.js";
import { priceWithDiscount } from "./shop.js";

// ---------- init ----------
connect();
recalcDiscount();
giveTestLoot(); // bulk sell testi için envantere item koy

setScreen(Screens.MENU);

const el = {
  dayLabel: document.getElementById("dayLabel"),
  discountLabel: document.getElementById("discountLabel"),
  moneyLabel: document.getElementById("moneyLabel"),

  netInfo: document.getElementById("netInfo"),
  nameInput: document.getElementById("nameInput"),

  // menu buttons
  btnStats: document.getElementById("btnStats"),
  btnMarket: document.getElementById("btnMarket"),
  btnVs: document.getElementById("btnVs"),
  btnSetName: document.getElementById("btnSetName"),

  // stats
  lvlLabel: document.getElementById("lvlLabel"),
  xpLabel: document.getElementById("xpLabel"),
  spLabel: document.getElementById("spLabel"),
  statsGrid: document.getElementById("statsGrid"),
  btnGainLevel: document.getElementById("btnGainLevel"),
  btnBackFromStats: document.getElementById("btnBackFromStats"),

  // market
  buyList: document.getElementById("buyList"),
  sellList: document.getElementById("sellList"),
  sellSelected: document.getElementById("sellSelected"),
  sellQty: document.getElementById("sellQty"),
  sellMax: document.getElementById("sellMax"),
  sellTotal: document.getElementById("sellTotal"),
  btnSellConfirm: document.getElementById("btnSellConfirm"),
  btnNextDay: document.getElementById("btnNextDay"),
  btnBackFromMarket: document.getElementById("btnBackFromMarket"),

  // VS
  btnVsRefresh: document.getElementById("btnVsRefresh"),
  btnVsCreate: document.getElementById("btnVsCreate"),
  roomList: document.getElementById("roomList"),
  roomPanel: document.getElementById("roomPanel"),
  btnBackFromVs: document.getElementById("btnBackFromVs"),
};

let selectedSellItemId = null;

// ---------- market stock ----------
function rebuildMarketStock() {
  // Markette “değerli eşyalar satılacak” + (örnek) skin/silah gibi diğerleri sonra eklenebilir
  const discount = state.discount;
  state.marketStock = [
    { id: "gem_pack", name: "Değerli Taş Paketi (x5)", kind: "valuable", price: 200, gives: { id:"gem", name:"Değerli Taş", qty: 5, sellPrice: 25 } },
    { id: "relic_one", name: "Antik Parça (x1)", kind: "valuable", price: 150, gives: { id:"relic", name:"Antik Parça", qty: 1, sellPrice: 60 } },
    { id: "scrap_box", name: "Hurda Sandığı (x10)", kind: "valuable", price: 80, gives: { id:"scrap", name:"Hurda", qty: 10, sellPrice: 10 } }
  ].map(it => ({ ...it, finalPrice: priceWithDiscount(it.price, discount) }));
}

function addToInventoryStack(item) {
  const inv = state.player.inventory;
  const existing = inv.find(x => x.id === item.id && x.type === "sellable");
  if (existing) existing.qty += item.qty;
  else inv.push({ id: item.id, name: item.name, type: "sellable", qty: item.qty, sellPrice: item.sellPrice });
}

// ---------- render ----------
function renderTopbar() {
  el.dayLabel.textContent = `Gün: ${state.day}`;
  el.moneyLabel.textContent = `Para: ${state.player.money}`;
  if (state.discount) {
    el.discountLabel.textContent = `${state.discount.reason} (-%${state.discount.pct})`;
  } else {
    el.discountLabel.textContent = "İndirim Yok";
  }
}

function renderNet() {
  el.netInfo.textContent = state.wsConnected
    ? `Bağlı (id: ${state.meId || "-"})`
    : "Server bağlantısı yok (server açık mı?)";
}

function renderStats() {
  const p = state.player;
  el.lvlLabel.textContent = String(p.level);
  el.xpLabel.textContent = String(p.xp);
  el.spLabel.textContent = String(p.skillPoints);

  const labels = {
    agility: "Çeviklik",
    strength: "Güç",
    intellect: "Zeka",
    stealth: "Gizlilik"
  };

  el.statsGrid.innerHTML = "";
  for (const key of Object.keys(p.skills)) {
    const val = p.skills[key];
    const cost = upgradeCost(val);

    const row = document.createElement("div");
    row.className = "statsRow";
    row.innerHTML = `
      <div>
        <b>${labels[key]}</b><br/>
        <small>Seviye: ${val} / 10</small>
      </div>
      <div class="actions">
        <small>Maliyet: ${cost === Infinity ? "-" : cost}</small>
        <button ${canUpgrade(p, key) ? "" : "disabled"}>+1</button>
      </div>
    `;
    const btn = row.querySelector("button");
    btn.onclick = () => {
      if (upgradeSkill(p, key)) {
        renderAll();
      }
    };
    el.statsGrid.appendChild(row);
  }
}

function renderMarketBuy() {
  rebuildMarketStock();
  el.buyList.innerHTML = "";
  for (const it of state.marketStock) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <div>
        <b>${it.name}</b><br/>
        <small>Fiyat: ${it.finalPrice} ${state.discount ? `(indirimli)` : ""}</small>
      </div>
      <div class="actions">
        <button>Satın Al</button>
      </div>
    `;
    row.querySelector("button").onclick = () => {
      if (state.player.money < it.finalPrice) return alert("Yetersiz para.");
      applyMoney(-it.finalPrice);
      addToInventoryStack(it.gives);
      renderAll();
    };
    el.buyList.appendChild(row);
  }
}

function renderMarketSell() {
  const sellables = state.player.inventory.filter(x => x.type === "sellable" && x.qty > 0);

  el.sellList.innerHTML = "";
  for (const s of sellables) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <div>
        <b>${s.name}</b><br/>
        <small>Adet: ${s.qty} | Birim Satış: ${s.sellPrice}</small>
      </div>
      <div class="actions">
        <button>Seç</button>
      </div>
    `;
    row.querySelector("button").onclick = () => {
      selectedSellItemId = s.id;
      el.sellSelected.textContent = s.name;
      el.sellMax.textContent = String(s.qty);
      el.sellQty.value = "1";
      updateSellTotal();
    };
    el.sellList.appendChild(row);
  }

  if (!selectedSellItemId && sellables[0]) {
    // otomatik seç
    selectedSellItemId = sellables[0].id;
    el.sellSelected.textContent = sellables[0].name;
    el.sellMax.textContent = String(sellables[0].qty);
    el.sellQty.value = "1";
    updateSellTotal();
  }

  if (sellables.length === 0) {
    selectedSellItemId = null;
    el.sellSelected.textContent = "Yok";
    el.sellMax.textContent = "0";
    el.sellQty.value = "1";
    el.sellTotal.textContent = "0";
  }
}

function updateSellTotal() {
  const item = state.player.inventory.find(x => x.id === selectedSellItemId && x.type === "sellable");
  if (!item) {
    el.sellTotal.textContent = "0";
    return;
  }
  const max = item.qty;
  let qty = parseInt(el.sellQty.value || "1", 10);
  if (Number.isNaN(qty) || qty < 1) qty = 1;
  if (qty > max) qty = max;
  el.sellQty.value = String(qty);

  el.sellTotal.textContent = String(qty * item.sellPrice);
}

function doSellSelected() {
  const item = state.player.inventory.find(x => x.id === selectedSellItemId && x.type === "sellable");
  if (!item) return;

  const max = item.qty;
  let qty = parseInt(el.sellQty.value || "1", 10);
  if (Number.isNaN(qty) || qty < 1) qty = 1;
  if (qty > max) qty = max;

  const total = qty * item.sellPrice;
  item.qty -= qty;
  applyMoney(total);

  // temizle
  if (item.qty <= 0) {
    selectedSellItemId = null;
  }
  renderAll();
}

function renderVsRooms() {
  el.roomList.innerHTML = "";
  for (const r of state.vs.rooms) {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <div>
        <b>Oda ${r.id}</b><br/>
        <small>${r.teamMode} | ${r.mode} | ${r.mapId} | Oyuncu: ${r.players} | ${r.started ? "Başladı" : "Lobby"}</small>
      </div>
      <div class="actions">
        <button>Katıl</button>
      </div>
    `;
    row.querySelector("button").onclick = () => api.vsJoin(r.id);
    el.roomList.appendChild(row);
  }
  if (state.vs.rooms.length === 0) {
    el.roomList.innerHTML = `<div class="muted">Oda yok. "Oda Oluştur" ile aç.</div>`;
  }
}

function renderVsRoomPanel() {
  const room = state.vs.room;
  if (!room) {
    el.roomPanel.innerHTML = `<div class="muted">Odaya girince burada detay gözükecek.</div>`;
    return;
  }

  const isHost = room.hostId === state.meId;

  const mapOptions = (state.vs.maps || []).map(m => `<option value="${m.id}" ${m.id===room.mapId?"selected":""}>${m.name}</option>`).join("");
  const modeOptions = [
    { id: "best_of_3", name: "Best of 3" },
    { id: "first_to_20", name: "İlk 20 Kill" }
  ].map(m => `<option value="${m.id}" ${m.id===room.mode?"selected":""}>${m.name}</option>`).join("");
  const teamModeOptions = [
    { id: "teams", name: "Takımlı" },
    { id: "ffa", name: "Herkes Tek" }
  ].map(m => `<option value="${m.id}" ${m.id===room.teamMode?"selected":""}>${m.name}</option>`).join("");

  const playersHtml = room.players.map(p => {
    const team = room.teamMode === "teams" ? (p.team || "-") : "—";
    const alive = room.started ? (p.alive ? "🟢" : "🔴") : "";
    return `<div class="row">
      <div>
        <b>${p.name}</b> ${alive}<br/>
        <small>ID: ${p.id} | Team: ${team} | K: ${p.kills} D: ${p.deaths}</small>
      </div>
      <div class="actions">
        ${room.started && p.id !== state.meId ? `<button data-kill="${p.id}">Test Kill</button>` : ""}
      </div>
    </div>`;
  }).join("");

  el.roomPanel.innerHTML = `
    <div><b>Oda:</b> ${room.id} ${isHost ? "(Host)" : ""}</div>
    <div class="panel" style="margin-top:10px;">
      <div style="display:flex; gap:10px; flex-wrap: wrap; align-items:center;">
        <label>Harita:
          <select id="selMap" ${isHost && !room.started ? "" : "disabled"}>${mapOptions}</select>
        </label>
        <label>Mod:
          <select id="selMode" ${isHost && !room.started ? "" : "disabled"}>${modeOptions}</select>
        </label>
        <label>Takım Modu:
          <select id="selTeamMode" ${isHost && !room.started ? "" : "disabled"}>${teamModeOptions}</select>
        </label>
        <button id="btnApplyCfg" ${isHost && !room.started ? "" : "disabled"}>Uygula</button>
      </div>
    </div>

    ${room.teamMode === "teams" && !room.started ? `
      <div class="panel">
        <div><b>Takım Seç</b></div>
        <button id="btnTeamA">Takım A</button>
        <button id="btnTeamB">Takım B</button>
      </div>
    ` : ""}

    <div class="panel">
      <div><b>Maç Durumu</b></div>
      <div>Started: ${room.started}</div>
      <div>Round: ${room.round}</div>
      <div>Round Wins: A ${room.roundWins?.A ?? 0} - B ${room.roundWins?.B ?? 0}</div>
      <div>Alive: A ${room.roundAlive?.A ?? 0} - B ${room.roundAlive?.B ?? 0}</div>
      <div>Target Kills: ${room.targetKills}</div>
      ${isHost && !room.started ? `<button id="btnStart">Başlat</button>` : ""}
      <button id="btnLeave">Odadan Çık</button>
    </div>

    <div class="panel">
      <div><b>Oyuncular</b></div>
      ${playersHtml}
    </div>
  `;

  // bind controls
  const btnLeave = document.getElementById("btnLeave");
  btnLeave.onclick = () => api.vsLeave();

  const btnStart = document.getElementById("btnStart");
  if (btnStart) btnStart.onclick = () => api.vsStart();

  const btnApplyCfg = document.getElementById("btnApplyCfg");
  if (btnApplyCfg) {
    btnApplyCfg.onclick = () => {
      const mapId = document.getElementById("selMap").value;
      const mode = document.getElementById("selMode").value;
      const teamMode = document.getElementById("selTeamMode").value;
      api.vsSetConfig({ mapId, mode, teamMode });
    };
  }

  const btnTeamA = document.getElementById("btnTeamA");
  const btnTeamB = document.getElementById("btnTeamB");
  if (btnTeamA) btnTeamA.onclick = () => api.vsSetTeam("A");
  if (btnTeamB) btnTeamB.onclick = () => api.vsSetTeam("B");

  document.querySelectorAll("[data-kill]").forEach(b => {
    b.onclick = () => api.vsTestKill(b.dataset.kill);
  });
}

function renderAll() {
  renderTopbar();
  renderNet();

  // per screen renders (cheap enough)
  renderStats();
  renderMarketBuy();
  renderMarketSell();
  renderVsRooms();
  renderVsRoomPanel();
}

// ---------- events ----------
el.btnStats.onclick = () => { setScreen(Screens.STATS); renderAll(); };
el.btnMarket.onclick = () => { setScreen(Screens.MARKET); renderAll(); };
el.btnVs.onclick = () => { setScreen(Screens.VS); api.vsList(); renderAll(); };

el.btnBackFromStats.onclick = () => { setScreen(Screens.MENU); renderAll(); };
el.btnBackFromMarket.onclick = () => { setScreen(Screens.MENU); renderAll(); };
el.btnBackFromVs.onclick = () => { setScreen(Screens.MENU); renderAll(); };

el.btnSetName.onclick = () => {
  const name = (el.nameInput.value || "").trim();
  if (name.length < 2) return alert("İsim en az 2 karakter olsun.");
  api.setName(name);
};

el.btnGainLevel.onclick = () => { gainLevelTest(); renderAll(); };

el.btnNextDay.onclick = () => {
  nextDay();
  renderAll();
};

el.sellQty.oninput = () => updateSellTotal();
el.btnSellConfirm.onclick = () => doSellSelected();

el.btnVsRefresh.onclick = () => api.vsList();
el.btnVsCreate.onclick = () => api.vsCreate();

// ---------- tick ----------
setInterval(() => {
  // bağlantı & oda listesi güncellesin (VS ekranındaysan)
  if (document.querySelector('[data-screen="vs"]').style.display === "block") {
    api.vsList();
  }
  renderAll();
}, 500);