import { createPlayer, addXp } from "./ui.js";
import { computeDiscountForDay, generateDiscountDays } from "./shop.js";

export const state = {
  meId: null,
  meName: "Player",
  wsConnected: false,

  // player (local)
  player: createPlayer("local"),

  // day / discount system
  day: 1,
  discountDays: generateDiscountDays(), // set (includes day 5 + random days)
  discount: null, // { pct, reason } or null

  // market inventory (local test)
  marketStock: [],

  // VS
  vs: {
    rooms: [],
    maps: [],
    modes: [],
    teamModes: [],
    room: null,
    events: []
  }
};

export function recalcDiscount() {
  state.discount = computeDiscountForDay(state.day, state.discountDays);
}

export function nextDay() {
  state.day += 1;
  recalcDiscount();
}

export function gainLevelTest() {
  // Test: XP yerine direkt level atlatma gibi
  state.player.level += 1;
  state.player.skillPoints += 1;
}

export function giveTestLoot() {
  // Satılabilir itemlerden envantere koy (bulk sell test)
  const inv = state.player.inventory;
  // eşyalar stacklenmiş gibi sayılacak
  inv.push({ id: "gem", name: "Değerli Taş", type: "sellable", qty: 20, sellPrice: 25 });
  inv.push({ id: "relic", name: "Antik Parça", type: "sellable", qty: 7, sellPrice: 60 });
  inv.push({ id: "scrap", name: "Hurda", type: "sellable", qty: 15, sellPrice: 10 });
}

export function applyMoney(delta) {
  state.player.money = Math.max(0, state.player.money + delta);
}