import { $, el, icon, clean, formatClock, formatShort } from './dom.js'
import { ACTIVITY_KINDS, DEFAULT_AVATAR, ENDPOINTS, GAME_ICONS, PROFILE, STATUS_LABELS } from './config.js'
import { openDialog } from './ui.js'
import { setStatus } from './status.js'

const POLL_MS = 61_000
const CUSTOM_STATUS = '4'

const pickActivities = raw => {
    const byName = new Map()
    raw.forEach((activity, index) => {
        const key = (activity.name || '').toLowerCase()
        if (!key || String(activity.type) === CUSTOM_STATUS) return
        const hasImage = Boolean(clean(activity.large_image) || clean(activity.small_image))
        const previous = byName.get(key)
        if (!previous || (!previous.hasImage && hasImage)) byName.set(key, { activity, index, hasImage })
    })
    return [...byName.values()].sort((a, b) => a.index - b.index).map(item => item.activity)
}

const activityImage = activity => {
    const local = GAME_ICONS[(activity.name || '').toLowerCase()]
    return local ? `/assets/images/${local}` : clean(activity.large_image) || clean(activity.small_image)
}

const avatarImg = (src, alt, className) => el('img', {
    class: className,
    src: clean(src) || DEFAULT_AVATAR,
    alt,
    loading: 'lazy',
    referrerPolicy: 'no-referrer',
    onerror: event => {
        if (event.target.src !== DEFAULT_AVATAR) event.target.src = DEFAULT_AVATAR
    }
})

