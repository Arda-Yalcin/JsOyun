export function createPlayer(id) {
  return {
    id,
    level: 1,
    xp: 0,
    skillPoints: 0,
    skills: { agility: 0, strength: 0, intellect: 0, stealth: 0 },
    money: 0,
    inventory: [], // stack items: {id,name,type,qty,sellPrice}
    owned: {
      // permanent unlock: başlangıç +1 (tek sefer)
      startPlusOneOwned: false
    }
  };
}