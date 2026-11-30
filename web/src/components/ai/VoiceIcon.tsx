import { MicrophoneSlash } from '@phosphor-icons/react'
import { AudioBars } from './AudioBars'
import type { MicMeter } from './micMeter'

/** Every state the voice button can show. */
export type VoiceState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'typing'
  | 'unavailable'

interface VoiceIconProps {
  state: VoiceState
  meter: MicMeter
  playingAudio: boolean
}

/** Four equal dots that ride a wave while the model is thinking. */
function ThinkingDots() {
  return (
    <span className="voice-dots" aria-hidden="true">
      <i /><i /><i /><i />
    </span>
  )
}

/** White pencil with an ink outline, as the typing button of the reference. */
function PenGlyph() {
  return (
    <svg
      className="voice-pen"
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="#ffffff"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      <path d="m14 6 4 4" fill="none" />
    </svg>
  )
}

/**
 * Idle, listening and speaking share the five-bar waveform (animated by the
 * pill state), thinking swaps to four wave dots, typing shows the pencil and an
 * unavailable mic shows the crossed microphone.
 */
export function VoiceIcon({ state, meter, playingAudio }: VoiceIconProps) {
  if (state === 'thinking') return <ThinkingDots />
  if (state === 'typing') return <PenGlyph />
  if (state === 'unavailable') return <MicrophoneSlash size={21} weight="bold" aria-hidden="true" />
  return (
    <AudioBars
      meter={meter}
      active={playingAudio || state === 'listening' || state === 'speaking'}
      fallback={state === 'speaking' ? 'wave' : 'none'}
    />
  )
}
