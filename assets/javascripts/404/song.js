import { A, getAudio, makeSession, makeSec } from './audio.js'
import { AHEAD, SEC_SEC, INTRO, newSong } from './music.js'
import { SECTIONS, transition, variant } from './sections.js'
import { pickNext } from './arrange.js'
import { seedFrom, setSeed, newCode } from './rng.js'

export const S = {
    running: false,
    code: null,
    pump: 0,
    session: null,
    song: null,
    songEnd: 0,
    runStart: 0,
    pending: INTRO,
    lastIdx: -1,
    run: 0,
    queue: []
}

const fill = () => {
    if (!S.running) return
    const now = A.ac.currentTime
    if (S.songEnd - now > AHEAD) return
    const start = Math.max(S.songEnd, now + 0.05)
    const index = S.pending
    S.run = index === S.lastIdx ? S.run + 1 : 1
    S.lastIdx = index
    const next = pickNext(index, S.run)
    const sec = makeSec(S.session)
    SECTIONS[index](S.song, sec, start, variant())
    transition(sec, start, index, next)
    S.queue.push({ start, index })
    S.songEnd = start + SEC_SEC
    S.pending = next
}

export const startSong = (code = newCode()) => {
    if (!getAudio()) return null
    setSeed(seedFrom(code))
    S.code = code
    S.session = makeSession()
    S.song = newSong()
    S.running = true
    S.queue = []
    S.pending = INTRO
    S.lastIdx = -1
    S.run = 0
    S.songEnd = A.ac.currentTime + 0.08
    S.runStart = S.songEnd
    fill()
    S.pump = setInterval(fill, 150)
    return code
}

export const stopSong = () => {
    S.running = false
    clearInterval(S.pump)
    const old = S.session
    S.session = null
    old.out.gain.setTargetAtTime(0, A.ac.currentTime, 0.05)
    setTimeout(() => {
        for (const src of [...old.live]) {
            try { src.stop() }
            catch { }
        }
        old.out.disconnect()
    }, 500)
}

export const playhead = () => {
    const t = A.ac ? A.ac.currentTime : 0
    const live = S.running && !!A.ac
    let cur = null
    if (live) {
        while (S.queue.length > 1 && S.queue[1].start <= t) S.queue.shift()
        if (S.queue.length && S.queue[0].start <= t) cur = S.queue[0]
    }
    return { t, live, cur, pos: cur ? Math.min(0.9999, (t - cur.start) / SEC_SEC) : 0 }
}
