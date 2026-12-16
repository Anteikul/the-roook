"""Generate the two original attack cues in public/sounds using only Python."""
import math
from pathlib import Path
import struct
import wave

RATE = 24000
OUT = Path(__file__).resolve().parents[1] / "public" / "sounds"


def strike(t, freq, decay):
    if t <= 0:
        return 0
    phase = math.tau * freq * t
    attack = 1 - math.exp(-t * 800)
    return attack * (
        math.sin(phase) * math.exp(-t / decay)
        + 0.34 * math.sin(2.011 * phase) * math.exp(-2.5 * t / decay)
        + 0.18 * math.sin(3.96 * phase) * math.exp(-5 * t / decay)
    )


def render(name, duration, notes):
    frames = bytearray()
    for i in range(round(RATE * duration)):
        t = i / RATE
        value = sum(gain * strike(t-start, pitch, decay) for start, pitch, decay, gain in notes)
        fade = min(1, (duration - t) * 50)
        frames.extend(struct.pack("<h", round(27000 * math.tanh(value) * fade)))
    with wave.open(str(OUT / (name + ".wav")), "wb") as target:
        target.setparams((1, 2, RATE, 0, "NONE", "NONE"))
        target.writeframes(frames)


# A short rising pair for check, a falling cadence with a lower final note for mate.
render("check", 0.32, [(0, 587.33, 0.045, 0.86), (0.075, 880, 0.056, 0.72)])
render("checkmate", 0.70, [(0, 783.99, 0.065, 0.76), (0.11, 587.33, 0.07, 0.76),
                           (0.23, 392, 0.108, 0.83), (0.23, 196, 0.115, 0.32)])
