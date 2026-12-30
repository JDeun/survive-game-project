"""'Til When? Original shared theme, 72 bpm, 4/4. No samples or presets."""
import wave
import numpy as np
from ambience import OUT, RUNTIME, SR, write24

BEAT = SR * 60 // 72
FRAMES = 64 * BEAT


def voice(pitch, beats, bowed):
    n = int(beats * BEAT)
    t = np.arange(n) / SR
    phase = 2 * np.pi * 440 * 2 ** ((pitch - 69) / 12) * t
    if bowed:
        phase += 0.055 * np.sin(2 * np.pi * 4.7 * t)
        bow = sum(g * np.sin(i * phase) for i, g in enumerate([1, .42, .23, .08, .046], 1))
        return bow * np.sin(np.pi * t / (n / SR)) ** 1.6
    # Soft hammer, inharmonic upper partials and a slowly beating second string.
    note = np.sin(phase) + .44 * np.sin(phase * 1.0017)
    for ratio, gain in [(2.001, .43), (3.006, .29), (4.014, .13), (6.04, .08)]:
        note += gain * np.sin(phase * ratio) * np.exp(-.65 * ratio * t)
    return note * (1 - np.exp(-110 * t)) * np.exp(-1.4 * t) * np.minimum(1, (n / SR - t) * 5)


def section(role):
    mix = np.zeros((FRAMES, 2))
    tension, recovery = role == 'tension', role == 'recovery'

    def add(start, pitch, beats, level, pan, bowed=False):
        tone = voice(pitch, beats, bowed)
        idx = (int(start * BEAT) + np.arange(len(tone))) % FRAMES
        mix[idx] += tone[:, None] * level * np.sqrt([1 - pan, 1 + pan])

    # Eight overlapping two-bar breaths. The last crosses the loop boundary.
    bass = [38, 38, 34, 36, 38, 33, 34, 33] if not tension else [38, 33, 38, 39, 38, 33, 34, 33]
    for i, root in enumerate(bass):
        add(8 * i - 1, root, 11, .37 if tension else .3, -.12, True)
        interval = (19 if recovery else 7) if i != 3 else (11 if tension else 14)
        add(8 * i + .5, root + interval, 8.75, .125, .28, True)
        if tension:
            add(8 * i + 2.75, 45, 2.25, .19, -.24)
            add(8 * i + 5.5, 46 if i % 2 else 50, 1.75, .12, .23)
        elif recovery and i in (1, 3, 5, 7):
            add(8 * i + 1, [65, 64, 67, 64][i // 2], 7, .09, -.33, True)

    for i, start in enumerate([1.5, 18, 32.75, 50]):
        notes = [(57, 62, 60, 53), (57, 62, 64, 60), (57, 62, 60, 53), (53, 57, 55, 50)][i]
        for j, pitch in enumerate(notes):
            at = start + [0, 1.75, 2.5, 5.25][j] * (.72 if tension else 1)
            shift = -12 if tension else 12 if recovery and i in (1, 2) else 0
            add(at, pitch + shift, 1.4 if tension else 4.5,
                [.39, .33, .24, .29][j], [-.24, .15, .29, -.15][j])
        if not tension:
            add(start + 8.25, notes[1] - 12, 4, .17, -.25)
            if recovery:
                add(start + 9.5, notes[0] + 7, 4, .17, .35)

    # Circular early reflections retain the tails from the preceding iteration.
    dry = mix.copy()
    for ms, gain in [(43, .14), (89, .1), (167, .07), (337, .045), (561, .025)]:
        mix += gain * np.roll(dry[:, ::-1], ms * 48, axis=0)
    return mix * min(.59 / np.max(np.abs(mix)), .058 / np.sqrt(np.mean(mix ** 2)))


if __name__ == '__main__':
    for role in ('neutral', 'tension', 'recovery'):
        x = section(role) * (10 ** (1.2 / 20) if role == 'tension' else 1)
        name = f'aud.music.shared-theme.{role}.v001'
        assert x.shape == (2560000, 2) and np.max(np.abs(x[0] - x[-1])) < .005
        print(role, 'RMS, sample peak dBFS', 20 * np.log10([np.sqrt(np.mean(x*x)), np.max(np.abs(x))]))
        write24(OUT / f'{name}.master24.wav', x)
        with wave.open(str(RUNTIME / f'{name}.wav'), 'wb') as w:
            w.setparams((2, 2, SR, FRAMES, 'NONE', 'PCM'))
            w.writeframes((x * 32767).astype('<i2').tobytes())
