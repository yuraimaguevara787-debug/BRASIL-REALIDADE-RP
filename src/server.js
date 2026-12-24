import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: true } });
app.use(express.static("public"));
app.use("/vendor", express.static("node_modules/three/build"));
app.get("/healthz", (_req, res) => res.status(200).json({ ok: true, game: "Brasil Realidade RP" }));

const serverNames = ["Brasil 1 · Principal", "Brasil 2 · Cidade", "Brasil 3 · Litoral", "Brasil 4 · Interior", "Brasil 5 · Roleplay"];
const worlds = new Map(serverNames.map((name, i) => [String(i + 1), new Map()]));
app.get("/api/servers", (_req, res) => res.json(serverNames.map((name, i) => ({ id: String(i + 1), name, region: "Brasil", players: worlds.get(String(i + 1)).size }))));

io.on("connection", socket => {
  const serverId = String(socket.handshake.auth?.serverId || "1");
  const players = worlds.get(serverId);
  if (!players) { socket.disconnect(true); return; }
  socket.data.serverId = serverId;
  socket.join("br-server-" + serverId);
  socket.data.name = String(socket.handshake.auth?.name || "Visitante").trim().slice(0,20) || "Visitante";
  const player = { id: socket.id, x: 0, z: 0, rotation: 0 };
  players.set(socket.id, player);
  socket.emit("world:init", [...players.values()]);
  socket.to("br-server-" + serverId).emit("player:join", player);

  socket.on("player:move", data => {
    const p = players.get(socket.id);
    if (!p || !data) return;
    p.x = Number.isFinite(Number(data.x)) ? Math.max(-1240, Math.min(1240, Number(data.x))) : p.x;
    p.z = Number.isFinite(Number(data.z)) ? Math.max(-1240, Math.min(1240, Number(data.z))) : p.z;
    p.rotation = Number(data.rotation) || 0;
    socket.to("br-server-" + serverId).emit("player:move", p);
  });

  socket.on("chat:message", message => {
    if (typeof message !== "string") return;
    const text = message.trim().slice(0, 160);
    if (text) io.to("br-server-" + serverId).emit("chat:message", { name: socket.data.name, text });
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);
    io.to("br-server-" + serverId).emit("player:leave", socket.id);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, "0.0.0.0", () => console.log(`Brasil Realidade RP ouvindo na porta ${port}`));
