import { $, $$ } from '../dom.js'
import { initAccent, applyAccent } from '../effects.js'
import { bindDialogDismiss, copyText, toast } from '../ui.js'
import { Palette } from '../palette.js'
import { ACCENTS } from '../config.js'
import { A } from './audio.js'
import { NAMES } from './music.js'
import { S, playhead } from './song.js'
import { parsePlay, playGenerated, stopGenerated } from './gen.js'
import { createWave } from './wave.js'
import { initVolume } from './volume.js'

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const root = document.documentElement

const path = location.pathname + location.search
$('#path').textContent = path
$('#path').title = path

bindDialogDismiss()
initAccent()
initVolume()

const wave = createWave($('#wave'))
const dots = $$('#parts i')
dots.forEach((dot, i) => { dot.title = NAMES[i] })
const eq = $('#eq')
const tNow = $('#tNow')
const tEnd = $('#tEnd')
const playBtn = $('#play')
const playIcon = playBtn.querySelector('i')
const card = $('#card')
const lost = $('#lost-cover')
const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`
let lastPart = -2
let lastNow = ''
let lastEnd = ''
let lastRunning = null

if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', e => {
        const g = $('#ghost')
        g.style.setProperty('--px', `${(e.clientX / innerWidth - 0.5) * 24}px`)
        g.style.setProperty('--py', `${(e.clientY / innerHeight - 0.5) * 16}px`)
    })
}

for (const button of $$('[data-copy]')) {
    button.addEventListener('click', async () => {
        const copied = await copyText(button.dataset.copy)
        if (!copied) return
        button.classList.add('copied')
        setTimeout(() => button.classList.remove('copied'), 1400)
    })
}

const setButton = on => {
    playIcon.className = on ? 'fa-solid fa-stop' : 'fa-solid fa-play'
    playBtn.setAttribute('aria-label', on ? 'Stop' : 'Play')
    playBtn.setAttribute('aria-pressed', String(on))
    eq.classList.toggle('live', on)
}

const frame = () => {
    const { t, live, cur, pos } = playhead()
    if (S.running !== lastRunning) {
        lastRunning = S.running
        setButton(S.running)
    }

    const idx = cur ? cur.index : -1
    if (idx !== lastPart) {
        lastPart = idx
        dots.forEach((dot, i) => dot.classList.toggle('on', i === idx))
    }

    const rgb = getComputedStyle(root).getPropertyValue('--accent-rgb').trim() || '124, 137, 255'
    wave.draw({ analyser: A.analyser, cur, pos, rgb })

    const now = live ? fmt(Math.max(0, t - S.runStart)) : '0:00'
    if (now !== lastNow) { lastNow = now; tNow.textContent = now }
    const end = live ? '∞:∞' : '--:--'
    if (end !== lastEnd) { lastEnd = end; tEnd.textContent = end }

    requestAnimationFrame(frame)
}
requestAnimationFrame(frame)


playBtn.addEventListener('click', () => {
    if (S.running) {
        lost.classList.remove('animate')
        stopGenerated()
        return
    }
    if (!playGenerated(null)) return
    lost.classList.remove('animate')
    void card.offsetWidth
    if (!reduce) lost.classList.add('animate')
})

$('#back').addEventListener('click', () => {
    history.length > 1
        ? history.back()
        : (location.href = '/')
})

const socialCommands = $$('.social').map(node => {
    const name = node.dataset.name
    if (node.dataset.copy) return { label: `Copy ${name}`, icon: 'fa-regular fa-copy', hint: node.dataset.copy, keywords: `${name} riot valorant`, run: () => copyText(node.dataset.copy) }
    return { label: `Open ${name}`, icon: 'fa-solid fa-arrow-up-right-from-square', hint: new URL(node.href).hostname.replace('www.', ''), keywords: name, run: () => window.open(node.href, '_blank', 'noopener') }
})

const genCommands = query => {
    const play = parsePlay(query)
    if (play === undefined) return []
    const items = [{
        always: true,
        label: play ? `Play generated song "${play}"` : 'Play a new generated song',
        icon: 'fa-solid fa-wand-magic-sparkles',
        hint: '/play',
        keywords: 'song generate random',
        run: () => {
            const code = playGenerated(play)
            if (code) toast(`Now playing "${code}". Type /play ${code} to hear it again.`)
        }
    }]
    if (S.running) items.push({ always: true, label: 'Stop generated song', icon: 'fa-solid fa-stop', hint: '/play', run: stopGenerated })
    return items
}

const palette = new Palette(query => [
    ...genCommands(query),
    ...ACCENTS.map(accent => ({ label: `Accent: ${accent.name}`, icon: 'fa-solid fa-palette', keywords: 'theme colour color', run: () => applyAccent(accent.id) })),
    ...socialCommands,
    { label: 'Back to profile', icon: 'fa-solid fa-house', keywords: 'home', run: () => { location.href = '/' } }
])

addEventListener('keydown', e => {
    const meta = e.metaKey || e.ctrlKey
    if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        palette.open()
        return
    }
    if (e.altKey || meta) return
    if (e.target instanceof Element && e.target.closest('input, button, a, [role="slider"], dialog[open]')) return

    if (e.key === '/') {
        e.preventDefault()
        palette.open()
    } else if (e.key === ' ') {
        e.preventDefault()
        playBtn.click()
    } else if (e.key === 'm' || e.key === 'M') $('#volumeButton').click()
})
