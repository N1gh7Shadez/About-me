import { $, clamp, formatClock, rafThrottle, storage } from './dom.js'

const VOLUME_KEY = 'n1s:volume'
const MUTED_KEY = 'n1s:muted'

const seededPeaks = count => {
    let seed = 1337
    const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0
        return seed / 4294967296
    }
    let value = 0.5
    return Array.from({ length: count }, () => {
        value = clamp(value + (rand() - 0.5) * 0.5, 0.15, 1)
        return value
    })
}

const fetchPeaks = async () => {
    const response = await fetch('/assets/data/peaks.json')
    if (!response.ok) throw new Error('peaks unavailable')
    const { peaks } = await response.json()
    return peaks
}

export class Player {
    constructor() {
        this.audio = $('#favAudio')
        this.root = $('#player')
        this.playButton = $('#playButton')
        this.wave = $('#wave')
        this.canvas = $('#waveCanvas')
        this.ctx = this.canvas.getContext('2d')
        this.currentTime = $('#currentTime')
        this.totalTime = $('#totalTime')
        this.volumeButton = $('#volumeButton')
        this.volumeIcon = $('#volumeIcon')
        this.volumeSlider = $('#volumeSlider')
        this.volumeValue = $('#volumeValue')
        this.loopButton = $('#loopBtn')
        this.peaks = seededPeaks(160)
        this.analyser = null
        this.freq = null
        this.level = 0
        this.frame = 0
        this.accent = '#7c89ff'
        this.lastVolume = 0.1
        this.seeking = false
        this.lastSecond = -1

        this.volumeSupported = (() => {
            const probe = new Audio()
            probe.volume = 0.5
            return probe.volume === 0.5
        })()
        if (!this.volumeSupported) $('.volume').hidden = true

        this.restoreVolume()
        this.bind()
        this.readAccent()
        this.resize()
        this.loadPeaks()
        this.setupMediaSession()
    }

    get playing() { return !this.audio.paused }

    restoreVolume() {
        const volume = clamp(Number(storage.get(VOLUME_KEY, 0.1)), 0, 1)
        this.audio.volume = Number.isFinite(volume) ? volume : 0.1
        this.audio.muted = storage.get(MUTED_KEY) === '1'
        if (this.audio.volume > 0) this.lastVolume = this.audio.volume
        this.renderVolume()
    }

    bind() {
        const { audio } = this

        this.playButton.addEventListener('click', () => this.toggle())
        $('#backBtn').addEventListener('click', () => this.skip(-10))
        $('#fwdBtn').addEventListener('click', () => this.skip(10))
        this.loopButton.addEventListener('click', () => {
            audio.loop = !audio.loop
            this.loopButton.setAttribute('aria-pressed', String(audio.loop))
        })

        this.volumeButton.addEventListener('click', () => this.toggleMute())
        this.volumeSlider.addEventListener('input', () => this.setVolume(Number(this.volumeSlider.value) / 100))

        audio.addEventListener('play', () => this.syncState())
        audio.addEventListener('pause', () => this.syncState())
        audio.addEventListener('ended', () => this.syncState())
        audio.addEventListener('volumechange', () => this.renderVolume())
        audio.addEventListener('loadedmetadata', () => this.renderTime())
        audio.addEventListener('durationchange', () => this.renderTime())
        audio.addEventListener('timeupdate', () => this.renderTime())
        audio.addEventListener('seeked', () => this.draw())
        audio.addEventListener('error', () => {
            this.playButton.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>'
            this.playButton.setAttribute('aria-label', 'Audio failed to load')
        })

        new ResizeObserver(rafThrottle(() => this.resize())).observe(this.wave)
        document.addEventListener('accentchange', () => {
            this.readAccent()
            this.draw()
        })

        this.wave.addEventListener('pointerdown', event => {
            this.seeking = true
            this.wave.setPointerCapture(event.pointerId)
            this.seekFromPointer(event)
        })
        this.wave.addEventListener('pointermove', event => (this.seeking) && this.seekFromPointer(event))
        const endSeek = () => { this.seeking = false }
        this.wave.addEventListener('pointerup', endSeek)
        this.wave.addEventListener('pointercancel', endSeek)
        this.wave.addEventListener('keydown', event => {
            const step = { ArrowLeft: -5, ArrowRight: 5, Home: -Infinity, End: Infinity }[event.key]
            if (step === undefined) return
            event.preventDefault()
            event.stopPropagation()
            if (Number.isFinite(step)) this.skip(step)
            else this.seekTo(step < 0 ? 0 : this.audio.duration - 0.1)
        })
    }

    readAccent() {
        this.accent = getComputedStyle(document.documentElement)
            .getPropertyValue('--accent')
            .trim() || this.accent
    }

    resize() {
        const ratio = window.devicePixelRatio || 1
        const { clientWidth, clientHeight } = this.wave
        if (!clientWidth) return

        this.canvas.width = Math.round(clientWidth * ratio)
        this.canvas.height = Math.round(clientHeight * ratio)
        this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
        this.draw()
    }

    async loadPeaks() {
        try { this.peaks = await fetchPeaks() }
        catch { }
        this.draw()
    }

