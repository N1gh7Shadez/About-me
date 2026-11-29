import { startSong, stopSong, S } from './song.js'
import { newCode } from './rng.js'

export const parsePlay = text => {
    const m = text.trim().match(/^\/?play(?:\s+(.+))?$/i)
    if (!m) return undefined
    return m[1] ? m[1].trim().slice(0, 40) : null
}

export const playGenerated = code => {
    if (S.running) stopSong()
    return startSong(code || newCode())
}

export const stopGenerated = () => (S.running) && stopSong()
