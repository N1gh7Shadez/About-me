export const createWave = canvas => {
    const ctx = canvas.getContext('2d')
    let cols = 48
    let levels = new Float32Array(cols)
    let shown = new Float32Array(cols)
    let curCol = -1
    let ref = 0.12
    let td = null
    let w = 0
    let h = 0
    let dpr = 1

    const resize = () => {
        dpr = Math.min(devicePixelRatio || 1, 2)
        w = canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr))
        h = canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr))
        const next = Math.max(24, Math.min(64, Math.floor(canvas.clientWidth / 6)))
        if (next !== cols) {
            cols = next
            levels = new Float32Array(cols)
            shown = new Float32Array(cols)
            curCol = -1
        }
    }
    resize()
    new ResizeObserver(resize).observe(canvas)

    const bar = (x, y, bw, bh) => {
        ctx.beginPath()
        if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, bw / 2)
        else ctx.rect(x, y, bw, bh)
        ctx.fill()
    }

    return {
        draw({ analyser, cur, pos, rgb }) {
            const col = Math.floor(pos * cols)

            if (cur && analyser) {
                td ||= new Uint8Array(analyser.fftSize)
                analyser.getByteTimeDomainData(td)
                let peak = 0
                let sum = 0
                for (let i = 0; i < td.length; i++) {
                    const v = (td[i] - 128) / 128
                    if (Math.abs(v) > peak) peak = Math.abs(v)
                    sum += v * v
                }

                const level = Math.max(peak * 0.8, Math.sqrt(sum / td.length) * 2.4)
                ref = Math.max(0.06, ref * 0.9996, level)
                const v = Math.min(1, level / ref)

                if (col !== curCol) {
                    if (col > curCol) for (let i = curCol + 1; i < col; i++) levels[i] = v
                    curCol = col
                    levels[col] = v
                } else levels[col] = Math.max(levels[col], v)
            } else curCol = -1

            ctx.clearRect(0, 0, w, h)
            const gap = 2 * dpr
            const bw = Math.max(1, (w - gap * (cols - 1)) / cols)
            const min = 2 * dpr
            for (let i = 0; i < cols; i++) {
                shown[i] += ((cur ? levels[i] : 0) - shown[i]) * (cur ? 0.4 : 0.22)
                const bh = min + shown[i] * (h - min)
                const alpha = !cur ? 0.28 : i <= col ? 0.45 + shown[i] * 0.55 : 0.2
                ctx.fillStyle = `rgba(${rgb}, ${alpha})`
                bar(i * (bw + gap), (h - bh) / 2, bw, bh)
            }

            if (cur) {
                ctx.fillStyle = `rgba(${rgb}, 0.9)`
                ctx.fillRect(Math.max(0, pos * w - dpr * 0.75), 0, dpr * 1.5, h)
            }
        }
    }
}
