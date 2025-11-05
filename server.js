
// Mesh signaling server: roomId -> { users: Map<userId, ws> }
const { v4: uuidv4 } = require('uuid');
const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 8080 });
const rooms = {};

wss.on('connection', (ws) => {
  ws.id = uuidv4();
  ws.roomId = null;
  ws.userId = ws.id;

  ws.on('message', (msg) => {
    let data;
    try { data = JSON.parse(msg); } catch { return; }
    const { roomId, offer, answer, iceCandidate, endMeeting, emoji, screenShare, join, userId, targetId } = data;
    if (!roomId) return;
    ws.roomId = roomId;
    if (!rooms[roomId]) rooms[roomId] = { users: new Map() };
    const room = rooms[roomId];

    // Handle join
    if (join) {
      room.users.set(ws.userId, ws);
      // Notify new user of all existing users
      const otherUserIds = Array.from(room.users.keys()).filter(id => id !== ws.userId);
      ws.send(JSON.stringify({ type: 'users', users: otherUserIds, userId: ws.userId }));
      // Notify others of new user
      room.users.forEach((u, id) => {
        if (id !== ws.userId) {
          u.send(JSON.stringify({ type: 'new-user', userId: ws.userId }));
        }
      });
      return;
    }

    // Relay offers/answers/ICE to target
    if (offer && targetId) {
      const target = room.users.get(targetId);
      if (target) target.send(JSON.stringify({ offer, userId: ws.userId }));
      return;
    }
    if (answer && targetId) {
      const target = room.users.get(targetId);
      if (target) target.send(JSON.stringify({ answer, userId: ws.userId }));
      return;
    }
    if (iceCandidate && targetId) {
      const target = room.users.get(targetId);
      if (target) target.send(JSON.stringify({ iceCandidate, userId: ws.userId }));
      return;
    }
    // End meeting
    if (endMeeting) {
      room.users.forEach((u) => u.send(JSON.stringify({ endMeeting: true })));
      room.users.forEach((u) => u.close());
      delete rooms[roomId];
      return;
    }
    // Emoji
    if (emoji) {
      room.users.forEach((u) => u.send(JSON.stringify({ emoji, userId: ws.userId })));
      return;
    }
    // Screen share
    if (screenShare) {
      room.users.forEach((u) => u.send(JSON.stringify({ screenShare, userId: ws.userId })));
      return;
    }
  });

  ws.on('close', () => {
    if (!ws.roomId) return;
    const room = rooms[ws.roomId];
    if (!room) return;
    room.users.delete(ws.userId);
    // Notify others user left
    room.users.forEach((u) => u.send(JSON.stringify({ type: 'user-left', userId: ws.userId })));
    if (room.users.size === 0) delete rooms[ws.roomId];
  });
});

console.log('Mesh signaling server running on ws://localhost:8080');
