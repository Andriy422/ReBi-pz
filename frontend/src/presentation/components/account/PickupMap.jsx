import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { t } from '../../../language'

export default function PickupMap({ point, select }) {
  const layers = useRef(null)
  const root = useRef(null)
  useEffect(() => {
    const map = L.map(root.current).setView([49.8414, 24.032], 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)
    const dot = L.circleMarker(map.getCenter(), { color: '#b44109', fillOpacity: 1 })
    layers.current = { map, dot }
    const mark = ({ latlng }) => {
      select({ latitude: Number(latlng.lat.toFixed(6)), longitude: Number(latlng.lng.toFixed(6)) })
    }
    map.on('click', mark)
    map.on('keydown', (e) => {
      if (e.originalEvent.key === 'Enter') mark({ latlng: map.getCenter() })
    })
    return () => map.remove()
  }, [select])
  useEffect(() => {
    const { map, dot } = layers.current
    if (!point) {
      dot.remove()
      return
    }
    const coords = [point.latitude, point.longitude]
    dot.setLatLng(coords).addTo(map)
    map.setView(coords, Math.max(map.getZoom(), 17))
  }, [point, select])
  return (
    <div
      className="pickup-map"
      ref={root}
      aria-label={t('Натисніть на місце зустрічі', 'Select a meeting point')}
    />
  )
}
