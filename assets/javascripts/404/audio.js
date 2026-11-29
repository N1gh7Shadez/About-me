import { STEP, jitter, rnd } from './music.js'

export const A = { ac: null, master: null, analyser: null, noiseBuffer: null, impulse: null }
export const VOL = { level: 0.1, muted: false }
export const outGain = () => (VOL.muted ? 0 : 0.26 * (VOL.level / 0.1) ** 0.7)
export const applyVolume = () => (A.master) && A.master.gain.setTargetAtTime(outGain(), A.ac.currentTime, 0.02)

export const getAudio = () => {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    if (!A.ac) {
        const ac = new Ctx()
        const master = ac.createGain()
        master.gain.value = outGain()
        const comp = ac.createDynamicsCompressor()
        comp.threshold.value = -16
        comp.knee.value = 14
        comp.ratio.value = 5
        comp.attack.value = 0.004
        comp.release.value = 0.18
        const analyser = ac.createAnalyser()
        analyser.fftSize = 1024
        const silent = ac.createGain()
        silent.gain.value = 0
        master.connect(comp)
        comp.connect(ac.destination)
        comp.connect(analyser)
        analyser.connect(silent)
        silent.connect(ac.destination)

        const noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
        const n = noiseBuffer.getChannelData(0)
        for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1

        const len = Math.floor(ac.sampleRate * 2.2)
        const impulse = ac.createBuffer(2, len, ac.sampleRate)
        for (let c = 0; c < 2; c++) {
            const d = impulse.getChannelData(c)
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
        }
        Object.assign(A, { ac, master, analyser, noiseBuffer, impulse })
    }
    if (A.ac.state === 'suspended') A.ac.resume()
    return A.ac
}

export const makeSession = () => {
    const ac = A.ac
    const out = ac.createGain()
    out.connect(A.master)

    const reverbIn = ac.createGain()
    const conv = ac.createConvolver()
    const reverbOut = ac.createGain()
    conv.buffer = A.impulse
    reverbOut.gain.value = 0.7
    reverbIn.connect(conv)
    conv.connect(reverbOut)
    reverbOut.connect(out)

    const echoIn = ac.createGain()
    const delay = ac.createDelay(1)
    const dark = ac.createBiquadFilter()
    const feedback = ac.createGain()
    const echoOut = ac.createGain()
    delay.delayTime.value = STEP * 3
    dark.type = 'lowpass'
    dark.frequency.value = 2400
    feedback.gain.value = 0.36
    echoOut.gain.value = 0.8
    echoIn.connect(delay)
    delay.connect(dark)
    dark.connect(feedback)
    feedback.connect(delay)
    dark.connect(echoOut)
    echoOut.connect(out)
    echoOut.connect(reverbIn)

    return { out, reverbIn, echoIn, live: new Set() }
}

export const makeSec = session => {
    const ac = A.ac
    const sec = {
        dry: ac.createGain(),
        rev: ac.createGain(),
        echo: ac.createGain(),
        duck: ac.createGain(),
        live: session.live
    }
    sec.dry.connect(session.out)
    sec.rev.connect(session.reverbIn)
    sec.echo.connect(session.echoIn)
    sec.duck.connect(sec.dry)
    return sec
}

const track = (sec, src) => {
    sec.live.add(src)
    src.onended = () => sec.live.delete(src)
}

const send = (node, sec, rev, echo) => {
    const ac = A.ac
    if (rev) {
        const g = ac.createGain()
        g.gain.value = rev
        node.connect(g)
        g.connect(sec.rev)
    }
    if (echo) {
        const g = ac.createGain()
        g.gain.value = echo
        node.connect(g)
        g.connect(sec.echo)
    }
}

export const voice = (sec, o) => {
    const ac = A.ac
    const { dur = 0, from, to = from, type = 'sine', vol = 0.3, attack = 0.01, release = 0.08, pluck = 0,
        cutoff = 0, detune = 0, vibrato = 0, rev = 0, echo = 0, duck = false, human = 0.004 } = o
    const when = o.when + (human ? jitter(human) : 0)
    const count = detune ? 2 : 1
    const peak = (vol * rnd(0.92, 1.08)) / Math.sqrt(count)
    const end = pluck ? when + attack + pluck : when + dur + release

    const gain = ac.createGain()
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(peak, when + attack)
    if (!pluck) gain.gain.setValueAtTime(peak, Math.max(when + attack + 0.001, when + dur))
    gain.gain.exponentialRampToValueAtTime(0.0001, end)

    let head = gain
    if (cutoff) {
        const filter = ac.createBiquadFilter()
        filter.type = 'lowpass'
        if (pluck) {
            filter.frequency.setValueAtTime(cutoff * 2.2, when)
            filter.frequency.exponentialRampToValueAtTime(cutoff, when + pluck * 0.5)
        } else filter.frequency.value = cutoff
        filter.connect(gain)
        head = filter
    }

    for (let i = 0; i < count; i++) {
        const osc = ac.createOscillator()
        osc.type = type
        osc.frequency.setValueAtTime(from, when)
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, when + dur)
        if (detune) osc.detune.value = i ? detune : -detune
        if (vibrato) {
            const lfo = ac.createOscillator()
            const depth = ac.createGain()
            lfo.frequency.value = 5.5
            depth.gain.value = vibrato
            lfo.connect(depth)
            depth.connect(osc.detune)
            lfo.start(when)
            lfo.stop(end + 0.02)
            track(sec, lfo)
        }
        osc.connect(head)
        osc.start(when)
        osc.stop(end + 0.02)
        track(sec, osc)
    }
    gain.connect(duck ? sec.duck : sec.dry)
    send(gain, sec, rev, echo)
}

export const noise = (sec, o) => {
    const ac = A.ac
    const { when, dur, vol = 0.3, volEnd = 0.0001, from, to = from, q = 1, type = 'bandpass', rev = 0, echo = 0 } = o
    const src = ac.createBufferSource()
    const filter = ac.createBiquadFilter()
    const gain = ac.createGain()
    src.buffer = A.noiseBuffer
    src.loop = true
    filter.type = type
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, when)
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, when + dur)
    gain.gain.setValueAtTime(Math.max(vol, 0.0001), when)
    gain.gain.exponentialRampToValueAtTime(Math.max(volEnd, 0.0001), when + dur)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.03)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(sec.dry)
    send(gain, sec, rev, echo)
    src.start(when, Math.random())
    src.stop(when + dur + 0.05)
    track(sec, src)
}
