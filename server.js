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
  // Create unique player ID and spawn point
  const id = Date.now() + "-" + Math.floor(Math.random() * 1000);
  const spawn = { x: Math.floor(gridSize / 2), y: Math.floor(gridSize / 2) };
  players[id] = spawn;

  // Send the new player the current world + others
  ws.send(JSON.stringify({
    type: "init",
    myId: id,
    blocks,
    players
  }));

  // Tell others that a new player joined
  broadcast({
    type: "join",
    id,
    pos: spawn
  }, ws);

  // Handle messages from clients
  ws.on("message", (msg) => {
    let data;
    try {
      data = JSON.parse(msg.toString());
    } catch {
      return;
    }

    // Player movement
    if (data.type === "move" && players[id]) {
      players[id] = data.pos;
      broadcast({ type: "move", id, pos: data.pos });
    }

    // Block placement / break
    if (data.type === "block") {
      const { x, y, value } = data;
      if (x >= 0 && y >= 0 && x < gridSize && y < gridSize) {
        blocks[y][x] = value;
        broadcast({ type: "block", x, y, value });
      }
    }
  });

  // Player leaves
  ws.on("close", () => {
    delete players[id];
    broadcast({ type: "leave", id });
  });
});

// Broadcast helper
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
