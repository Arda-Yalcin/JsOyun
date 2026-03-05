export const Screens = {
  MENU: "menu",
  STATS: "stats",
  MARKET: "market",
  VS: "vs"
};

let current = Screens.MENU;

export function setScreen(name) {
  current = name;
  document.querySelectorAll("[data-screen]").forEach(el => {
    el.style.display = (el.dataset.screen === name) ? "block" : "none";
  });
}

export function getScreen() { return current; }