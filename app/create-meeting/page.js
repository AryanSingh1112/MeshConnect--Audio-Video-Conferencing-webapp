"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";

export default function CreateMeeting() {
  const router = useRouter();
  const [roomId, setRoomId] = useState("");

  const handleCreate = () => {
    const newRoomId = uuidv4();
    router.push(`/room/${newRoomId}`);
  };

  const handleJoin = () => {
    if (roomId.trim() === "") {
      alert("Please enter a Room ID to join");
      return;
    }
    router.push(`/room/${roomId}`);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center text-white overflow-hidden" style={{ background: 'transparent' }}>
      <div
        className="rounded-3xl border-amber-500 border-2 shadow-2xl p-10 max-w-md w-full flex flex-col items-center backdrop-blur-md"
        
      >
        <h1 className="text-4xl font-bold text-center mb-8" >
          Create or Join a Meeting
        </h1>
        <div className="flex flex-col gap-6 w-full">
          <button
            onClick={handleCreate}
            className="w-full transition-all cursor-pointer rounded-xl py-3 text-lg font-semibold shadow-md border border-blue-400 hover:bg-blue-400/10"

          >
            + Start New Meeting
          </button>
          <div className="flex gap-2 mt-4 w-full">
            <input
              type="text"
              placeholder="Enter Room ID to Join"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="flex-1 p-3 rounded-xl border-2 focus:border-blue-400 focus:outline-none text-white shadow-sm bg-transparent min-w-0"
            />
            <button
              onClick={handleJoin}
              className="px-5 py-2 rounded-xl text-sm font-semibold shadow-md border border-blue-400 hover:bg-blue-400/10 whitespace-nowrap"
            >
              Join
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
