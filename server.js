// Relais MemeBox : transmet chaque meme à tous les autres membres du même salon.
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: PORT, maxPayload: 15 * 1024 * 1024 });

function members(room) { return [...wss.clients].filter(c => c.room === room && c.readyState === 1); }
function sendCount(room) {
  if (!room) return;
  const list = members(room), msg = JSON.stringify({ type: 'count', count: list.length, names: list.map(c => c.name) });
  list.forEach(c => c.send(msg));
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'join') {
      const old = ws.room;
      ws.room = String(msg.room || '').trim().slice(0, 50);
      ws.name = String(msg.name || 'Anonyme').trim().slice(0, 30);
      ws.send(JSON.stringify({ type: 'joined', room: ws.room }));
      sendCount(old); sendCount(ws.room);
    } else if (msg.type === 'meme' && ws.room && typeof msg.image === 'string') {
      const out = JSON.stringify({
        type: 'meme', from: ws.name, image: msg.image,
        text: String(msg.text || '').slice(0, 200),
        duration: Math.min(Math.max(Number(msg.duration) || 5, 2), 15)
      });
      members(ws.room).forEach(c => { if (c !== ws) c.send(out); });
    }
  });
  ws.on('close', () => sendCount(ws.room));
});
console.log(`MemeBox relais en écoute sur le port ${PORT}`);
