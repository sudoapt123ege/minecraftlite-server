import express from "express";
import { createServer } from "http";
import { WebSocketServer } from "ws";

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

// 80x80 map
const gridSize = 80;
let blocks = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));
let players = {}; // { id: { x, y } }

wss.on("connection", (ws) => {
  const id = Date.now() + "-" + Math.floor(Math.random() * 1000);
  const spawn = { x: Math.floor(gridSize / 2), y: Math.floor(gridSize / 2) };
  players[id] = spawn;

  console.log(`🟢 Player connected: ${id} at (${spawn.x},${spawn.y})`);

  ws.send(JSON.stringify({ type: "init", myId: id, blocks, players }));

  broadcast({ type: "join", id, pos: spawn }, ws);

  ws.on("message", (msg) => {
    let data;
    try { data = JSON.parse(msg.toString()); } catch { return; }

    if (data.type === "move") {
      players[id] = data.pos;
      console.log(`➡️ Player ${id} moved to (${data.pos.x},${data.pos.y})`);
      broadcast({ type: "move", id, pos: data.pos });
    }

    if (data.type === "block") {
      const { x, y, value } = data;
      if (x >= 0 && y >= 0 && x < gridSize && y < gridSize) {
        blocks[y][x] = value;
        console.log(`🧱 Block placed at (${x},${y}) by player ${id}, type: ${value}`);
        broadcast({ type: "block", x, y, value });
      }
    }
  });

  ws.on("close", () => {
    delete players[id];
    console.log(`🔴 Player disconnected: ${id}`);
    broadcast({ type: "leave", id });
  });
});

function broadcast(obj, except) {
  const msg = JSON.stringify(obj);
  wss.clients.forEach((client) => {
    if (client !== except && client.readyState === 1) {
      client.send(msg);
    }
  });
}

app.get("/", (req, res) => {
  res.send("✅ Minecraft Lite WebSocket Server is running!");
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
