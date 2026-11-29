let next = Math.random
export const random = () => next()

export const seedFrom = text => {
    let h = 2166136261
    for (const ch of String(text)) {
        h ^= ch.codePointAt(0)
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}

export const setSeed = seed => {
    let a = seed >>> 0
    next = () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const newCode = () => Math.floor(Math.random() * 36 ** 5).toString(36).padStart(5, '0')
