import { $, el, icon } from './dom.js'

export class Palette {
    constructor(getCommands) {
        this.getCommands = getCommands
        this.dialog = $('#palette')
        this.input = $('#paletteInput')
        this.list = $('#paletteList')
        this.items = []
        this.active = 0

        this.input.addEventListener('input', () => this.render())
        this.input.addEventListener('keydown', event => this.onKey(event))
        this.dialog.addEventListener('close', () => this.input.value = '')
    }

    open() {
        if (this.dialog.open) return
        this.input.value = ''
        this.render()
        this.dialog.showModal()
        this.input.focus()
    }

    close() {
        if (this.dialog.open) this.dialog.close()
    }

    render() {
        const query = this.input.value.trim().toLowerCase()
        const terms = query.split(/\s+/).filter(Boolean)
        this.items = this.getCommands(this.input.value.trim()).filter(command => {
            if (command.always) return true
            const haystack = `${command.label} ${command.keywords || ''}`.toLowerCase()
            return terms.every(term => haystack.includes(term))
        })
        this.active = 0

        if (!this.items.length) {
            this.list.replaceChildren(el('li', { class: 'palette-empty' }, 'No matching commands'))
            this.input.removeAttribute('aria-activedescendant')
            return
        }

        this.list.replaceChildren(...this.items.map((command, index) => el('li', {
            class: 'palette-item',
            id: `cmd-${index}`,
            role: 'option',
            'aria-selected': String(index === 0),
            onpointermove: () => this.select(index, false),
            onclick: () => this.run(index)
        },
            icon(command.icon || 'fa-solid fa-angle-right'),
            el('span', { class: 'label' }, command.label),
            command.hint && el('span', { class: 'hint' }, command.hint))))
        this.input.setAttribute('aria-activedescendant', 'cmd-0')
    }

    select(index, scroll = true) {
        if (!this.items.length) return
        this.active = (index + this.items.length) % this.items.length
        const nodes = [...this.list.children]
        nodes.forEach((node, i) => node.setAttribute('aria-selected', String(i === this.active)))
        this.input.setAttribute('aria-activedescendant', `cmd-${this.active}`)
        if (scroll) nodes[this.active].scrollIntoView({ block: 'nearest' })
    }

    run(index) {
        const command = this.items[index]
        if (!command) return
        this.close()
        requestAnimationFrame(() => command.run())
    }

    onKey(event) {
        if (event.key === 'ArrowDown') {
            event.preventDefault()
            this.select(this.active + 1)
        } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            this.select(this.active - 1)
        } else if (event.key === 'Enter') {
            event.preventDefault()
            this.run(this.active)
        }
    }
}
