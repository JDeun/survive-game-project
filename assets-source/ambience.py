"""Staging C ambience recipe (2026-12-30), trimmed to four roles.
Run with Python 3 + NumPy. Reconstruct full precision signals before encoding.
The original 16-bit render is only a regression check, never input to synthesis.
"""
import wave
from pathlib import Path
import numpy as np

SR = 48000
OUT = Path(__file__).parent / "audio"
RUNTIME = OUT.parent.parent / "prototype/assets/audio"
rng = np.random.default_rng(20261230)

def fft_shape(noise, shape_fn):
    """Circular filtering: output is periodic with len(noise)."""
    spec = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(len(noise), 1 / SR)
    return np.fft.irfft(spec * shape_fn(freqs), len(noise))

def band(f, lo, hi, soft=2.0):
    return 1.0 / (1.0 + (lo / np.maximum(f, 1.0)) ** soft) / (1.0 + (f / hi) ** soft)

def lowpass(f, fc, soft=2.0):
    return 1.0 / (1.0 + (f / fc) ** soft)

def periodic_env(n, cycles_amps_phases, base=1.0):
    t = np.arange(n) / n
    env = np.full(n, base, dtype=float)
    for cyc, amp, phase in cycles_amps_phases:
        env += amp * np.sin(2 * np.pi * (cyc * t) + phase)
    return np.maximum(env, 0.05)

def wrap_add(sig, event, start):
    n = len(sig)
    idx = (start + np.arange(len(event))) % n
    np.add.at(sig, idx, event)

def droplets(n, count, gain, seed):
    r = np.random.default_rng(seed)
    out = np.zeros(n)
    for _ in range(count):
        dur = int(r.uniform(0.008, 0.03) * SR)
        t = np.arange(dur) / SR
        fc = r.uniform(1800, 5200)
        ev = np.sin(2 * np.pi * fc * t) * np.exp(-t * r.uniform(180, 320))
        ev += 0.6 * r.standard_normal(dur) * np.exp(-t * 260)
        wrap_add(out, ev * gain * r.uniform(0.4, 1.0), int(r.integers(0, n)))
    return out

def norm_rms(x, target_db):
    rms = np.sqrt(np.mean(x ** 2))
    return x * (10 ** (target_db / 20) / rms)

def write24(path, x):
    a = (np.clip(x, -1, 1) * 8388607).astype("<i4").ravel()
    raw = a.view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(str(path), "wb") as w:
        w.setnchannels(x.shape[1] if x.ndim > 1 else 1)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(raw)

# ---------------- ambience: indoor (quiet room, wind leak, faint distant rain)
def indoor():
    n = 30 * SR
    chans = []
    common = fft_shape(rng.standard_normal(n), lambda f: lowpass(f, 160, 3))
    for ch in range(2):
        room = 0.9 * common + 0.35 * fft_shape(rng.standard_normal(n),
                                               lambda f: lowpass(f, 300, 2))
        leak = fft_shape(rng.standard_normal(n), lambda f: band(f, 280, 950, 2))
        leak *= periodic_env(n, [(2, 0.45, ch * 1.7), (3, 0.3, 0.6 + ch),
                                 (7, 0.15, 2.0)], base=0.85)
        rain = fft_shape(rng.standard_normal(n),
                         lambda f: band(f, 1100, 4200, 2))
        rain *= periodic_env(n, [(5, 0.2, ch)], base=0.9)
        chans.append(norm_rms(room, -38) + norm_rms(leak, -40)
                     + norm_rms(rain, -52))
    return np.column_stack(chans)

