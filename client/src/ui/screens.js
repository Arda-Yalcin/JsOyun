export const Screens = {
  MENU: "menu",
  STATS: "stats",
  SAVES: "saves",
  MULTI: "multi",
  MARKET: "market",
  VS: "vs",
  INGAME: "ingame"
};

let current = Screens.MENU;

export function setScreen(name) {
  current = name;
  document.querySelectorAll("[data-screen]").forEach(el => {
    el.style.display = (el.dataset.screen === name) ? "block" : "none";
  });
}

export function getScreen() {
  return current;
}