export class Presence {
    constructor() {
        this.root = $('#presence')
        this.dot = $('#statusDot')
        this.chip = $('#vcChip')
        this.data = null
        this.timers = []
        this.pollTimer = 0
        this.tickTimer = 0
        this.controller = null
        this.refreshing = false
        this.chip.addEventListener('click', () => this.showVoice())
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.stop()
            else this.start()
        })
    }

    get voice() {
        const channel = clean(this.data?.vc_channel)
        return channel?.members?.length ? channel : null
    }

    start() {
        this.stop()
        this.load()
        this.pollTimer = setInterval(() => this.load(), POLL_MS)
    }

    stop() {
        clearInterval(this.pollTimer)
        clearInterval(this.tickTimer)
        this.controller?.abort()
    }

    async load(manual = false) {
        this.controller?.abort()
        this.controller = new AbortController()
        const timeout = setTimeout(() => this.controller.abort(), 15_000)
        const started = Date.now()
        if (manual) this.setRefreshing(true)
        try {
            const response = await fetch(ENDPOINTS.presence, { signal: this.controller.signal })
            if (!response.ok) throw new Error(String(response.status))
            this.data = await response.json()
            this.render()
        } catch (error) {
            if (error.name === 'AbortError' && document.hidden) return
            this.renderError()
        } finally {
            clearTimeout(timeout)
            if (manual) {
                await new Promise(resolve => setTimeout(resolve, Math.max(0, 700 - (Date.now() - started))))
                this.setRefreshing(false)
            }
        }
    }

    setRefreshing(on) {
        this.refreshing = on
        $('.presence-refresh', this.root)?.classList.toggle('spinning', on)
    }

    render() {
        const { data } = this
        this.timers = []
        const status = setStatus(this.dot, data.status)

        const custom = (data.activities || []).find(a => String(a.type) === CUSTOM_STATUS)
        const statusText = clean(custom?.state) || PROFILE.fallbackStatus
        const activities = pickActivities(data.activities || [])

        const presenceDot = el('span', { class: 'status-dot' })
        setStatus(presenceDot, status)
        const head = el('div', { class: 'presence-head' },
            el('div', { class: 'presence-avatar', dataset: { status } }, avatarImg(data.avatar, 'Discord avatar'), presenceDot),
            el('div', {},
                el('div', { class: 'presence-name' }, clean(data.name) || 'N1gh7Shadez'),
                el('div', { class: 'presence-status' }, `${STATUS_LABELS[status]} · ${statusText}`)),
            this.refreshButton())

        const list = activities.length
            ? el('div', { class: 'activities' }, activities.map(activity => this.activityCard(activity)))
            : null

        this.root.replaceChildren(head, ...(list ? [list] : []))
        this.renderVoice()
        this.startTicking()
    }

    refreshButton() {
        return el('button', {
            class: this.refreshing ? 'icon-btn presence-refresh spinning' : 'icon-btn presence-refresh',
            type: 'button',
            'aria-label': 'Refresh activity',
            onclick: () => this.load(true)
        }, icon('fa-solid fa-rotate'))
    }

    activityCard(activity) {
        const image = activityImage(activity)
        const start = clean(activity.timestamps?.start)
        const end = clean(activity.timestamps?.end)
        const startMs = start ? Date.parse(start) : null
        const endMs = end ? Date.parse(end) : null

        const art = el('div', { class: 'activity-art' },
            image ? avatarImg(image, activity.name) : icon('fa-solid fa-gamepad'))

        const head = el('div', { class: 'activity-head' },
            el('div', { class: 'activity-kind' }, ACTIVITY_KINDS[activity.type] || 'Activity'),
            el('div', { class: 'activity-title' }, activity.name))

        const meta = el('div', { class: 'activity-meta' },
            clean(activity.details) && el('div', { class: 'activity-line' }, activity.details),
            clean(activity.state) && el('div', { class: 'activity-line' }, activity.state))

        if (startMs) {
            const left = el('span')
            const right = el('span')
            const fill = el('span')
            const times = el('div', { class: 'times' }, left, right)
            if (endMs) meta.append(el('div', { class: 'bar' }, fill), times)
            else meta.append(times)
            this.timers.push({ startMs, endMs, left, right, fill })
        }

        return el('article', { class: 'activity' }, art, head, meta)
    }

    startTicking() {
        clearInterval(this.tickTimer)
        if (!this.timers.length) return
        this.tick()
        this.tickTimer = setInterval(() => this.tick(), 1000)
    }

    tick() {
        const now = Date.now()
        for (const { startMs, endMs, left, right, fill } of this.timers) {
            const elapsed = Math.max(0, now - startMs)
            if (endMs && endMs > startMs) {
                const total = endMs - startMs
                const position = elapsed % total
                left.textContent = formatClock(position)
                right.textContent = formatClock(total)
                fill.style.width = `${(position / total) * 100}%`
            } else {
                left.textContent = `Playing for ${formatShort(elapsed)}`
                right.className = 'live'
                right.textContent = '● Live'
            }
        }
    }

    renderError() {
        clearInterval(this.tickTimer)
        this.timers = []
        if (this.data) return
        setStatus(this.dot, 'offline')
        this.root.replaceChildren(
            el('div', { class: 'presence-head' },
                el('div', { class: 'presence-avatar', dataset: { status: 'offline' } }, el('img', { src: '/assets/images/N1s.jpg', alt: 'Avatar' })),
                el('div', {},
                    el('div', { class: 'presence-name' }, 'Activity unavailable'),
                    el('div', { class: 'presence-status' }, 'Could not reach Discord right now.')),
                this.refreshButton()))
    }

    renderVoice() {
        const voice = this.voice
        this.chip.hidden = !voice
        if (!voice) {
            this.chip.replaceChildren()
            return
        }
        const max = 4
        const shown = voice.members.slice(0, max)
        const stack = el('span', { class: 'stack' },
            shown.map(member => avatarImg(member.avatar, member.display_name)),
            voice.members.length > max && el('span', { class: 'more' }, `+${voice.members.length - max}`))
        this.chip.replaceChildren(stack, el('span', { class: 'live-dot' }), el('span', {}, 'In voice'))
        this.chip.title = `${voice.channel} · ${voice.guild}`
    }

    showVoice() {
        const voice = this.voice
        if (!voice) return
        openDialog({
            title: 'Voice channel',
            content: [
                el('div', { class: 'guild' }, voice.guild, el('strong', {}, voice.channel)),
                el('ul', { class: 'members' }, voice.members.map(member =>
                    el('li', { class: 'member' },
                        avatarImg(member.avatar, member.display_name),
                        el('div', {},
                            el('div', { class: 'member-name' }, member.display_name),
                            el('div', { class: 'member-user' }, member.name)))))
            ]
        })
    }
}
