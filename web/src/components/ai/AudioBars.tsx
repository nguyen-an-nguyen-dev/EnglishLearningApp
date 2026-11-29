import { useEffect, useRef } from 'react'
import type { MicMeter, VoiceSignal } from './micMeter'

const BAR_COUNT = 5
const MIN_HEIGHT = 5
const RANGE = 16
/** Per-bar gain so neighbouring bands never rise as one block. */
const BAND_GAIN = [1.05, 0.9, 1.15, 0.95, 1.0]
const ATTACK = 0.5
const RELEASE = 0.16

interface AudioBarsProps {
  meter: MicMeter
  /** True while the microphone is open or the spoken reply is playing. */
  active: boolean
  /** `wave` invents a lively waveform when there is no audio graph to read. */
  fallback?: 'wave' | 'none'
}

/**
 * Five rounded bars. With a live analyser each bar follows its own frequency
 * band, so the waveform tracks the actual intensity of the learner's voice.
 * When the reply is synthesised audio we cannot tap (no analyser), the
 * `wave` fallback keeps the bars visibly moving instead of frozen.
 */
export function AudioBars({ meter, active, fallback = 'none' }: AudioBarsProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null)
  const signal = useRef<VoiceSignal>({ level: 0, pitch: 0, bands: new Float32Array(BAR_COUNT) })
  const smoothed = useRef<number[]>(Array.from({ length: BAR_COUNT }, () => 0))

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const bars = Array.from(host.children) as HTMLElement[]
    const levels = smoothed.current
    if (!active) {
      host.removeAttribute('data-live')
      levels.fill(0)
      for (const bar of bars) bar.style.removeProperty('--bar-live-height')
      return
    }
    host.setAttribute('data-live', 'true')

    let frame = 0
    const paint = (index: number, target: number) => {
      const current = levels[index]
      const next = current + (target - current) * (target > current ? ATTACK : RELEASE)
      levels[index] = next
      bars[index].style.setProperty('--bar-live-height', `${(MIN_HEIGHT + next * RANGE).toFixed(1)}px`)
    }
    const tick = () => {
      const now = performance.now() / 1000
      if (meter.ready()) {
        meter.readSignal(signal.current)
        const level = signal.current.level
        for (let index = 0; index < bars.length; index += 1) {
          const band = signal.current.bands[index] ?? 0
          // Own frequency band first; loudness only adds a little, so the bars
          // do not all jump together the way a canned animation does.
          const target = level < 0.02 ? 0 : Math.min(1, band * BAND_GAIN[index] + level * 0.12)
          paint(index, target)
        }
      } else if (fallback === 'wave') {
        for (let index = 0; index < bars.length; index += 1) {
          const wave = 0.5
            + 0.24 * Math.sin(now * (5.1 + index * 0.69) + index * 1.3)
            + 0.14 * Math.sin(now * (11.3 - index * 0.41) + index * 2.1)
          paint(index, Math.max(0.06, Math.min(1, wave)))
        }
      } else {
        for (let index = 0; index < bars.length; index += 1) paint(index, 0)
      }
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(frame)
      host.removeAttribute('data-live')
      levels.fill(0)
      for (const bar of bars) bar.style.removeProperty('--bar-live-height')
    }
  }, [active, fallback, meter])

  return (
    <span ref={hostRef} className="voice-bars" aria-hidden="true">
      {Array.from({ length: BAR_COUNT }, (_, index) => <i key={index} />)}
    </span>
  )
}
