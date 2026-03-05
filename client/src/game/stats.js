export const MAX_SKILL = 10;

export function upgradeCost(currentValue) {
  if (currentValue >= MAX_SKILL) return Infinity;
  return currentValue < 5 ? 1 : 2;
}

export function canUpgrade(player, key) {
  const current = player.skills[key];
  const cost = upgradeCost(current);
  return current < MAX_SKILL && player.skillPoints >= cost;
}

export function upgradeSkill(player, key) {
  if (!canUpgrade(player, key)) return false;

  const cost = upgradeCost(player.skills[key]);
  player.skillPoints -= cost;
  player.skills[key] += 1;
  return true;
}