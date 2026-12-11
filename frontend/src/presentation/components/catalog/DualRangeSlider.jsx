import './DualRangeSlider.css'

// Повзунок діапазону з двома ручками (мінімум і максимум)
export default function DualRangeSlider({ min, max, step, value, onChange, unit }) {
  const [lo, hi] = value
  const pct = (v) => ((v - min) / (max - min)) * 100

  return (
    <div className="dual">
      <div className="dual__rail">
        <div className="dual__track" />
        <div className="dual__fill" style={{ left: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%` }} />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={lo}
          aria-label="Мінімум"
          onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={hi}
          aria-label="Максимум"
          onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
        />
      </div>
      <div className="dual__labels">
        <span>
          {lo} {unit}
        </span>
        <span>
          {hi} {unit}
        </span>
      </div>
    </div>
  )
}
