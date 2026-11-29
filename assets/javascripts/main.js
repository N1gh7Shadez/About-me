import { $, $$ } from './dom.js'
import { ACCENTS } from './config.js'
import { bindDialogDismiss, copyText, toast } from './ui.js'
import { Player } from './player.js'
import { Presence } from './presence.js'
import { Visits } from './visits.js'
import { Palette } from './palette.js'
import { mountStatusMasks, setStatus } from './status.js'
import { applyAccent, confetti, initAccent, initBackground, initKonami, initTilt } from './effects.js'
import { parsePlay, playGenerated, stopGenerated } from './404/gen.js'
import { S } from './404/song.js'

const isTyping = target => target instanceof Element && (
    target.matches('input, textarea, select, [contenteditable]') ||
    target.closest('dialog[open]')
)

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

const boot = () => {
    bindDialogDismiss()
    mountStatusMasks()
    setStatus($('#statusDot'), 'offline')
    initAccent()
    initTilt()

    const background = initBackground()
    const player = new Player()
    player.audio.addEventListener('play', stopGenerated)
    const presence = new Presence()
    const visits = new Visits()
    presence.start()
    visits.start()

    for (const button of $$('[data-copy]')) {
        button.addEventListener('click', async () => {
            const copied = await copyText(button.dataset.copy)
            if (!copied) return
            button.classList.add('copied')
            setTimeout(() => button.classList.remove('copied'), 1400)
        })
    }

    const socialCommands = $$('.social').map(node => {
        const name = node.dataset.name
        if (node.dataset.copy) return { label: `Copy ${name}`, icon: 'fa-regular fa-copy', hint: node.dataset.copy, keywords: `${name} riot valorant`, run: () => copyText(node.dataset.copy) }
        return { label: `Open ${name}`, icon: 'fa-solid fa-arrow-up-right-from-square', hint: new URL(node.href).hostname.replace('www.', ''), keywords: name, run: () => window.open(node.href, '_blank', 'noopener') }
    })

    const palette = new Palette(query => [
        ...genCommands(query), // hidden :3
        { label: player.playing ? 'Pause music' : 'Play music', icon: player.playing ? 'fa-solid fa-pause' : 'fa-solid fa-play', hint: 'Space', keywords: 'song earrings toggle', run: () => player.toggle() },
        { label: player.audio.muted ? 'Unmute music' : 'Mute music', icon: 'fa-solid fa-volume-xmark', hint: 'M', run: () => player.toggleMute() },
        { label: 'Skip forward 10s', icon: 'fa-solid fa-rotate-right', hint: '→', run: () => player.skip(10) },
        { label: 'Skip back 10s', icon: 'fa-solid fa-rotate-left', hint: '←', run: () => player.skip(-10) },
        ...(presence.voice ? [{ label: 'Show voice channel', icon: 'fa-solid fa-headset', keywords: 'vc discord members', run: () => presence.showVoice() }] : []),
        { label: 'Refresh Discord activity', icon: 'fa-solid fa-rotate', keywords: 'status presence', run: () => presence.load(true) },
        ...socialCommands,
        ...ACCENTS.map(accent => ({ label: `Accent: ${accent.name}`, icon: 'fa-solid fa-palette', keywords: 'theme colour color', run: () => applyAccent(accent.id) })),
        {
            label: background.enabled ? 'Turn background video off' : 'Turn background video on', icon: 'fa-solid fa-film', keywords: 'wallpaper', run: () => {
                background.toggle()
                toast(background.enabled ? 'Background video on' : 'Background video off')
            }
        },
        { label: 'Copy profile link', icon: 'fa-solid fa-link', keywords: 'share url', run: () => copyText(location.origin) },
        { label: 'Throw confetti', icon: 'fa-solid fa-champagne-glasses', keywords: 'party celebrate', run: confetti }
    ])

    window.addEventListener('keydown', event => {
        const meta = event.metaKey || event.ctrlKey
        if (meta && event.key.toLowerCase() === 'k') {
            event.preventDefault()
            palette.open()
            return
        }
        
        if (event.altKey || meta || isTyping(event.target)) return

        const onButton = event.target instanceof Element && event.target.closest('button, a, input, [role="slider"]')
        switch (event.key) {
            case '/':
                event.preventDefault()
                palette.open()
                break
            case ' ':
                if (onButton) return
                event.preventDefault()
                player.toggle()
                break
            case 'm':
            case 'M':
                player.toggleMute()
                break
            case 'ArrowLeft':
                if (!onButton) player.skip(-5)
                break
            case 'ArrowRight':
                if (!onButton) player.skip(5)
                break
            case 'ArrowUp':
                if (onButton) return
                event.preventDefault()
                player.changeVolume(0.05)
                break
            case 'ArrowDown':
                if (onButton) return
                event.preventDefault()
                player.changeVolume(-0.05)
                break
        }
    })

    initKonami(() => {
        confetti()
        toast('Konami unlocked')
    })
}

boot()
