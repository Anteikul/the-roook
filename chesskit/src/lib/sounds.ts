const soundUrls = {
  move: "/sounds/move.mp3",
  capture: "/sounds/capture.mp3",
  illegalMove: "/sounds/error.mp3",
  check: "/sounds/check.wav",
  checkmate: "/sounds/checkmate.wav",
};
type Sound = keyof typeof soundUrls;
let context: AudioContext | undefined;
const buffers = new Map<Sound, Promise<AudioBuffer>>();

function load(ctx: AudioContext, sound: Sound) {
  let buffer = buffers.get(sound);
  if (!buffer) {
    buffer = fetch(soundUrls[sound])
      .then((response) => {
        if (!response.ok) throw new Error("Sound unavailable");
        return response.arrayBuffer();
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch((error) => {
        buffers.delete(sound);
        throw error;
      });
    buffers.set(sound, buffer);
  }
  return buffer;
}

// A remote move arrives outside a user gesture. Unlock audio while joining
// or interacting with the board, including on touch-only browsers.
export function enableBoardAudio() {
  const activate = () => {
    if (context?.state === "running") return;
    try {
      if (!context || context.state === "closed") context = new AudioContext();
      void context.resume().catch(() => {});
    } catch {
      // The board remains playable when Web Audio is unavailable.
    }
  };
  const events = ["pointerdown", "touchend", "keydown", "click"];
  for (const event of events) document.addEventListener(event, activate, true);
  return () => {
    for (const event of events) document.removeEventListener(event, activate, true);
  };
}

async function play(sound: Sound) {
  const ctx = context;
  if (!ctx) return;
  try {
    const buffer = await load(ctx, sound);
    // Never queue a backlog of remote moves while autoplay is blocked.
    if (ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const volume = ctx.createGain();
    volume.gain.value = 0.3;
    source.connect(volume);
    volume.connect(ctx.destination);
    source.start();
  } catch {
    // Network and decoder failures must not interrupt a move.
  }
}

export const playIllegalMoveSound = () => play("illegalMove");
export const playMoveSound = () => play("move");

// Both chess.js and the online service provide standard algebraic notation.
export function playSoundFromMove(san: string) {
  if (san.endsWith("#")) return play("checkmate");
  if (san.endsWith("+")) return play("check");
  return play(san.includes("x") ? "capture" : "move");
}
