// Relais MemeBox : transmet chaque meme aux autres membres du salon.
const { WebSocketServer } = require('ws');
const PORT = process.env.PORT || 8080;
const wss = new WebSocketServer({ port: PORT, maxPayload: 16 * 1024 * 1024 });
const POS = ['tl', 'tc', 'tr', 'ml', 'c', 'mr', 'bl', 'bc', 'br', 'full'];
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const KINDS = ['image', 'video', 'youtube', 'tiktok'];
const okMedia = v => typeof v === 'string' && /^(data:|https?:\/\/)/.test(v);

function members(room) { return [...wss.clients].filter(c => c.room === room && c.readyState === 1); }
function sendCount(room) {
  if (!room) return;
  const list = members(room);
  const msg = JSON.stringify({ type: 'count', count: list.length, names: list.map(c => c.name) });
  list.forEach(c => c.send(msg));
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'join') {
      const old = ws.room;
      ws.room = str(m.room, 50).trim();
      ws.anon = !!m.anon;
      ws.name = ws.anon ? 'Anonyme' : (str(m.name, 30).trim() || 'Sans nom');
      const av = m.avatar;
      ws.avatar = !ws.anon && typeof av === 'string' && av.length < 200000 && av.startsWith('data:image/') ? av : '';
      ws.send(JSON.stringify({ type: 'joined', room: ws.room }));
      if (old !== ws.room) sendCount(old);
      sendCount(ws.room);
    } else if (m.type === 'meme' && ws.room && (['youtube', 'tiktok'].includes(m.kind) ? /^[\w-]{6,30}$/.test(m.media) : okMedia(m.media))) {
      const out = JSON.stringify({
        type: 'meme', from: ws.name, avatar: ws.avatar, media: m.media,
        kind: KINDS.includes(m.kind) ? m.kind : 'image',
        start: Math.max(0, Math.floor(Number(m.start) || 0)),
        audio: okMedia(m.audio) ? m.audio : '',
        text: str(m.text, 200),
        position: POS.includes(m.position) ? m.position : 'c',
        duration: Math.min(Math.max(Number(m.duration) || 5, 2), 60)
      });
      members(ws.room).forEach(c => { if (c !== ws) c.send(out); });
    } // les messages "ping" servent juste à garder le serveur éveillé
  });
  ws.on('close', () => sendCount(ws.room));
});
console.log(`MemeBox relais en écoute sur le port ${PORT}`);
