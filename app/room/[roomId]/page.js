"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function RoomPage() {
  const { roomId } = useParams();
  const router = useRouter();

  // 🎙️ Speaking state & analyzers
  const [speaking, setSpeaking] = useState({}); // userId -> bool
  const localSpeaking = useRef(false);
  const audioAnalyzers = useRef({}); // userId -> {analyser, source, raf}

  // 🧍 User info
  const [userNames, setUserNames] = useState({});
  const [userId, setUserId] = useState(null);
  const [hostId, setHostId] = useState(null);
  const [users, setUsers] = useState([]);

  // 🎥 Media + connection
  const [streams, setStreams] = useState({});
  const [micOn, setMicOn] = useState(true);
  const [videoOn, setVideoOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [meetingEnded, setMeetingEnded] = useState(false);
  const [emoji, setEmoji] = useState(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [mediaError, setMediaError] = useState(null);

  const ws = useRef(null);
  const localStream = useRef(null);
  const peerConnections = useRef({});
  const localVideo = useRef(null);

  // 📛 Simulate unique user email for demo
  async function fetchUserEmail(userId) {
    if (!userId) return "unknown@example.com";
    if (userId.includes("@")) return userId;
    // Use last 6 chars of userId for uniqueness
    return `user${userId.slice(-6)}@example.com`;
  }

  useEffect(() => {
    async function updateNames() {
      const names = {};
      for (let i = 0; i < users.length; ++i) {
        const id = users[i];
  let email = await fetchUserEmail(id);
  names[id] = email;
      }
      setUserNames(names);
    }
    if (users.length > 0) updateNames();
  }, [users]);

  // 🎧 Audio activity detection
  function setupAudioActivity(id, stream) {
    if (!stream) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      function check() {
        analyser.getByteFrequencyData(data);
        const threshold = 30;
        const speakingNow = data.some((v) => v > threshold);
        if (id === "local") {
          if (localSpeaking.current !== speakingNow) {
            localSpeaking.current = speakingNow;
            setSpeaking((prev) => ({ ...prev, local: speakingNow }));
          }
        } else {
          setSpeaking((prev) => ({ ...prev, [id]: speakingNow }));
        }
        if (audioAnalyzers.current[id]) {
          audioAnalyzers.current[id].raf = requestAnimationFrame(check);
        }
      }

      audioAnalyzers.current[id] = {
        analyser,
        source,
        raf: requestAnimationFrame(check),
      };
    } catch (e) {
      console.error("Audio analyzer error:", e);
    }
  }

  // 🌐 Initialization
  useEffect(() => {
    let mounted = true;

    async function init() {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch (err) {
        // Graceful fallback: allow join with no media
        setMediaError(err);
        // Create a fake video track (disabled) to ensure mesh works
        const fakeStream = new MediaStream();
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 640; canvas.height = 480;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#222'; ctx.fillRect(0,0,640,480);
          const fakeTrack = canvas.captureStream().getVideoTracks()[0];
          fakeTrack.enabled = false;
          fakeStream.addTrack(fakeTrack);
        } catch {}
        stream = fakeStream;
      }
      if (!mounted) return;

      if (stream) {
        localStream.current = stream;
        if (localVideo.current) localVideo.current.srcObject = stream;
        setupAudioActivity("local", stream);
        // Set initial videoOn state
        const videoTrack = stream.getVideoTracks()[0];
        setVideoOn(videoTrack ? videoTrack.enabled : false);
      } else {
        // Should not reach here, but fallback
        localStream.current = new MediaStream();
      }

      ws.current = new WebSocket("ws://localhost:8080");
      ws.current.onopen = () => {
        ws.current.send(JSON.stringify({ join: true, roomId }));
      };

      ws.current.onmessage = async (event) => {
        const data = JSON.parse(event.data);

          if (data.type === "users") {
            setUserId(data.userId);
            setUsers(data.users);
            // Host is the user who created the room (first joiner, i.e., data.userId if users.length === 1)
            if (data.users.length === 1) {
              setHostId(data.userId);
            } else {
              setHostId(data.users[0]);
            }
            for (const remoteId of data.users) {
              await createPeerConnection(remoteId, true);
            }
          }

        if (data.type === "new-user") {
          setUsers((prev) => [...prev, data.userId]);
          await createPeerConnection(data.userId, false);
        }

        if (data.type === "user-left") {
          setUsers((prev) => prev.filter((id) => id !== data.userId));
          if (peerConnections.current[data.userId]) {
            peerConnections.current[data.userId].close();
            delete peerConnections.current[data.userId];
          }
          setStreams((prev) => {
            const copy = { ...prev };
            delete copy[data.userId];
            return copy;
          });
          if (audioAnalyzers.current[data.userId]) {
            cancelAnimationFrame(audioAnalyzers.current[data.userId].raf);
            audioAnalyzers.current[data.userId].analyser.disconnect();
            audioAnalyzers.current[data.userId].source.disconnect();
            delete audioAnalyzers.current[data.userId];
            setSpeaking((prev) => ({ ...prev, [data.userId]: false }));
          }
        }

        if (data.offer) await handleOffer(data.offer, data.userId);
        if (data.answer) await handleAnswer(data.answer, data.userId);
        if (data.iceCandidate)
          await handleIceCandidate(data.iceCandidate, data.userId);

        if (data.endMeeting) {
          setMeetingEnded(true);
          setTimeout(() => router.push("/"), 2000);
        }

        if (data.emoji) {
          setEmoji(data.emoji);
          setShowEmoji(true);
          setTimeout(() => setShowEmoji(false), 1500);
        }
      };
    }

    init();
    return () => {
      mounted = false;
      if (ws.current) ws.current.close();
      Object.values(audioAnalyzers.current).forEach(({ raf, analyser, source }) => {
        cancelAnimationFrame(raf);
        analyser.disconnect();
        source.disconnect();
      });
      audioAnalyzers.current = {};
    };
  }, [roomId, router]);

  async function createPeerConnection(remoteId, isInitiator) {
    if (peerConnections.current[remoteId]) return;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    peerConnections.current[remoteId] = pc;

    localStream.current.getTracks().forEach((track) =>
      pc.addTrack(track, localStream.current)
    );

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        ws.current.send(
          JSON.stringify({
            iceCandidate: event.candidate,
            roomId,
            targetId: remoteId,
          })
        );
      }
    };

    pc.ontrack = (event) => {
      setStreams((prev) => {
        if (!prev[remoteId]) setupAudioActivity(remoteId, event.streams[0]);
        return { ...prev, [remoteId]: event.streams[0] };
      });
    };

    if (isInitiator) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      ws.current.send(JSON.stringify({ offer, roomId, targetId: remoteId }));
    }
  }

  async function handleOffer(offer, remoteId) {
    const pc =
      peerConnections.current[remoteId] ||
      (await createPeerConnection(remoteId, false));
    await pc.setRemoteDescription(offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    ws.current.send(JSON.stringify({ answer, roomId, targetId: remoteId }));
  }

  async function handleAnswer(answer, remoteId) {
    const pc = peerConnections.current[remoteId];
    if (pc) await pc.setRemoteDescription(answer);
  }

  async function handleIceCandidate(candidate, remoteId) {
    const pc = peerConnections.current[remoteId];
    if (pc) await pc.addIceCandidate(candidate);
  }

  // 🎛️ Controls

  const toggleMic = () => {
    const audioTrack = localStream.current
      ?.getAudioTracks()
      ?.find((track) => track.kind === "audio");
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      setMicOn(audioTrack.enabled);
    }
  };

  // Video on/off toggle
  const toggleVideo = () => {
    const videoTrack = localStream.current
      ?.getVideoTracks()
      ?.find((track) => track.kind === "video");
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      setVideoOn(videoTrack.enabled);
    }
  };

  const toggleScreenShare = async () => {
    if (!screenSharing) {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = screenStream.getVideoTracks()[0];
      for (const pc of Object.values(peerConnections.current)) {
        const sender = pc.getSenders().find((s) => s.track.kind === "video");
        sender.replaceTrack(screenTrack);
      }
      screenTrack.onended = () => toggleScreenShare();
      setScreenSharing(true);
    } else {
      const camTrack = localStream.current
        .getVideoTracks()
        .find((t) => t.kind === "video");
      for (const pc of Object.values(peerConnections.current)) {
        const sender = pc.getSenders().find((s) => s.track.kind === "video");
        sender.replaceTrack(camTrack);
      }
      setScreenSharing(false);
    }
  };


  // Host ends meeting for all
  const endMeeting = () => {
    ws.current.send(JSON.stringify({ endMeeting: true, roomId }));
  };

  // Participant leaves meeting (only for themselves)
  const leaveMeeting = () => {
    ws.current.close();
    setMeetingEnded(true);
    setTimeout(() => router.push("/"), 1000);
  };

  const sendEmoji = (symbol) => {
    ws.current.send(JSON.stringify({ emoji: symbol, roomId }));
    setEmoji(symbol);
    setShowEmoji(true);
    setTimeout(() => setShowEmoji(false), 1500);
  };

  return (
  <div className="min-h-screen text-white flex flex-col items-center justify-between p-4 overflow-auto">
    {meetingEnded ? (
      <div className="text-2xl font-bold mt-20 animate-pulse">
        Meeting Ended
      </div>
    ) : (
      <>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 grow items-center justify-center place-items-center w-full mt-6">
          {/* Local User */}
          <div
            style={{
              aspectRatio: "1/1",
              maxHeight: 260,
              maxWidth: 260,
              border: speaking["local"]
                ? "4px solid #22c55e"
                : "4px solid #374151",
            }}
            className="rounded-2xl shadow-xl w-full flex flex-col items-center justify-center"
          >
            {mediaError ? (
              <div className="flex flex-col items-center justify-center h-full w-full text-center p-4">
                <span className="text-red-400 text-sm font-semibold">Camera/Mic unavailable</span>
                <span className="text-xs text-gray-400 mt-1">{mediaError.name === 'NotReadableError' ? 'Device is in use by another app or tab.' : mediaError.message}</span>
              </div>
            ) : (
              <video
                ref={localVideo}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover rounded-2xl"
              />
            )}
            <span className="mt-2 text-xs text-blue-300 max-w-[220px] truncate text-center block">You</span>
          </div>
          {/* Remote Users */}
          {users.map((id, idx) => {
            // Don't render local user in remote grid
            if (id === userId) return null;
            const stream = streams[id];
            // Check if remote video is available and enabled
            let videoEnabled = false;
            if (stream) {
              const videoTrack = stream.getVideoTracks()[0];
              videoEnabled = videoTrack && videoTrack.enabled;
            }
            return (
              <div key={id} className="flex flex-col items-center justify-center">
                <div
                  style={{
                    aspectRatio: "1/1",
                    maxHeight: 260,
                    maxWidth: 260,
                    border: speaking[id]
                      ? "4px solid #22c55e"
                      : "4px solid #374151",
                  }}
                  className="rounded-2xl shadow-lg w-full flex items-center justify-center bg-black"
                >
                  {stream && videoEnabled ? (
                    <video
                      autoPlay
                      playsInline
                      ref={(el) => {
                        if (el && streams[id] && !el.srcObject)
                          el.srcObject = streams[id];
                      }}
                      className="w-full h-full object-cover rounded-2xl"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-lg">
                      Video Off
                    </div>
                  )}
                </div>
                <span className="mt-2 text-xs text-green-300 max-w-[220px] truncate text-center block" title={userNames[id] || id}>
                  {userNames[id] || id}
                </span>
              </div>
            );
          })}
        </div>

          {/* 😄 Emoji */}
          {showEmoji && emoji && (
            <div className="absolute text-6xl animate-bounce bottom-28">
              {emoji}
            </div>
          )}

          {/* 🎛️ Controls */}
          <div className="flex flex-wrap gap-4 justify-center items-center mb-6 bg-gray-800/60 px-8 py-4 rounded-2xl shadow-lg backdrop-blur-md">

            <button
              onClick={toggleMic}
              className={`px-4 py-2 rounded-xl transition-all ${
                micOn
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-red-600 hover:bg-red-700"
              }`}
            >
              {micOn ? "Mic On " : "Mic Off 🔇"}
            </button>

            <button
              onClick={toggleVideo}
              className={`px-4 py-2 rounded-xl transition-all ${
                videoOn
                  ? "bg-green-500 hover:bg-green-600"
                  : "bg-gray-500 hover:bg-gray-600"
              }`}
            >
              {videoOn ? "Video On " : "Video Off "}
            </button>

            <button
              onClick={toggleScreenShare}
              className={`px-4 py-2 rounded-xl transition-all ${
                screenSharing
                  ? "bg-yellow-600 hover:bg-yellow-700"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              {screenSharing ? "Stop Share 🖥️" : "Share Screen"}
            </button>

            <button
              onClick={() => sendEmoji("👍")}
              className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-xl transition-all"
            >
              👍
            </button>

            <button
              onClick={() => sendEmoji("😂")}
              className="bg-pink-600 hover:bg-pink-700 px-4 py-2 rounded-xl transition-all"
            >
              😂
            </button>

            {hostId && userId ? (
              String(userId) === String(hostId) ? (
                <button
                  onClick={endMeeting}
                  className="bg-red-700 hover:bg-red-800 px-4 py-2 rounded-xl transition-all"
                >
                  End Meeting
                </button>
              ) : (
                <button
                  onClick={leaveMeeting}
                  className="bg-gray-700 hover:bg-gray-800 px-4 py-2 rounded-xl transition-all"
                >
                  Leave Meeting
                </button>
              )
            ) : null}
          </div>
        </>
      )}
    </div>
  );
} 
