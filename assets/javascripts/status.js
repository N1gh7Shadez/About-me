import { STATUS_LABELS } from './config.js'
const NS = 'http://www.w3.org/2000/svg'

const MASKS = {
    online: [],
    idle: [['circle', { cx: 0.25, cy: 0.25, r: 0.35 }]],
    dnd: [['rect', { x: 0.125, y: 0.375, width: 0.75, height: 0.25, rx: 0.125, ry: 0.125 }]],
    offline: [['circle', { cx: 0.5, cy: 0.5, r: 0.25 }]]
}

const COLORS = {
    online: 'var(--online)',
    idle: 'var(--idle)',
    dnd: 'var(--dnd)',
    offline: 'var(--offline)'
}

const make = (tag, attrs = {}, ...children) => {
    const node = document.createElementNS(NS, tag)
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
    node.append(...children)
    return node
}

export const mountStatusMasks = () => {
    const defs = make('defs')
    for (const [status, cutouts] of Object.entries(MASKS)) {
        defs.append(make('mask', { id: `mask-status-${status}`, maskContentUnits: 'objectBoundingBox' },
            make('circle', { cx: 0.5, cy: 0.5, r: 0.5, fill: 'white' }),
            ...cutouts.map(([tag, attrs]) => make(tag, { ...attrs, fill: 'black' }))))
    }
    const svg = make('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, defs)
    document.body.prepend(svg)
}

export const normalizeStatus = value => (value in MASKS ? value : 'offline')
export const setStatus = (badge, status) => {
    const key = normalizeStatus(status)
    badge.replaceChildren(make('svg', { viewBox: '0 0 12 12', 'aria-hidden': 'true' },
        make('rect', { width: 12, height: 12, fill: COLORS[key], mask: `url(#mask-status-${key})` })))
    badge.setAttribute('role', 'img')
    badge.setAttribute('aria-label', STATUS_LABELS[key])
    const owner = badge.closest('[data-status]')
    if (owner) owner.dataset.status = key
    return key
}
