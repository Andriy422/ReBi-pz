import { t } from '../../language'

export default function VehicleArt({ model, priority = false }) {
  if (model.photos?.length)
    return (
      <img
        className="ride-art"
        src={model.photos[0]}
        alt={model.name}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    )
  const moped = model.type === 'moped'
  const accent = ['#f36a24', '#3c8479', '#6887ac', '#df9230'][model.id % 4]
  return (
    <svg
      className="ride-art"
      viewBox="0 0 450 270"
      role="img"
      aria-label={
        moped
          ? t('Ілюстрація електромопеда', 'Electric moped illustration')
          : t('Ілюстрація електровелосипеда', 'E-bike illustration')
      }
    >
      <ellipse cx="225" cy="246" rx="196" ry="9" fill="#41240a" opacity=".11" />
      <g strokeLinecap="round" strokeLinejoin="round" fill="none" stroke="#242323">
        {[108, 344].map((cx) => (
          <g key={cx} transform={'translate(' + cx + ' ' + (moped ? 192 : 171) + ')'}>
            <circle r={moped ? 44 : 69} strokeWidth={moped ? 24 : 14} />
            <circle r={moped ? 31 : 60} stroke="#8a877d" strokeWidth="3" />
            {Array.from({ length: moped ? 5 : 13 }, (_, i) => (
              <path
                key={i}
                transform={'rotate(' + i * (moped ? 36 : 180 / 13) + ')'}
                d={moped ? 'M0 -32V32' : 'M0 -59V59'}
                stroke="#808080"
                strokeWidth={moped ? 6 : 1}
              />
            ))}
            <circle r="12" fill="#343433" strokeWidth="4" />
          </g>
        ))}
        {moped ? (
          <g>
            <path d="M108 192L148 125H199L224 170H316L287 55L261 42" strokeWidth="15" />
            <path d="M344 192L291 58" strokeWidth="10" />
            <path
              d="M56 124Q68 94 127 100L207 110L220 153L273 153Q305 135 277 57L308 50Q355 123 294 178H195Q176 116 56 144Z"
              fill={accent}
              strokeWidth="4"
            />
            <path d="M82 101Q74 82 103 83L204 95Q230 103 207 115Z" fill="#333" strokeWidth="5" />
            <path d="M301 149Q348 109 389 159" stroke={accent} strokeWidth="11" />
            <path d="M129 125H173" stroke="white" strokeWidth="5" />
            <circle cx="307" cy="55" r="17" fill="#fff0b9" strokeWidth="6" />
          </g>
        ) : (
          <g>
            <path d="M108 171L211 184L186 87Z" strokeWidth="8" />
            <path d="M344 171L294 43L270 37H255M192 98L173 52" strokeWidth="9" />
            <path d="M108 171L191 92L211 184L309 85L304 69L191 92L211 184Z" stroke={accent} strokeWidth="13" />
            <path d="M230 165L291 103" strokeWidth="20" />
            <path d="M229 157L282 103" stroke={accent} strokeWidth="5" />
            <path d="M150 50Q160 46 198 52L174 56H152Z" fill="#333" strokeWidth="9" />
            <path d="M307 81L329 136" strokeWidth="14" />
            <path d="M345 171L328 130" stroke="#676765" strokeWidth="8" />
            <circle cx="211" cy="184" r="20" fill="#30302e" />
            <path d="M211 184L231 206H242" stroke="#787774" strokeWidth="6" />
          </g>
        )}
      </g>
    </svg>
  )
}
