export const BPM = 128
export const STEP = 60 / BPM / 4
export const BAR = STEP * 16
export const STEPS = 64
export const SEC_SEC = STEPS * STEP
export const AHEAD = SEC_SEC * 1.6

export const hz = m => 440 * 2 ** ((m - 69) / 12)
export const every = (n, from = 0, to = STEPS) => Array.from({ length: Math.ceil((to - from) / n) }, (_, i) => from + i * n)
export const bars = steps => [0, 1, 2, 3].flatMap(b => steps.map(s => b * 16 + s))
import { random } from './rng.js'

export const rnd = (a, b) => a + random() * (b - a)
export const chance = p => random() < p
export const pick = list => list[Math.floor(random() * list.length)]
export const jitter = amount => (random() * 2 - 1) * amount

export const INTRO = 0, VERSE = 1, BUILD = 2, CHORUS = 3, FADE = 4, SOLO = 5
export const NAMES = ['Intro', 'Verse', 'Build-up', 'Chorus', 'Fade', 'Solo']
export const CHORD = {
    Am: { root: 45, pad: [57, 60, 64], arp: [57, 60, 64, 69] },
    F: { root: 41, pad: [53, 57, 60], arp: [53, 57, 60, 65] },
    C: { root: 48, pad: [55, 60, 64], arp: [60, 64, 67, 72] },
    G: { root: 43, pad: [55, 59, 62], arp: [55, 59, 62, 67] },
    Dm: { root: 38, pad: [50, 53, 57], arp: [53, 57, 62, 65] },
    E: { root: 40, pad: [52, 56, 59], arp: [56, 59, 64, 68] }
}

export const PROGRESSIONS = [
    ['Am', 'F', 'C', 'G'],
    ['Am', 'G', 'F', 'E'],
    ['Am', 'F', 'G', 'Am'],
    ['Am', 'C', 'G', 'F'],
    ['Dm', 'Am', 'F', 'E'],
    ['Am', 'Dm', 'G', 'C']
]

export const SCALES = {
    minorPent: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10]
}

export const PAD_SOUNDS = [
    { type: 'sawtooth', cutoff: 1100, detune: 8 },
    { type: 'triangle', cutoff: 1800, detune: 6 },
    { type: 'square', cutoff: 800, detune: 4 }
]

export const SOLO_SOUNDS = [
    { type: 'square', cutoff: 3200, detune: 6, vib: 0, rev: 0.2, echo: 0.3 },
    { type: 'sawtooth', cutoff: 2200, detune: 8, vib: 14, rev: 0.25, echo: 0.35 },
    { type: 'triangle', cutoff: 4200, detune: 4, vib: 18, rev: 0.3, echo: 0.25 }
]

export const SUSTAIN = [[0, 0, 8], [8, 0, 8]]
export const GROOVE = [[0, 0, 4], [4, 0, 2], [6, 12, 2], [8, 0, 4], [12, 0, 2], [14, 7, 2]]
export const DRIVE = [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 12, 2], [8, 0, 2], [10, 0, 2], [12, 0, 2], [14, 7, 2]]
export const WALK = [[0, 0, 3], [4, 0, 2], [6, 7, 2], [8, 0, 3], [12, 12, 2], [14, 7, 2]]
export const PULSE = [[0, 0, 2], [4, 0, 2], [8, 0, 2], [12, 0, 2]]
export const BASS_LINES = [GROOVE, WALK, PULSE, DRIVE]
export const ARP_ORDERS = [[0, 1, 2, 3, 2, 1], [0, 2, 1, 3], [0, 1, 2, 3, 2, 1, 3, 2], [3, 2, 1, 0]]
export const HOOK = [
    [0, 76, 3], [3, 76, 1], [4, 79, 2], [6, 76, 2], [8, 74, 2], [10, 72, 2], [12, 69, 4],
    [16, 77, 3], [19, 77, 1], [20, 81, 2], [22, 77, 2], [24, 76, 2], [26, 72, 2], [28, 69, 4],
    [32, 79, 3], [35, 79, 1], [36, 84, 2], [38, 79, 2], [40, 76, 2], [42, 79, 2], [44, 76, 4],
    [48, 74, 2], [50, 79, 2], [52, 83, 3], [55, 81, 1], [56, 79, 2], [58, 74, 2], [60, 71, 2], [62, 76, 2]
]
export const CALL = [
    [0, 76, 3], [6, 72, 2], [8, 76, 2], [12, 74, 3],
    [16, 77, 3], [22, 72, 2], [24, 77, 2], [28, 76, 3],
    [32, 79, 3], [38, 76, 2], [40, 79, 2], [44, 81, 3],
    [48, 79, 3], [54, 74, 2], [56, 79, 2], [60, 83, 3]
]

export const shiftNotes = (notes, semis) => notes.map(([st, midi, len]) => [st, midi + semis, len])

const SOLO_LOW = 69
const SOLO_HIGH = 84

const RHYTHMS = [
    [0, 4, 8, 12],
    [0, 3, 6, 8, 12],
    [0, 2, 4, 6, 8, 10, 12, 14],
    [0, 6, 8, 10, 14],
    [0, 4, 6, 8, 12, 14],
    [0, 2, 6, 8, 12]
]

export const makeSolo = (chords, scaleName) => {
    const scale = SCALES[scaleName]
    const pool = []
    for (let m = SOLO_LOW; m <= SOLO_HIGH; m++) {
        if (scale.includes((((m - 69) % 12) + 12) % 12)) pool.push(m)
    }
    const nearest = target => {
        let best = 0
        for (let k = 1; k < pool.length; k++) {
            if (Math.abs(pool[k] - target) < Math.abs(pool[best] - target)) best = k
        }
        return best
    }
    const inRange = m => {
        let x = m
        while (x < SOLO_LOW) x += 12
        while (x > SOLO_HIGH) x -= 12
        return x
    }

    let idx = nearest(76)
    const notes = []
    for (let b = 0; b < 4; b++) {
        const tones = chords[b].arp.map(inRange)
        const onsets = pick(RHYTHMS)
        onsets.forEach((st, k) => {
            const next = onsets[k + 1] ?? 16
            if (k === 0 || chance(0.25)) idx = nearest(pick(tones))
            else idx = Math.min(pool.length - 1, Math.max(0, idx + pick([-3, -2, -1, -1, 1, 1, 2, 3])))
            notes.push([b * 16 + st, pool[idx], (next - st) * rnd(0.6, 1)])
        })
    }
    return notes
}

export const newSong = () => {
    const names = pick(PROGRESSIONS)
    return {
        names,
        chords: names.map(n => CHORD[n]),
        scale: pick(Object.keys(SCALES)),
        solo: pick(SOLO_SOUNDS)
    }
}
