import { WebSocketServer } from "ws";

const wss = new WebSocketServer({ port: 8080 });
const players = new Map(); // id -> state

wss.on("connection", (ws) => {
  const id = crypto.randomUUID();
  players.set(id, { id, x: 0, y: 0, z: 0 });

  ws.send(JSON.stringify({ t: "welcome", id }));

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.t === "move") {
      const p = players.get(id);
      if (!p) return;
      p.x = msg.x; p.y = msg.y; p.z = msg.z;
    }
  });

  ws.on("close", () => {
    players.delete(id);
  });
});

// 20 tick broadcast
setInterval(() => {
  const snapshot = Array.from(players.values());
  const payload = JSON.stringify({ t: "state", players: snapshot });
  wss.clients.forEach(c => c.readyState === 1 && c.send(payload));
}, 50);