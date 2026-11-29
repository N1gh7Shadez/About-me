import { $, $$, el, prefersReducedMotion, rafThrottle, storage } from './dom.js'
import { ACCENTS, PROFILE } from './config.js'

const ACCENT_KEY = 'n1s:accent:v2'
const VIDEO_KEY = 'n1s:video'

export const initTilt = (max = 3.5) => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || prefersReducedMotion()) return
    for (const card of $$('[data-tilt]')) {
        const update = rafThrottle(event => {
            if (event.buttons || !card.matches(':hover')) return
            const rect = card.getBoundingClientRect()
            const x = (event.clientX - rect.left) / rect.width
            const y = (event.clientY - rect.top) / rect.height
            card.style.setProperty('--ry', `${(x - 0.5) * max * 2}deg`)
            card.style.setProperty('--rx', `${(0.5 - y) * max * 2}deg`)
        })
        card.addEventListener('pointerenter', () => card.classList.add('is-tilting'))
        card.addEventListener('pointermove', update)
        card.addEventListener('pointerleave', () => {
            card.classList.remove('is-tilting')
            card.style.setProperty('--rx', '0deg')
            card.style.setProperty('--ry', '0deg')
        })
    }
}

export const applyAccent = id => {
    const accent = ACCENTS.find(item => item.id === id) || ACCENTS[0]
    const root = document.documentElement
    root.style.setProperty('--accent', accent.hex)
    root.style.setProperty('--accent-rgb', accent.rgb)
    storage.set(ACCENT_KEY, accent.id)
    for (const swatch of $$('.swatch')) swatch.setAttribute('aria-checked', String(swatch.dataset.id === accent.id))
    document.dispatchEvent(new CustomEvent('accentchange', { detail: accent }))
    return accent
}

export const initAccent = () => {
    const holder = $('#swatches')
    for (const accent of ACCENTS) {
        holder.append(el('button', {
            class: 'swatch',
            type: 'button',
            role: 'radio',
            title: accent.name,
            'aria-label': accent.name,
            'aria-checked': 'false',
            style: `--c:${accent.hex}`,
            dataset: { id: accent.id },
            onclick: () => applyAccent(accent.id)
        }))
    }
    applyAccent(storage.get(ACCENT_KEY, ACCENTS[0].id))
}

export const initBackground = () => {
    const video = $('#bgVideo')
    const saveData = navigator.connection?.saveData
    const allowed = !prefersReducedMotion() && !saveData
    const pickSource = () => {
        if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return '/assets/videos/wpp-ios.mp4'
        if (innerWidth <= 820) return '/assets/videos/wpp-mobile.mp4'
        return '/assets/videos/wpp.mp4'
    }
    let enabled = allowed && storage.get(VIDEO_KEY) !== '0'

    const apply = () => {
        if (!enabled) {
            video.pause()
            video.classList.remove('ready')
            return
        }
        if (!video.src) {
            video.addEventListener('canplay', () => video.classList.add('ready'), { once: true })
            video.src = pickSource()
        }
        video.play().then(() => video.classList.add('ready')).catch(() => {
            const retry = () => {
                if (enabled) video.play()
                    .then(() => video.classList.add('ready'))
                    .catch(() => { })
            }
            window.addEventListener('pointerdown', retry, { once: true })
            window.addEventListener('keydown', retry, { once: true })
        })
    }

    const toggle = () => {
        enabled = !enabled
        storage.set(VIDEO_KEY, enabled ? '1' : '0')
        apply()
    }
    document.addEventListener('visibilitychange', () => {
        if (!enabled || !video.src) return
        if (document.hidden) video.pause()
        else video.play().catch(() => { })
    })
    apply()
    return { toggle, get enabled() { return enabled } }
}

export const confetti = () => {
    if (prefersReducedMotion()) return
    const canvas = $('#confetti')
    const ctx = canvas.getContext('2d')
    const ratio = window.devicePixelRatio || 1
    canvas.width = innerWidth * ratio
    canvas.height = innerHeight * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    const colors = [accent, '#7c89ff', '#ffffff', '#ffd166', '#3ddc97']
    const pieces = Array.from({ length: 160 }, () => ({
        x: innerWidth / 2 + (Math.random() - 0.5) * 120,
        y: innerHeight * 0.72,
        vx: (Math.random() - 0.5) * 16,
        vy: -(8 + Math.random() * 13),
        size: 5 + Math.random() * 6,
        spin: Math.random() * Math.PI,
        vs: (Math.random() - 0.5) * 0.4,
        color: colors[Math.floor(Math.random() * colors.length)]
    }))

    const started = performance.now()
    const frame = now => {
        const age = now - started
        ctx.clearRect(0, 0, innerWidth, innerHeight)
        for (const p of pieces) {
            p.vy += 0.3
            p.vx *= 0.99
            p.x += p.vx
            p.y += p.vy
            p.spin += p.vs
            ctx.save()
            ctx.globalAlpha = Math.max(0, 1 - age / 3200)
            ctx.translate(p.x, p.y)
            ctx.rotate(p.spin)
            ctx.fillStyle = p.color
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
            ctx.restore()
        }
        if (age < 3200) requestAnimationFrame(frame)
        else ctx.clearRect(0, 0, innerWidth, innerHeight)
    }
    requestAnimationFrame(frame)
}

export const initKonami = onTrigger => {
    const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
    let position = 0
    window.addEventListener('keydown', event => {
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
        position = key === code[position] ? position + 1 : key === code[0] ? 1 : 0
        if (position === code.length) {
            position = 0
            onTrigger()
        }
    })
}
