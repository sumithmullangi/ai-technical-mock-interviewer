import { memo, useId } from 'react'

// A fan of phase-shifted curves follows the voice signal into the demo.
// The two edges have different envelopes so the middle stays quiet behind the copy.
const strands = Array.from({ length: 72 }, (_, i) => {
  const t = i / 71
  const bend = Math.sin(t * Math.PI)
  const y = 401 - bend * 62
  return {
    path: `M-50 ${136 + t * 370}
      C${152 + t * 88} ${-24 + 650 * t},${218 + 82 * t} ${609 - 347 * t},${420 + t * 96} ${y + 50 * t}
      S${794 - 173 * t} ${2 * (y + 67 * t) - (510 - 503 * t)},${989 - 38 * t} ${y + 67 * t}
      C${1184 + 97 * t} ${510 - 503 * t},${1308 - 62 * t} ${36 + 519 * t},1490 ${120 + 307 * t}`,
    opacity: 0.15 + 0.31 * (1 - t) + 0.29 * Math.pow(Math.cos(2.4 * Math.PI * t), 8),
  }
})

export const VoiceLandscape = memo(function VoiceLandscape() {
  const id = useId()
  return (
    <svg
      className="voice-landscape"
      viewBox="0 0 1440 560"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#e47923" />
          <stop offset=".1" stopColor="#ffbe67" />
          <stop offset=".23" stopColor="#f0902c" />
          <stop offset=".43" stopColor="#955211" stopOpacity=".12" />
          <stop offset=".57" stopColor="#955211" stopOpacity=".12" />
          <stop offset=".74" stopColor="#de791b" />
          <stop offset=".92" stopColor="#ffc574" />
          <stop offset="1" stopColor="#e48b36" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeWidth=".8">
        {strands.map(({ path, opacity }, i) => (
          <path
            key={i}
            d={path}
            strokeOpacity={opacity}
            strokeDasharray={i % 4 === 1 ? '1 4' : undefined}
          />
        ))}
      </g>
    </svg>
  )
})
