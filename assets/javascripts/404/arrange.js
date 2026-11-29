import { VERSE, BUILD, CHORUS, FADE, SOLO } from './music.js'
import { random } from './rng.js'

export const NEXT = [
    [[VERSE, 0.6], [BUILD, 0.2], [SOLO, 0.2]],
    [[BUILD, 0.3], [CHORUS, 0.15], [SOLO, 0.35], [VERSE, 0.2]],
    [[CHORUS, 1]],
    [[SOLO, 0.25], [FADE, 0.3], [VERSE, 0.3], [BUILD, 0.15]],
    [[VERSE, 0.35], [SOLO, 0.3], [BUILD, 0.15], [CHORUS, 0.2]],
    [[VERSE, 0.3], [CHORUS, 0.2], [BUILD, 0.2], [FADE, 0.15], [SOLO, 0.15]]
]

export const pickNext = (idx, run) => {
    const options = NEXT[idx].filter(([n]) => !(n === idx && run >= 2))
    let r = random() * options.reduce((a, [, w]) => a + w, 0)
    for (const [n, w] of options) {
        r -= w
        if (r <= 0) return n
    }

    return options[options.length - 1][0]
}

