import crypto from "crypto";

export const VS_MAPS = [
  { id: "courtyard", name: "Kule Avlusu", spawnCount: 8 },
  { id: "raidercamp", name: "Yağmacı Kampı", spawnCount: 8 },
  { id: "dungeoncircle", name: "Zindan Çemberi", spawnCount: 8 },
  { id: "canyon", name: "Kanyon", spawnCount: 8 }
];

export const VS_MODES = {
  BEST_OF_3: "best_of_3",
  FIRST_TO_20: "first_to_20"
};

export const VS_TEAM_MODES = {
  FFA: "ffa",
  TEAMS: "teams"
};

function makeSpawns(mapId) {
  // basit spawn listesi (gerçekte haritaya göre)
  const spawns = [];
  for (let i = 0; i < 8; i++) spawns.push({ x: i * 2, y: 0, z: 0 });
  return spawns;
}

export class VsRoom {
  constructor(hostId) {
    this.id = crypto.randomUUID().slice(0, 8);
    this.hostId = hostId;

    this.mapId = VS_MAPS[0].id;
    this.mode = VS_MODES.BEST_OF_3;
    this.teamMode = VS_TEAM_MODES.TEAMS;

    this.started = false;
    this.maxPlayers = 8;

    /** @type {Map<string, {id:string, name:string, team:'A'|'B'|null, kills:number, deaths:number, alive:boolean}>} */
    this.players = new Map();

    // best_of_3 state
    this.round = 1;
    this.roundWins = { A: 0, B: 0 };
    this.roundAlive = { A: 0, B: 0 };

    // first_to_20 / ffa
    this.targetKills = 20;

    // Shared match state
    this.spawns = makeSpawns(this.mapId);
  }

  addPlayer(p) {
    if (this.players.size >= this.maxPlayers) return false;
    this.players.set(p.id, {
      id: p.id,
      name: p.name || "Player",
      team: this.teamMode === VS_TEAM_MODES.TEAMS ? "A" : null,
      kills: 0,
      deaths: 0,
      alive: true
    });
    return true;
  }

  removePlayer(id) {
    this.players.delete(id);
    if (this.hostId === id) {
      // host ayrılırsa: ilk kalan host olur
      const first = this.players.keys().next().value;
      this.hostId = first || null;
    }
  }

  setConfig({ mapId, mode, teamMode }) {
    if (this.started) return false;
    if (mapId) this.mapId = mapId;
    if (mode) this.mode = mode;
    if (teamMode) this.teamMode = teamMode;

    // takım modu değişince takımları resetle
    for (const p of this.players.values()) {
      p.team = this.teamMode === VS_TEAM_MODES.TEAMS ? "A" : null;
      p.kills = 0;
      p.deaths = 0;
      p.alive = true;
    }
    this.resetMatchState();
    return true;
  }

  setTeam(playerId, team) {
    if (this.teamMode !== VS_TEAM_MODES.TEAMS) return false;
    const p = this.players.get(playerId);
    if (!p) return false;
    if (team !== "A" && team !== "B") return false;
    p.team = team;
    return true;
  }

  resetMatchState() {
    this.started = false;
    this.round = 1;
    this.roundWins = { A: 0, B: 0 };
    this.roundAlive = { A: 0, B: 0 };
    for (const p of this.players.values()) {
      p.kills = 0;
      p.deaths = 0;
      p.alive = true;
    }
    this.spawns = makeSpawns(this.mapId);
  }

  start() {
    if (this.started) return false;
    if (this.players.size < 2) return false;

    // Teams modunda: iki takımda da en az 1 kişi olsun
    if (this.teamMode === VS_TEAM_MODES.TEAMS) {
      let a = 0, b = 0;
      for (const p of this.players.values()) {
        if (p.team === "A") a++;
        if (p.team === "B") b++;
      }
      if (a === 0 || b === 0) return false;
    }

    this.started = true;
    this.round = 1;
    this.roundWins = { A: 0, B: 0 };
    this.beginRound();
    return true;
  }

  beginRound() {
    for (const p of this.players.values()) p.alive = true;

    if (this.teamMode === VS_TEAM_MODES.TEAMS) {
      let a = 0, b = 0;
      for (const p of this.players.values()) {
        if (p.team === "A") a++;
        if (p.team === "B") b++;
      }
      this.roundAlive = { A: a, B: b };
    } else {
      this.roundAlive = { A: 0, B: 0 };
    }
  }

