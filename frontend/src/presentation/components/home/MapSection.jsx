import './MapSection.css'

export default function MapSection() {
  return (
    <section id="map" className="section map-section">
      <header className="section__head">
        <h2>Карта локацій</h2>
        <p>Знайди найближчу точку видачі</p>
      </header>
      <div className="map-section__placeholder">карта · точки видачі</div>
    </section>
  )
}
