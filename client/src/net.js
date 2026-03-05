import { state } from "./state.js";

let ws = null;

export function connect() {
  ws = new WebSocket("ws://localhost:8080");
  ws.onopen = () => { state.wsConnected = true; };
  ws.onclose = () => { state.wsConnected = false; };
  ws.onerror = () => { state.wsConnected = false; };

  ws.onmessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }

    if (msg.t === "welcome") {
      state.meId = msg.id;
      return;
    }
    if (msg.t === "me") {
      state.meName = msg.name;
      return;
    }
    if (msg.t === "vs_rooms") {
      state.vs.rooms = msg.rooms || [];
      state.vs.maps = msg.maps || [];
      state.vs.modes = msg.modes || [];
      state.vs.teamModes = msg.teamModes || [];
      return;
    }
    if (msg.t === "vs_joined") {
      // room snapshot will come via vs_room
      return;
    }
    if (msg.t === "vs_left") {
      state.vs.room = null;
      return;
    }
    if (msg.t === "vs_room") {
      state.vs.room = msg.room;
      return;
    }
    if (msg.t === "vs_event") {
      state.vs.events.push(msg.event);
      return;
    }
    if (msg.t === "err") {
      alert(msg.message || "Hata");
      return;
    }
  };
}

function send(obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}

export const api = {
  setName(name) { send({ t: "set_name", name }); },
  vsList() { send({ t: "vs_list" }); },
  vsCreate() { send({ t: "vs_create" }); },
  vsJoin(roomId) { send({ t: "vs_join", roomId }); },
  vsLeave() { send({ t: "vs_leave" }); },
  vsSetConfig(cfg) { send({ t: "vs_set_config", ...cfg }); },
  vsSetTeam(team) { send({ t: "vs_set_team", team }); },
  vsStart() { send({ t: "vs_start" }); },
  vsTestKill(victimId) { send({ t: "vs_test_kill", victimId }); }
};