  // Test için: bir oyuncuyu "kill" etmiş gibi say
  registerKill(killerId, victimId) {
    if (!this.started) return { ok: false, reason: "not_started" };

    const killer = this.players.get(killerId);
    const victim = this.players.get(victimId);
    if (!killer || !victim) return { ok: false, reason: "no_player" };
    if (!victim.alive) return { ok: false, reason: "victim_dead" };
    if (killerId === victimId) return { ok: false, reason: "self" };

    killer.kills += 1;
    victim.deaths += 1;
    victim.alive = false;

    // Win check
    if (this.teamMode === VS_TEAM_MODES.TEAMS) {
      const t = victim.team;
      if (t === "A") this.roundAlive.A = Math.max(0, this.roundAlive.A - 1);
      if (t === "B") this.roundAlive.B = Math.max(0, this.roundAlive.B - 1);

      // FIRST_TO_20: takım toplam kills veya oyuncu toplam? (ben takım toplam yaptım)
      if (this.mode === VS_MODES.FIRST_TO_20) {
        const totalA = this.totalKillsForTeam("A");
        const totalB = this.totalKillsForTeam("B");
        if (totalA >= this.targetKills) return this.finishMatch({ winner: "A", reason: "kills" });
        if (totalB >= this.targetKills) return this.finishMatch({ winner: "B", reason: "kills" });
      }

      // BEST_OF_3: round bitişi
      if (this.mode === VS_MODES.BEST_OF_3) {
        if (this.roundAlive.A === 0) return this.finishRound("B");
        if (this.roundAlive.B === 0) return this.finishRound("A");
      }
    } else {
      // FFA
      if (this.mode === VS_MODES.FIRST_TO_20) {
        if (killer.kills >= this.targetKills) return this.finishMatch({ winner: killerId, reason: "kills" });
      }
      if (this.mode === VS_MODES.BEST_OF_3) {
        // FFA best-of-3: basit bir yaklaşım: round sonunda hayatta kalan 1 kişi kazanır
        const alive = Array.from(this.players.values()).filter(p => p.alive);
        if (alive.length === 1) return this.finishRound(alive[0].id);
      }
    }

    return { ok: true };
  }

  totalKillsForTeam(team) {
    let sum = 0;
    for (const p of this.players.values()) if (p.team === team) sum += p.kills;
    return sum;
  }

  finishRound(winner) {
    // winner: 'A'|'B' veya FFA'da playerId
    if (this.teamMode === VS_TEAM_MODES.TEAMS) {
      if (winner === "A") this.roundWins.A += 1;
      if (winner === "B") this.roundWins.B += 1;

      // match bitti mi? (best of 3 => 2 kazanır)
      if (this.roundWins.A >= 2) return this.finishMatch({ winner: "A", reason: "rounds" });
      if (this.roundWins.B >= 2) return this.finishMatch({ winner: "B", reason: "rounds" });

      this.round += 1;
      this.beginRound();
      return { ok: true, event: "round_end", winner, round: this.round, roundWins: this.roundWins };
    }

    // FFA best-of-3: winner playerId -> puan tutmak için roundWins objesini farklı kullanabiliriz
    // Basit: roundWins.A = "winnerId list" gibi karmaşık yapmayalım, client sadece "round kazanan" görsün
    // 2 round alan kazanır:
    if (!this._ffaRoundWins) this._ffaRoundWins = new Map(); // playerId -> wins
    const cur = this._ffaRoundWins.get(winner) || 0;
    this._ffaRoundWins.set(winner, cur + 1);

    if ((this._ffaRoundWins.get(winner) || 0) >= 2) {
      return this.finishMatch({ winner, reason: "rounds" });
    }

    this.round += 1;
    this.beginRound();
    return { ok: true, event: "round_end", winner, round: this.round };
  }

  finishMatch({ winner, reason }) {
    this.started = false;
    return { ok: true, event: "match_end", winner, reason };
  }

  snapshot() {
    return {
      id: this.id,
      hostId: this.hostId,
      mapId: this.mapId,
      mode: this.mode,
      teamMode: this.teamMode,
      started: this.started,
      maxPlayers: this.maxPlayers,
      round: this.round,
      roundWins: this.roundWins,
      roundAlive: this.roundAlive,
      targetKills: this.targetKills,
      players: Array.from(this.players.values())
    };
  }
}