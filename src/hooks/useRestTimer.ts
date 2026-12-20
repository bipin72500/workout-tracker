import { useCallback, useEffect, useRef, useState } from 'react'

interface UseRestTimerOptions {
  soundEnabled: boolean
  vibrateEnabled: boolean
  onFinish?: (label: string) => void
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    ;[0, 0.22].forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(idx === 0 ? 660 : 880, now + offset)
      gain.gain.setValueAtTime(0.001, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.2)
    })
  } catch {
    // AudioContext blocked or unsupported
  }
}

export function useRestTimer({ soundEnabled, vibrateEnabled, onFinish }: UseRestTimerOptions) {
  const [totalSeconds, setTotalSeconds] = useState(0)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [label, setLabel] = useState('Rest Timer')
  const endTimeRef = useRef<number | null>(null)
  const onFinishRef = useRef(onFinish)
  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  const startTimer = useCallback((seconds: number, exerciseLabel = 'Rest Timer') => {
    const safe = Math.max(15, Math.round(seconds))
    setTotalSeconds(safe)
    setRemainingSeconds(safe)
    setLabel(exerciseLabel)
    endTimeRef.current = Date.now() + safe * 1000
    setIsRunning(true)
  }, [])

  const adjustTimer = useCallback((deltaSeconds: number) => {
    setRemainingSeconds((prev) => {
      const next = Math.max(0, prev + deltaSeconds)
      if (next === 0) {
        endTimeRef.current = null
        setIsRunning(false)
        return 0
      }
      endTimeRef.current = Date.now() + next * 1000
      setTotalSeconds((prevTotal) => Math.max(prevTotal, next))
      return next
    })
  }, [])

  const skipTimer = useCallback(() => {
    endTimeRef.current = null
    setIsRunning(false)
    setRemainingSeconds(0)
    setTotalSeconds(0)
  }, [])

  useEffect(() => {
    if (!isRunning) return

    const id = window.setInterval(() => {
      if (endTimeRef.current === null) return
      const left = Math.ceil((endTimeRef.current - Date.now()) / 1000)
      if (left <= 0) {
        endTimeRef.current = null
        setIsRunning(false)
        setRemainingSeconds(0)
        if (soundEnabled) playBeep()
        if (vibrateEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate([160, 80, 160])
          } catch {
            // ignore
          }
        }
        onFinishRef.current?.(label)
      } else {
        setRemainingSeconds(left)
      }
    }, 250)

    return () => window.clearInterval(id)
  }, [isRunning, soundEnabled, vibrateEnabled, label])

  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / totalSeconds)) : 0

  return {
    isActive: isRunning || remainingSeconds > 0,
    isRunning,
    totalSeconds,
    remainingSeconds,
    progress,
    label,
    startTimer,
    adjustTimer,
    skipTimer,
  }
}
