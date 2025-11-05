import mongoose from "mongoose";

const participantSchema = new mongoose.Schema({
  userId: String, // same WS userId
  joinedAt: { type: Date, default: Date.now },
  leftAt: Date,
  screenShared: { type: Boolean, default: false },
});

const meetingSchema = new mongoose.Schema({
  roomId: { type: String, required: true },
  title: String,
  hostId: String,
  participants: [participantSchema],
  startedAt: { type: Date, default: Date.now },
  endedAt: Date,
  isActive: { type: Boolean, default: true },
});

export default mongoose.model("Meeting", meetingSchema);
