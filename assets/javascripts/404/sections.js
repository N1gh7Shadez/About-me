import { STEP, STEPS, SEC_SEC, every, bars, pick, chance, HOOK, CALL, SUSTAIN, DRIVE, BASS_LINES, ARP_ORDERS, PAD_SOUNDS, makeSolo, shiftNotes, INTRO, VERSE, BUILD, CHORUS, FADE, SOLO } from './music.js'
import { pad, bass, arp, lead, bells, comp, texture, drums, riser, crash, snare } from './instruments.js'

const BROKEN = { kick: bars([0, 10]), snare: bars([4, 12]), hat: every(2).filter(s => s % 16 !== 14), open: bars([14]), kv: 0.8, sv: 0.32, hv: 0.1 }
const SKANK = { kick: bars([0, 6, 10]), clap: bars([4, 12]), hat: every(2), open: bars([14]), kv: 0.8, hv: 0.1 }
const FOUR = { kick: every(4), snare: bars([4, 12]), clap: bars([4, 12]), hat: every(2).filter(s => s % 16 !== 14), open: bars([14]), kv: 0.9, sv: 0.38, hv: 0.12 }

export const variant = () => ({
    // random choice
    pad: pick(PAD_SOUNDS),
    bass: pick(BASS_LINES),
    arp: pick(ARP_ORDERS),
    texture: pick(['marimba', 'bells', 'vinyl', 'none']),
    comp: chance(0.5),
    shift: pick([0, 0, 0, 2, -2]),
    kit: pick([BROKEN, SKANK])
})

/*
* c = chords scale solo
* sec = audio bus
* t0 = start time
* v = variant()
*/
export const SECTIONS = [
    (c, sec, t0, v) => { // INTRO
        pad(sec, t0, c.chords, { vol: 0.07, attack: 0.5, sound: v.pad })
        bass(sec, t0, c.chords, SUSTAIN, 0.28)
        arp(sec, t0, c.chords, { n: 2, vol: 0.04, order: v.arp })
        texture(sec, t0, c.chords, v.texture)
        drums(sec, t0, { kick: every(4, 32), kv: 0.5, hat: every(4, 18), hv: 0.06 })
    },
    (c, sec, t0, v) => { // VERSE
        pad(sec, t0, c.chords, { vol: 0.06, sound: v.pad })
        bass(sec, t0, c.chords, v.bass, 0.34)
        arp(sec, t0, c.chords, { n: 2, vol: 0.035, order: v.arp })
        if (v.comp) comp(sec, t0, c.chords, 0.035)
        lead(sec, t0, CALL, { vol: 0.09, type: 'triangle', cutoff: 2600, detune: 5, echo: 0.4 })
        drums(sec, t0, v.kit)
    },
    (c, sec, t0, v) => { // BUILD-UP
        pad(sec, t0, c.chords, { vol: 0.06, sound: v.pad })
        bass(sec, t0, c.chords, DRIVE, 0.36)
        arp(sec, t0, c.chords, { n: 1, vol: 0.03, volEnd: 0.085, order: v.arp, lift: 32 })
        riser(sec, t0, SEC_SEC, 0.26)
        drums(sec, t0, { kick: every(4), kv: 0.7, hat: every(2), hv: 0.08 })
        const roll = [4, 12, 20, 28, ...every(4, 32, 48), ...every(2, 48, 56), ...every(1, 56)]
        for (const st of roll) snare(sec, t0 + st * STEP, 0.14 + 0.3 * (st / STEPS))
    },
    (c, sec, t0, v) => { // CHORUS
        crash(sec, t0)
        pad(sec, t0, c.chords, { vol: 0.075, sound: v.pad })
        bass(sec, t0, c.chords, DRIVE, 0.4)
        arp(sec, t0, c.chords, { n: 2, vol: 0.032, order: [0, 1, 2, 3, 2, 1, 3, 2] })
        lead(sec, t0, shiftNotes(HOOK, v.shift), { vol: 0.15 })
        drums(sec, t0, FOUR)
    },
    (c, sec, t0, v) => { // FADE
        pad(sec, t0, c.chords, { vol: 0.1, attack: 0.6, sound: v.pad })
        bass(sec, t0, c.chords, SUSTAIN, 0.26)
        bells(sec, t0, shiftNotes(HOOK, v.shift), 0.07)
        arp(sec, t0, c.chords, { n: 4, vol: 0.03, order: v.arp })
        drums(sec, t0, { kick: [0, 32], kv: 0.4, hat: every(4, 2), hv: 0.04 })
    },
    (c, sec, t0, v) => { // SOLO
        pad(sec, t0, c.chords, { vol: 0.055, sound: v.pad })
        bass(sec, t0, c.chords, v.bass, 0.3)
        arp(sec, t0, c.chords, { n: 4, vol: 0.03, order: v.arp })
        comp(sec, t0, c.chords, 0.03)
        lead(sec, t0, makeSolo(c.chords, c.scale), { ...c.solo, vol: 0.13 })
        drums(sec, t0, v.kit)
    }
]

export const transition = (sec, t0, from, to) => {
    const at = st => t0 + st * STEP
    if (from === BUILD) return
    if (to === CHORUS) {
        if (from === CHORUS) {
            for (let st = 56; st < 64; st++) snare(sec, at(st), 0.12 + 0.18 * ((st - 56) / 8))
        } else {
            const rise = from === FADE ? 32 : 16
            riser(sec, at(64 - rise), rise * STEP, 0.24)
            for (let st = 56; st < 64; st++) snare(sec, at(st), 0.12 + 0.22 * ((st - 56) / 8))
        }
    } else if (to === FADE) {
        for (const g of [sec.dry, sec.rev, sec.echo]) {
            g.gain.setValueAtTime(1, at(48))
            g.gain.linearRampToValueAtTime(0.3, at(64))
        }
    } else if (to === SOLO) {
        for (const st of [60, 62, 63]) snare(sec, at(st), 0.16)
    } else if (from === CHORUS) {
        for (const st of [58, 60, 62, 63]) snare(sec, at(st), 0.22)
    }
}
