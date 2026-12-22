import { memo, useId } from 'react'

// Interleaved ribbons share a baseline at both edges of the voice stage.
const ribbons = Array.from({ length: 53 }, (_, i) => {
  const t = i / 52
  return `M-3 107 C65 ${110 - 14 * t},90 ${67 + 90 * t},137 ${105 + 10 * t}
    S215 ${-48 + 245 * t},289 ${97 + 23 * t}
    S363 ${228 - 288 * t},432 ${102 - 10 * t}
    S511 ${134 - 65 * t},583 106`
})

export const Signal = memo(function Signal({ active = false }: { active?: boolean }) {
  const id = useId()
  return (
    <svg
      className={'signal' + (active ? ' sounding' : '')}
      viewBox="0 0 580 212"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id={id}>
          {['#97511300', '#cd722e', '#ffa034', '#ffe6a1', '#ffaa35', '#ef821c', '#ae521000'].map(
            (color, i) => (
              <stop key={i} offset={i / 6} stopColor={color} />
            ),
          )}
        </linearGradient>
        <radialGradient id={id + 'halo'}>
          <stop stopColor="#ff9d18" stopOpacity=".26" />
          <stop offset="1" stopColor="#f68112" stopOpacity="0" />
        </radialGradient>
        <pattern id={id + 'grid'} width="15" height="15" patternUnits="userSpaceOnUse">
          <circle cx="7" cy="7" r=".8" fill="#ffc17c" fillOpacity=".21" />
        </pattern>
      </defs>
      <rect width="580" height="212" fill={`url(#${id}grid)`} />
      <ellipse cx="290" cy="107" rx="280" ry="97" fill={`url(#${id}halo)`} />
      <g stroke={`url(#${id})`}>
        {ribbons.map((d, i) => (
          <path
            key={i}
            d={d}
            strokeWidth={i % 13 ? 0.8 : 1.6}
            opacity={0.42 + 0.5 * Math.abs(Math.cos(i / 8.3))}
          />
        ))}
        <g className="echo" transform="translate(580 211) rotate(180)" opacity=".55">
          {ribbons
            .filter((_, i) => i % 3 === 0)
            .map((d, i) => (
              <path key={i} d={d} strokeWidth=".8" />
            ))}
        </g>
      </g>
    </svg>
  )
})
