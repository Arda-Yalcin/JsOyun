export function createPlayer(id) {
  return {
    id,
    level: 1,
    xp: 0,
    skillPoints: 0,
    skills: {
      agility: 0,   // çeviklik
      strength: 0,  // güç
      intellect: 0, // zeka
      stealth: 0    // gizlilik
    },
    money: 0,
    inventory: [],
    equipped: { weapon: null, armor: null },
    pos: { x: 0, y: 0, z: 0 },
    hp: 100
  };
}

// örnek level-up
export function addXp(player, amount) {
  player.xp += amount;
  const need = player.level * 100; // şimdilik basit
  if (player.xp >= need) {
    player.xp -= need;
    player.level += 1;
    player.skillPoints += 1; // senin kuralın
    return true;
  }
  return false;
}