import { $, el, icon } from './dom.js'
let toastTimer = 0

export const toast = message => {
    const node = $('#toast')
    node.textContent = message
    node.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => node.classList.remove('show'), 2200)
}

const dialog = () => $('#dialog')

export const closeDialog = () => {
    if (dialog().open) dialog().close()
}

export const openDialog = ({ title, content, actions = [] }) => {
    const node = dialog()
    const heading = el('h2', { class: 'modal-title', id: 'dialogTitle' }, title)
    const close = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: closeDialog }, icon('fa-solid fa-xmark'))
    const body = el('div', { class: 'modal-body' }, content)
    const footer = actions.length
        ? el('div', { class: 'modal-actions' }, actions.map(({ label, primary, onClick }) =>
            el('button', {
                class: primary ? 'btn btn-primary' : 'btn',
                type: 'button',
                onclick: () => {
                    closeDialog()
                    onClick?.()
                }
            }, label)))
        : null

    node.replaceChildren(el('div', { class: 'modal-head' }, heading, close), body, ...(footer ? [footer] : []))
    if (!node.open) node.showModal()
    return node
}

export const copyText = async text => {
    try {
        await navigator.clipboard.writeText(text)
        toast('Copied to clipboard')
        return true
    } catch {
        const area = el('textarea', { class: 'modal-area', readOnly: true, value: text })
        openDialog({
            title: 'Copy manually',
            content: area,
            actions: [{ label: 'Done', primary: true }]
        })
        area.select()
        return false
    }
}

export const bindDialogDismiss = () => {
    for (const node of document.querySelectorAll('dialog.modal')) {
        node.addEventListener('click', event => {
            if (event.target !== node) return
            const { left, right, top, bottom } = node.getBoundingClientRect()
            const inside = event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom
            if (!inside) node.close()
        })
    }
}
