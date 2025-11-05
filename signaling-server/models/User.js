import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  userId: { type: String, required: true }, // WS userId
  name: String,
  email: String,
  roomId: String,
  joinedAt: { type: Date, default: Date.now },
  leftAt: Date,
});

export default mongoose.model("User", userSchema);
