import { t } from '../../../language'
import { useRef, useState } from 'react'
import Viewer360 from './Viewer360'
import VehicleArt from '../VehicleArt'
import './Gallery.css'

export default function Gallery({ model }) {
  const [index, setIndex] = useState(0)
  const [rotate, setRotate] = useState(false)
  const dialog = useRef(null)
  const { photos, frames, name } = model
  return (
    <div className="gallery">
      {frames.length > 1 && (
        <div className="gallery__tabs">
          <button onClick={() => setRotate(!rotate)}>
            {rotate ? t('Фото', 'Photos') : t('Огляд 360°', '360° view')}
          </button>
        </div>
      )}
      {rotate ? (
        <Viewer360 title={name} frames={frames} />
      ) : photos.length ? (
        <>
          <button
            className="gallery__main"
            onClick={() => dialog.current.showModal()}
            aria-label={t('Збільшити фото', 'Enlarge photo')}
          >
            <img fetchPriority="high" src={photos[index]} alt={name + t(' — фото ', ' — photo ') + (index + 1)} />
          </button>
          <div className="gallery__thumbs">
            {photos.map((url, i) => (
              <button key={url} className={index === i ? 'is-active' : ''} onClick={() => setIndex(i)}>
                <img loading="lazy" src={url} alt={name + ' · ' + (i + 1)} />
              </button>
            ))}
          </div>
          <dialog ref={dialog}>
            <button onClick={() => dialog.current.close()}>{t('Закрити ✕', 'Close ✕')}</button>
            <img loading="lazy" src={photos[index]} alt={name + t(' — фото ', ' — photo ') + (index + 1)} />
          </dialog>
        </>
      ) : (
        <div className="gallery__main">
          <VehicleArt model={model} />
        </div>
      )}
    </div>
  )
}
