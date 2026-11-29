export const $ = (selector, root = document) => root.querySelector(selector)
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]

export const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag)
    for (const [key, value] of Object.entries(props)) {
        if (value == null || value === false) continue
        if (key === 'class') node.className = value
        else if (key === 'dataset') Object.assign(node.dataset, value)
        else if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
        else if (key in node) node[key] = value
        else node.setAttribute(key, value === true ? '' : value)
    }
    node.append(...children.flat().filter(child => child != null && child !== false))
    return node
}

export const icon = classes => el('i', { class: classes, 'aria-hidden': 'true' })
export const storage = {
    get(key, fallback = null) {
        try {
            const value = localStorage.getItem(key)
            return value === null ? fallback : value
        } catch { return fallback }
    },
    set(key, value) {
        try { localStorage.setItem(key, value) }
        catch { }
    }
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
export const clean = value => (value == null || value === 'null' || value === '' ? null : value)
export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export const formatClock = ms => {
    const total = Math.max(0, Math.floor(ms / 1000))
    const hours = Math.floor(total / 3600)
    const mins = Math.floor((total % 3600) / 60)
    const secs = total % 60
    const ss = String(secs).padStart(2, '0')
    return hours ? `${hours}:${String(mins).padStart(2, '0')}:${ss}` : `${mins}:${ss}`
}

export const formatDuration = ms => {
    const total = Math.max(0, Math.floor(ms / 1000))
    const hours = Math.floor(total / 3600)
    const mins = Math.floor((total % 3600) / 60)
    const secs = total % 60
    const unit = (n, name) => `${n} ${name}${n === 1 ? '' : 's'}`
    if (hours) return `${unit(hours, 'hour')} ${unit(mins, 'minute')}`
    if (mins) return `${unit(mins, 'minute')} ${unit(secs, 'second')}`
    return unit(secs, 'second')
}

export const formatShort = ms => {
    const total = Math.max(0, Math.floor(ms / 1000))
    const hours = Math.floor(total / 3600)
    const mins = Math.floor((total % 3600) / 60)
    if (hours) return `${hours}h ${mins}m`
    if (mins) return `${mins}m ${total % 60}s`
    return `${total}s`
}

export const formatCount = n => {
    n = Number(n) || 0
    if (n < 1e3) return String(n)
    const units = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
    const [size, suffix] = units.find(([s]) => n >= s)
    const value = n / size
    return (value < 10 ? value.toFixed(1).replace(/\.0$/, '') : Math.floor(value)) + suffix
}

export const rafThrottle = fn => {
    let frame = 0
    let lastArgs
    return (...args) => {
        lastArgs = args
        if (frame) return
        frame = requestAnimationFrame(() => {
            frame = 0
            fn(...lastArgs)
        })
    }
}
