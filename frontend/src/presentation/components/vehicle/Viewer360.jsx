import { useRef, useState } from 'react'
import './Viewer360.css'

const DEFAULT_FRAMES = 24

// 360°-огляд: потягніть мишею/пальцем або скористайтеся повзунком.
// frames — масив URL фото по колу (коли будуть реальні зображення); без нього — заглушка.
export default function Viewer360({ title, frames = null }) {
  const count = frames ? frames.length : DEFAULT_FRAMES
  const [index, setIndex] = useState(0)
  const drag = useRef(null)
  const angle = Math.round((index / count) * 360)

  const rotate = (delta) => setIndex((i) => (((i + delta) % count) + count) % count)

  const onPointerDown = (e) => {
    drag.current = e.clientX
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e) => {
    if (drag.current === null) return
    const steps = Math.trunc((e.clientX - drag.current) / 12)
    if (steps !== 0) {
      rotate(steps)
      drag.current += steps * 12
    }
  }
  const onPointerEnd = () => {
    drag.current = null
  }

  return (
    <div className="v360">
      <div
        className="v360__stage"
        role="img"
        aria-label={`${title}: огляд 360°, кут ${angle}°`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        {frames ? (
          <img src={frames[index]} alt="" draggable={false} />
        ) : (
          <div className="v360__placeholder" style={{ '--angle': `${angle}deg` }}>
            <span>
              {title} · {angle}°
            </span>
          </div>
        )}
      </div>

      <input
        type="range"
        min="0"
        max={count - 1}
        value={index}
        onChange={(e) => setIndex(Number(e.target.value))}
        aria-label="Кут огляду"
      />
      <small>Потягніть, щоб повернути · {angle}°</small>
    </div>
  )
}