# ---------------- ambience: outdoor (wind + light rain)
def outdoor():
    n = 30 * SR
    chans = []
    for ch in range(2):
        wind = fft_shape(rng.standard_normal(n),
                         lambda f: band(f, 70, 850, 1.6) / np.sqrt(np.maximum(f, 40) / 40))
        wind *= periodic_env(n, [(2, 0.5, ch * 0.9), (3, 0.35, 1.2 + ch * 0.5),
                                 (8, 0.18, 0.3)], base=0.95)
        whistle = fft_shape(rng.standard_normal(n), lambda f: band(f, 850, 1900, 3))
        whistle *= periodic_env(n, [(3, 0.6, 2.4 + ch), (11, 0.25, 0.0)], base=0.7)
        rain = fft_shape(rng.standard_normal(n), lambda f: band(f, 1600, 9000, 1.8))
        rain *= periodic_env(n, [(4, 0.15, ch * 2.0)], base=0.95)
        rumble = fft_shape(rng.standard_normal(n), lambda f: lowpass(f, 110, 3))
        rumble *= periodic_env(n, [(2, 0.5, 0.4 + ch * 0.9)], base=0.9)
        chans.append(norm_rms(wind, -33) + norm_rms(whistle, -48)
                     + norm_rms(rain, -40) + norm_rms(rumble, -40)
                     + droplets(n, 260, 0.012, 100 + ch))
    return np.column_stack(chans)

def rain_loop():
    n = 8 * SR
    chans = []
    for ch in range(2):
        rain = fft_shape(rng.standard_normal(n), lambda f: band(f, 1400, 9500, 1.8))
        rain *= periodic_env(n, [(3, 0.12, ch * 1.3)], base=0.95)
        body = fft_shape(rng.standard_normal(n), lambda f: band(f, 300, 1400, 2))
        chans.append(norm_rms(rain, -36.3) + norm_rms(body, -48.3)
                     + droplets(n, 180, 0.0097, 700 + ch))  # ~-30 LUFS-I like env loops
    x = np.column_stack(chans)
    peak = np.max(np.abs(x)); cap = 10 ** (-9 / 20)
    if peak > cap:
        x *= cap / peak
    return x

def gust_band(lo, hi, seed):
    # Original fourth-order Butterworth bandpass, evaluated on an FFT grid
    # with a second of zero padding for the filter tail (no SciPy required).
    noise = np.random.default_rng(seed).standard_normal(int(4.5 * SR))
    n = len(noise) + SR
    low, high = np.tan(np.pi * np.array([lo, hi]) / SR)
    f = np.tan(np.pi * np.fft.rfftfreq(n)[1:])
    s = 1j * (f - low * high / f) / (high - low)
    spectrum = np.fft.rfft(noise, n)
    spectrum[0] = 0
    for pole in np.exp(1j * np.pi * np.arange(5, 12, 2) / 8):
        spectrum[1:] /= s - pole
    return np.fft.irfft(spectrum, n)[:len(noise)]


def wind_gust():
    def peak(x, db):
        return x * (10 ** (db / 20) / np.max(np.abs(x)))

    t = np.arange(int(4.5 * SR)) / SR
    env = np.sin(np.pi * t / 4.5) ** 1.6
    x = peak(np.column_stack([
        peak(gust_band(70, 900, 600 + ch), -4) * env +
        peak(gust_band(800, 1800, 610 + ch), -18) * env ** 2
        for ch in range(2)
    ]), -9)
    ramp = np.linspace(0, 1, 1440)[:, None]
    x[:1440] *= ramp
    x[-1440:] *= ramp[::-1]
    return x


def master(role, x):
    name = f"aud.ambience.{role}.v001"
    pcm16 = (x * 32767).astype("<i2").tobytes()
    if role.startswith("wind-gust"):
        with wave.open(str(RUNTIME / f"{name}.wav"), "wb") as w:
            w.setparams((2, 2, SR, len(x), "NONE", "PCM"))
            w.writeframes(pcm16)
    else:
        assert pcm16 == (RUNTIME / f"{name}.wav").read_bytes()[44:], name
    write24(OUT / f"{name}.master24.wav", x)


if __name__ == "__main__":
    # Fixed gains from the original staging loudness pass. Preserve RNG order.
    master("indoor.base", norm_rms(indoor(), -30) * 10 ** (-1.63 / 20))
    master("outdoor.base", norm_rms(outdoor(), -30) * 10 ** (-2.61 / 20))
    master("rain-loop.conditional", rain_loop())
    master("wind-gust.conditional", wind_gust() * 10 ** (-8.3 / 20))