    draw() {
        const { ctx, canvas, peaks } = this
        const width = canvas.clientWidth
        const height = canvas.clientHeight
        if (!width) return

        ctx.clearRect(0, 0, width, height)
        const barWidth = 3
        const gap = 3
        const count = Math.floor((width + gap) / (barWidth + gap))
        const duration = this.audio.duration
        const progress = duration ? this.audio.currentTime / duration : 0
        const bump = this.playing ? this.level * 0.25 : 0

        for (let i = 0; i < count; i++) {
            const ratio = i / count
            const amp = clamp(peaks[Math.floor(ratio * peaks.length)] + bump * (1 - Math.abs(ratio - progress) * 2), 0.06, 1)
            const barHeight = Math.max(4, amp * height * 0.92)
            const x = i * (barWidth + gap)
            const y = (height - barHeight) / 2
            ctx.fillStyle = ratio <= progress ? this.accent : 'rgba(255,255,255,0.26)'
            ctx.beginPath()
            ctx.roundRect(x, y, barWidth, barHeight, 2)
            ctx.fill()
        }
    }

    tick = () => {
        if (this.analyser) {
            this.analyser.getByteFrequencyData(this.freq)
            let sum = 0
            const bins = 8
            for (let i = 0; i < bins; i++) sum += this.freq[i]
            const target = sum / bins / 255
            this.level += (target - this.level) * 0.35
            this.root.style.setProperty('--level', this.level.toFixed(3))
        }

        this.draw()
        if (this.playing) this.frame = requestAnimationFrame(this.tick)
    }

    setupAnalyser() {
        if (this.analyser) return
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext
            this.context = new Ctx()
            const source = this.context.createMediaElementSource(this.audio)
            this.analyser = this.context.createAnalyser()
            this.analyser.fftSize = 128
            this.analyser.smoothingTimeConstant = 0.8
            this.freq = new Uint8Array(this.analyser.frequencyBinCount)
            source.connect(this.analyser)
            this.analyser.connect(this.context.destination)
        } catch { this.analyser = null }
    }

    syncState() {
        const playing = this.playing
        this.root.classList.toggle('playing', playing)
        this.playButton.innerHTML = `<i class="fa-solid fa-${playing ? 'pause' : 'play'}"></i>`
        this.playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play')
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'

        cancelAnimationFrame(this.frame)
        if (playing) this.frame = requestAnimationFrame(this.tick)
        else {
            this.level = 0
            this.root.style.setProperty('--level', 0)
            this.draw()
        }
    }

    renderTime() {
        const { audio } = this
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0
        this.totalTime.textContent = formatClock(duration * 1000)
        this.currentTime.textContent = formatClock(audio.currentTime * 1000)

        const second = Math.floor(audio.currentTime)
        if (second !== this.lastSecond) {
            this.lastSecond = second
            this.wave.setAttribute('aria-valuenow', duration ? Math.round((audio.currentTime / duration) * 100) : 0)
            this.wave.setAttribute('aria-valuetext', `${formatClock(audio.currentTime * 1000)} of ${formatClock(duration * 1000)}`)
        }
        if (!this.playing) this.draw()
    }

    renderVolume() {
        const { audio } = this
        const visible = audio.muted ? 0 : Math.round(audio.volume * 100)
        this.volumeSlider.value = visible
        this.volumeSlider.style.setProperty('--fill', `${visible}%`)
        this.volumeValue.textContent = `${visible}%`
        this.volumeButton.setAttribute('aria-label', visible === 0 ? 'Unmute music' : 'Mute music')
        const name = visible === 0 ? 'volume-xmark' : visible < 50 ? 'volume-low' : 'volume-high'
        this.volumeIcon.className = `fa-solid fa-${name}`
    }

    async toggle() {
        if (this.playing) return this.audio.pause()

        this.setupAnalyser()
        try {
            if (this.context?.state === 'suspended') await this.context.resume()
            await this.audio.play()
        } catch { this.syncState() }
    }

    skip(seconds) { this.seekTo(this.audio.currentTime + seconds) }
    seekTo(time) {
        const { duration } = this.audio
        if (!Number.isFinite(duration)) return
        this.audio.currentTime = clamp(time, 0, duration)
        this.renderTime()
        this.draw()
    }

    seekFromPointer(event) {
        const { left, width } = this.wave.getBoundingClientRect()
        const ratio = clamp((event.clientX - left) / width, 0, 1)
        this.seekTo(ratio * this.audio.duration)
    }

    setVolume(value) {
        this.audio.muted = false
        this.audio.volume = clamp(value, 0, 1)
        if (this.audio.volume > 0) this.lastVolume = this.audio.volume
        this.persistVolume()
    }

    changeVolume(delta) {
        const base = this.audio.muted ? 0 : this.audio.volume
        this.setVolume(Math.round((base + delta) * 100) / 100)
    }

    toggleMute() {
        if (this.audio.muted || this.audio.volume === 0) {
            this.audio.muted = false
            if (this.audio.volume === 0) this.audio.volume = this.lastVolume
        } else this.audio.muted = true
        this.persistVolume()
    }

    persistVolume() {
        storage.set(VOLUME_KEY, this.audio.volume)
        storage.set(MUTED_KEY, this.audio.muted ? '1' : '0')
    }

    setupMediaSession() {
        if (!('mediaSession' in navigator)) return
        const session = navigator.mediaSession
        session.metadata = new MediaMetadata({
            title: 'Earrings',
            artist: 'Malcolm Todd',
            album: 'Favourite song',
            artwork: [{ src: '/assets/images/favmusic.jpg', sizes: '512x512', type: 'image/jpeg' }]
        })
        const handlers = {
            play: () => this.toggle(),
            pause: () => this.audio.pause(),
            seekbackward: details => this.skip(-(details.seekOffset || 10)),
            seekforward: details => this.skip(details.seekOffset || 10),
            seekto: details => this.seekTo(details.seekTime)
        }

        for (const [action, handler] of Object.entries(handlers)) {
            try { session.setActionHandler(action, handler) }
            catch { }
        }
    }
}
