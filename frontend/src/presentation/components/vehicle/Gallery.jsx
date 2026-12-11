import { useState } from 'react'
import Viewer360 from './Viewer360'
import './Gallery.css'

export default function Gallery({ title }) {
  const [tab, setTab] = useState('photo')
  const [active, setActive] = useState(0)

  return (
    <div className="gallery">
      <div className="gallery__tabs" role="tablist">
        <button type="button" className={tab === 'photo' ? 'is-active' : ''} onClick={() => setTab('photo')}>
          Фото
        </button>
        <button type="button" className={tab === '360' ? 'is-active' : ''} onClick={() => setTab('360')}>
          Огляд 360°
        </button>
      </div>

      {tab === '360' ? (
        <Viewer360 title={title} />
      ) : (
        <>
          <div className="gallery__main">
            {title} · ракурс {active + 1}
          </div>
          <div className="gallery__thumbs">
            {[0, 1, 2, 3].map((i) => (
              <button
                key={i}
                type="button"
                className={i === active ? 'is-active' : ''}
                onClick={() => setActive(i)}
                aria-label={`Ракурс ${i + 1}`}
              >
                ракурс {i + 1}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
