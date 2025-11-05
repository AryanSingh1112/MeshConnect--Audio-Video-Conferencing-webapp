import { WebSocketServer } from "ws";
import { connectDB } from "./db.js";
import User from "./models/User.js";
import Meeting from "./models/Meeting.js";

await connectDB();

const wss = new WebSocketServer({ port: 8080 });
const rooms = {};

function generateId() {
  return Math.random().toString(36).substring(2, 9);
}

wss.on("connection", (ws) => {
  let userId = generateId();
  let currentRoom = null;

  ws.on("message", async (message) => {
    const data = JSON.parse(message);

    
    if (data.join && data.roomId) {
      currentRoom = data.roomId;
      if (!rooms[currentRoom]) {
        rooms[currentRoom] = {};
        await Meeting.create({
          roomId: currentRoom,
          title: `Meeting ${currentRoom}`,
          hostId: userId,
        });
      }
      rooms[currentRoom][userId] = ws;

      
      await User.create({
        userId,
        name: `User-${userId}`,
        email: `${userId}@meshconnect.local`,
        roomId: currentRoom,
      });

      
      await Meeting.findOneAndUpdate(
        { roomId: currentRoom },
        { $push: { participants: { userId } } }
      );

      
      const otherUsers = Object.keys(rooms[currentRoom]).filter(
        (id) => id !== userId
      );
      ws.send(JSON.stringify({ type: "users", userId, users: otherUsers }));


      otherUsers.forEach((id) => {
        if (rooms[currentRoom][id]) {
          rooms[currentRoom][id].send(
            JSON.stringify({ type: "new-user", userId })
          );
        }
      });
    }

   
    if (data.offer && data.targetId) {
      rooms[currentRoom]?.[data.targetId]?.send(
        JSON.stringify({ offer: data.offer, userId })
      );
    }
    if (data.answer && data.targetId) {
      rooms[currentRoom]?.[data.targetId]?.send(
        JSON.stringify({ answer: data.answer, userId })
      );
    }
    if (data.iceCandidate && data.targetId) {
      rooms[currentRoom]?.[data.targetId]?.send(
        JSON.stringify({ iceCandidate: data.iceCandidate, userId })
      );
    }

    
    if (data.endMeeting && currentRoom) {
      await Meeting.findOneAndUpdate(
        { roomId: currentRoom },
        { isActive: false, endedAt: new Date() }
      );
      await User.updateMany(
        { roomId: currentRoom, leftAt: { $exists: false } },
        { leftAt: new Date() }
      );

      Object.values(rooms[currentRoom]).forEach((socket) => {
        if (socket.readyState === socket.OPEN)
          socket.send(JSON.stringify({ endMeeting: true }));
      });
      delete rooms[currentRoom];
    }

    if (data.emoji && currentRoom) {
      Object.entries(rooms[currentRoom] || {}).forEach(([id, socket]) => {
        if (id !== userId && socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify({ emoji: data.emoji, userId }));
        }
      });
    }
  });

  ws.on("close", async () => {
    if (currentRoom && rooms[currentRoom]) {
      delete rooms[currentRoom][userId];
      await User.findOneAndUpdate({ userId }, { leftAt: new Date() });
      await Meeting.findOneAndUpdate(
        { roomId: currentRoom },
        { $pull: { participants: { userId } } }
      );

      Object.entries(rooms[currentRoom]).forEach(([id, socket]) => {
        if (socket.readyState === socket.OPEN)
          socket.send(JSON.stringify({ type: "user-left", userId }));
      });

      if (Object.keys(rooms[currentRoom]).length === 0) {
        delete rooms[currentRoom];
      }
    }
  });
});

console.log("✅ WebSocket signaling server running on ws://localhost:8080");
