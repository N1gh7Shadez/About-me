import { voice, noise } from './audio.js'
import { STEP, STEPS, BAR, every, hz, rnd, chance, pick } from './music.js'

export const kick = (sec, when, vol) => voice(sec, { when, dur: 0.12, from: 150, to: 42, vol, attack: 0.004, release: 0.05, human: 0 })
export const snare = (sec, when, vol) => {
    noise(sec, { when, dur: 0.15, vol, from: 3000, to: 1800, q: 1.5, rev: 0.25 })
    voice(sec, { when, dur: 0.08, from: 220, to: 130, type: 'triangle', vol: vol * 0.7, attack: 0.003, release: 0.04, human: 0.002 })
}

export const clap = (sec, when, vol) => {
    for (const d of [0, 0.012, 0.026]) noise(sec, { when: when + d, dur: 0.1, vol, from: 1500, q: 1.2, rev: 0.35 })
}

export const hat = (sec, when, vol, open = false) => noise(sec, { when, dur: open ? 0.22 : 0.05, vol, from: 7500, q: 0.7, type: 'highpass' })
export const crash = (sec, when) => noise(sec, { when, dur: 1.5, vol: 0.26, from: 5500, q: 0.5, type: 'highpass', rev: 0.45 })
export const riser = (sec, when, dur, peak) => noise(sec, { when, dur, vol: 0.012, volEnd: peak, from: 400, to: 7500, q: 2, rev: 0.3 })

const duck = (sec, when) => {
    sec.duck.gain.setValueAtTime(0.45, when)
    sec.duck.gain.linearRampToValueAtTime(1, when + 0.2)
}

export const drums = (sec, t0, p) => {
    const at = st => t0 + st * STEP
    for (const st of [...(p.kick || [])].sort((a, b) => a - b)) {
        kick(sec, at(st), p.kv ?? 0.9)
        duck(sec, at(st))
    }
    for (const st of p.snare || []) snare(sec, at(st), p.sv ?? 0.4)
    for (const st of p.clap || []) clap(sec, at(st), 0.14)
    for (const st of p.hat || []) hat(sec, at(st), (p.hv ?? 0.1) * (st % 4 === 0 ? 1 : 0.7))
    for (const st of p.open || []) hat(sec, at(st), (p.hv ?? 0.1) * 0.9, true)
}

export const pad = (sec, t0, chords, { vol = 0.06, attack = 0.35, sound, rev = 0.35 }) => {
    chords.forEach((c, b) => {
        for (const m of c.pad)
            voice(sec, { when: t0 + b * BAR, dur: BAR + 0.1, release: 0.45, from: hz(m), type: sound.type, cutoff: sound.cutoff, detune: sound.detune, vol, attack, rev, duck: true })
    })
}

export const bass = (sec, t0, chords, pattern, vol) => {
    chords.forEach((c, b) => {
        for (const [st, off, len] of pattern) {
            const when = t0 + (b * 16 + st) * STEP
            voice(sec, { when, dur: len * STEP + 0.03, release: 0.06, from: hz(c.root + off), type: 'triangle', vol, attack: 0.008, human: 0.002 })
            voice(sec, { when, dur: len * STEP + 0.03, release: 0.06, from: hz(c.root + off - 12), type: 'sine', vol: vol * 0.8, attack: 0.008, human: 0.002 })
        }
    })
}

export const arp = (sec, t0, chords, { n = 2, vol = 0.045, volEnd = vol, order = [0, 1, 2, 3, 2, 1], lift = 99 } = {}) => {
    for (const st of every(n)) {
        const chord = chords[Math.floor(st / 16)]
        const note = chord.arp[order[((st / n) | 0) % order.length]] + 12 + (st >= lift ? 12 : 0)
        voice(sec, { when: t0 + st * STEP, from: hz(note), type: 'square', cutoff: 2400, pluck: 0.14, attack: 0.004, vol: vol + (volEnd - vol) * (st / STEPS), rev: 0.3, echo: 0.35 })
    }
}

export const comp = (sec, t0, chords, vol = 0.035) => {
    chords.forEach((c, b) => {
        for (const st of [2, 6, 10, 14]) {
            if (!chance(0.8)) continue
            const when = t0 + (b * 16 + st) * STEP
            for (const m of c.pad) {
                voice(sec, { when, dur: STEP * 1.5, release: 0.05, from: hz(m + 12), type: 'sawtooth', cutoff: 1800, vol, attack: 0.005, rev: 0.25, echo: 0.2 })
            }
        }
    })
}

export const lead = (sec, t0, notes, { vol, type = 'square', cutoff = 3000, detune = 6, echo = 0.3, rev = 0.2, vib = 14 }) => {
    for (const [st, midi, len] of notes) {
        voice(sec, { when: t0 + st * STEP, dur: len * STEP, from: hz(midi), type, cutoff, detune, vol, attack: 0.01, release: 0.1, vibrato: len >= 4 ? vib : 0, rev, echo })
    }
}

export const bells = (sec, t0, notes, vol) => {
    for (const [st, midi] of notes) {
        const when = t0 + st * STEP
        voice(sec, { when, from: hz(midi), type: 'sine', vol, attack: 0.004, pluck: 1.1, rev: 0.7, echo: 0.5 })
        voice(sec, { when, from: hz(midi + 12), type: 'sine', vol: vol * 0.25, attack: 0.004, pluck: 0.5, rev: 0.7, echo: 0.5 })
    }
}

export const texture = (sec, t0, chords, kind) => {
    if (kind === 'marimba') {
        chords.forEach((c, b) => {
            for (let k = 0; k < 8; k++) {
                if (!chance(0.7)) continue
                const midi = c.arp[pick([0, 1, 2, 3])] + 12
                voice(sec, { when: t0 + (b * 16 + k * 2) * STEP, from: hz(midi), type: 'triangle', pluck: 0.25, attack: 0.003, vol: 0.05, rev: 0.25, echo: 0.2 })
            }
        })
    } else if (kind === 'bells') {
        const notes = []
        chords.forEach((c, b) => notes.push([b * 16, c.arp[2] + 12], [b * 16 + 8, c.arp[pick([0, 1, 3])] + 12]))
        bells(sec, t0, notes, 0.05)
    } else if (kind === 'vinyl') {
        noise(sec, { when: t0, dur: STEPS * STEP, vol: 0.006, volEnd: 0.006, from: 8000, q: 0.5, type: 'highpass' })
        for (let k = 0; k < 10; k++) {
            if (chance(0.6)) noise(sec, { when: t0 + rnd(0, STEPS * STEP), dur: 0.02, vol: 0.03, from: 4000, q: 2 })
        }
    }
}
