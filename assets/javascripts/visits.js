import { $$, formatCount, prefersReducedMotion, storage } from './dom.js'
import { ENDPOINTS } from './config.js'

const COUNT_KEY = 'n1s:visits'
const COUNTED_KEY = 'n1s:counted'
const POLL_MS = 3 * 60 * 1000

export class Visits {
    constructor() {
        this.nodes = $$('[data-visit-count]')
        this.value = Number(storage.get(COUNT_KEY, 0)) || 0
        this.frame = 0
        this.render(this.value)
    }

    async start() {
        const first = !sessionStorageGet(COUNTED_KEY)
        await this.request(first ? 'POST' : 'GET')
        if (first) sessionStorageSet(COUNTED_KEY, '1')
        setInterval(() => {
            if (!document.hidden) this.request('GET')
        }, POLL_MS)
    }

    async request(method) {
        try {
            const response = await fetch(ENDPOINTS.visit, { method })
            if (!response.ok) return
            const { count } = await response.json()
            if (!Number.isFinite(Number(count))) return
            this.update(Number(count))
        } catch { }
    }

    render(value) {
        const text = formatCount(value)
        for (const node of this.nodes) node.textContent = text
    }

    update(next) {
        storage.set(COUNT_KEY, next)
        const from = this.value
        this.value = next
        cancelAnimationFrame(this.frame)
        if (prefersReducedMotion() || from === next) {
            this.render(next)
            return
        }
        const started = performance.now()
        const step = now => {
            const t = Math.min(1, (now - started) / 1100)
            const eased = 1 - Math.pow(1 - t, 3)
            this.render(Math.round(from + (next - from) * eased))
            if (t < 1) this.frame = requestAnimationFrame(step)
        }
        this.frame = requestAnimationFrame(step)
    }
}

const sessionStorageGet = key => {
    try { return sessionStorage.getItem(key) }
    catch { return null }
}

const sessionStorageSet = (key, value) => {
    try { sessionStorage.setItem(key, value) }
    catch { }
}
