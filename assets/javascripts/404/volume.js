import { $, storage } from '../dom.js'
import { VOL, applyVolume } from './audio.js'

const VOLUME_KEY = 'n1s:volume'
const MUTED_KEY = 'n1s:muted'

export const initVolume = () => {
    const slider = $('#volumeSlider')
    const icon = $('#volumeIcon')
    const button = $('#volumeButton')
    let lastLevel = 0.1

    const saved = Number(storage.get(VOLUME_KEY, 0.1))
    VOL.level = Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 0.1
    VOL.muted = storage.get(MUTED_KEY) === '1'
    if (VOL.level > 0) lastLevel = VOL.level

    const render = () => {
        const shown = VOL.muted ? 0 : Math.round(VOL.level * 100)
        slider.value = shown
        slider.style.setProperty('--fill', `${shown}%`)
        $('#volumeValue').textContent = `${shown}%`
        button.setAttribute('aria-label', shown === 0 ? 'Unmute music' : 'Mute music')
        icon.className = `fa-solid fa-${shown === 0 ? 'volume-xmark' : shown < 50 ? 'volume-low' : 'volume-high'}`
    }

    const save = () => {
        storage.set(VOLUME_KEY, VOL.level)
        storage.set(MUTED_KEY, VOL.muted ? '1' : '0')
        render()
        applyVolume()
    }

    slider.addEventListener('input', () => {
        VOL.muted = false
        VOL.level = Number(slider.value) / 100
        if (VOL.level > 0) lastLevel = VOL.level
        save()
    })

    button.addEventListener('click', () => {
        if (VOL.muted || VOL.level === 0) {
            VOL.muted = false
            if (VOL.level === 0) VOL.level = lastLevel
        } else VOL.muted = true
        save()
    })

    render()
}
