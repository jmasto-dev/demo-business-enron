"""Sonification, pencil foley, silence, and French voiceover mix for Enron (30.0 s, 48 kHz)."""
import os, sys, json
import numpy as np
import soundfile as sf
import soxr

LIB = os.environ.get('LIB', '/home/devuser/lemo-opuscar')
sys.path.insert(0, LIB)
from core.audio.sfx import SR, add, bp, lp, noise, env_exp, norm, t_

HERE = os.path.dirname(os.path.abspath(__file__))
DUR = 30.0
N = int(round(DUR * SR))

def plonk(freq, dur=0.45, fm_idx=0.8):
    """Low-pass-gate plonk (sine + FM whose index rises with value)."""
    tt = t_(dur)
    mod = np.sin(2 * np.pi * freq * 2.0 * tt) * fm_idx * env_exp(dur, 0.08)
    sig = np.sin(2 * np.pi * freq * tt + mod) * env_exp(dur, dur * 0.35)
    return norm(lp(sig, min(8000, freq * 6))) * 0.45

def pencil_tap(dur=0.06):
    x = bp(noise(dur), 1200, 4500) * env_exp(dur, 0.01)
    x += np.sin(2 * np.pi * 240 * t_(dur)) * env_exp(dur, 0.015) * 0.4
    return norm(x) * 0.35

def paper_tear(dur=0.45):
    return norm(bp(noise(dur), 900, 5200) * env_exp(dur, 0.14)) * 0.48

def duck_env(vo_spans, fade=0.18, floor=0.22):
    env = np.ones(N, dtype=np.float32)
    f = int(fade * SR)
    for t0, t1 in vo_spans:
        i0, i1 = max(0, int(t0 * SR) - f), min(N, int(t1 * SR) + f)
        a0, a1 = max(0, int(t0 * SR)), min(N, int(t1 * SR))
        if a0 > i0: env[i0:a0] = np.minimum(env[i0:a0], np.linspace(1.0, floor, a0 - i0))
        env[a0:a1] = np.minimum(env[a0:a1], floor)
        if i1 > a1: env[a1:i1] = np.minimum(env[a1:i1], np.linspace(floor, 1.0, i1 - a1))
    return env

def main():
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    with open(os.path.join(HERE, 'lines.json'), encoding='utf-8') as f:
        lines = json.load(f)
    vo_buf = np.zeros((N, 2), dtype=np.float32)
    vo_spans = []
    for L in lines:
        w, sr = sf.read(os.path.join(HERE, 'voices', f"{L['id']}.wav"), dtype='float32')
        if w.ndim > 1: w = w.mean(axis=1)
        if sr != SR: w = soxr.resample(w, sr, SR)
        w = norm(np.tanh(w * 1.3) / 1.3) * 0.72
        add(vo_buf, w, L['t'], gain=1.0, pan=0.0)
        vo_spans.append((L['t'], L['t'] + len(w) / SR))

    with open(os.path.join(HERE, 'events.json'), encoding='utf-8') as f:
        events = json.load(f)['ev']

    mus = np.zeros((N, 2), dtype=np.float32)
    fol = np.zeros((N, 2), dtype=np.float32)

    # Subtle low bed before silence (0..19.5s) and after crash (21.0..30s)
    tt1 = t_(19.5)
    pad1 = np.sin(2 * np.pi * 65.4 * tt1) * 0.14 + np.sin(2 * np.pi * 130.8 * tt1) * 0.06
    add(mus, pad1 * np.sin(np.pi * tt1 / 19.5) ** 0.3, 0.0, gain=0.45, pan=0.0)

    tt2 = t_(9.0)
    pad2 = np.sin(2 * np.pi * 55.0 * tt2) * 0.18 + np.sin(2 * np.pi * 110.0 * tt2) * 0.08
    add(mus, pad2 * env_exp(9.0, 4.5), 21.0, gain=0.5, pan=0.0)

    for e in events:
        et, ty = e['t'], e['type']
        if ty == 'mark':
            v = e['val']
            freq = 160.0 + (v / 95.0) * 520.0
            add(mus, plonk(freq, 0.45, 0.4 + v / 60.0), et, gain=0.65, pan=-0.1)
            add(fol, pencil_tap(), et, gain=0.6, pan=0.1)
        elif ty == 'flip':
            add(fol, pencil_tap(0.08), et, gain=0.75, pan=0.2)
        elif ty == 'crash_start':
            add(fol, paper_tear(0.45), et, gain=0.85, pan=0.0)
        elif ty == 'bankrupt':
            add(mus, plonk(73.4, 1.4, 2.2), et, gain=0.9, pan=0.0)

    # Enforce hard digital silence on 19.5..21.0 s
    s0, s1 = int(19.5 * SR), int(21.0 * SR)
    mus[s0:s1] = 0.0
    fol[s0:s1] = 0.0

    duck = duck_env(vo_spans)
    mix = mus * duck[:, None] + fol * 0.65 + vo_buf
    peak = np.abs(mix).max()
    if peak > 0.92: mix *= 0.92 / peak
    out = os.path.join(HERE, 'out', 'mix.wav')
    sf.write(out, mix, SR, subtype='PCM_16')
    print(f'wrote {out} ({DUR}s)')

if __name__ == '__main__':
    main()
