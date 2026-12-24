import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: true } });
app.use(express.static("public"));
app.get("/healthz", (_req, res) => res.status(200).json({ ok: true, game: "Brasil Realidade RP" }));

const players = new Map();
io.on("connection", socket => {
  const player = { id: socket.id, x: 0, z: 0, rotation: 0 };
  players.set(socket.id, player);
  socket.emit("world:init", [...players.values()]);
  socket.broadcast.emit("player:join", player);

  socket.on("player:move", data => {
    const p = players.get(socket.id);
    if (!p || !data) return;
    p.x = Number.isFinite(Number(data.x)) ? Math.max(-500, Math.min(500, Number(data.x))) : p.x;
    p.z = Number.isFinite(Number(data.z)) ? Math.max(-500, Math.min(500, Number(data.z))) : p.z;
    p.rotation = Number(data.rotation) || 0;
    socket.broadcast.emit("player:move", p);
  });

  socket.on("chat:message", message => {
    if (typeof message !== "string") return;
    const text = message.trim().slice(0, 160);
    if (text) io.emit("chat:message", { name: "Visitante", text });
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);
    io.emit("player:leave", socket.id);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, "0.0.0.0", () => console.log(`Brasil Realidade RP ouvindo na porta ${port}`));