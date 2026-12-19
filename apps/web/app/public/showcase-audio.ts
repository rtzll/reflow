import {
  type BuiltinCue,
  glass,
  play as playSound,
  setEnabled,
  setVolume,
  unlock,
} from '@anaarsonist/ruido'

// A second committed action can arrive inside Ruido's default 20–35 ms interval.
function cue(name: BuiltinCue) {
  return { ...glass.cues[name], minInterval: 0 }
}

const cues = {
  tap: cue('tap'),
  select: cue('select'),
  navigate: cue('tap'),
  tick: cue('type'),
  toggle: cue('toggle'),
  open: cue('open'),
  close: cue('close'),
  ready: cue('notify'),
  success: cue('success'),
  error: cue('error'),
  warning: cue('warning'),
  attention: cue('notify'),
}

let enabled = false
let latestCue = 0

export function setSoundEnabled(next: boolean) {
  if (enabled === next) return
  enabled = next
  latestCue++
  setEnabled(next)
  setVolume(next ? 0.6 : 0)
}

export async function unlockSound() {
  if (!enabled || navigator.userActivation?.hasBeenActive === false) return false
  return unlock().catch(() => false)
}

interface CueOptions {
  direction?: 'forward' | 'back'
  emphasis?: 'subtle'
  volume?: number
}

export async function play(cue: keyof typeof cues, options: CueOptions = {}) {
  const requested = ++latestCue
  // A newer action or mute can supersede this cue while audio resumes.
  if (!(await unlockSound()) || requested !== latestCue) return
  const { direction, emphasis, volume } = options
  playSound(cues[cue], { emphasis, volume, pitch: direction === 'back' ? -2 : 0 })
}
