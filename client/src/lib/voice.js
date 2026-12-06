// Voice for the support assistant, using the browser's built-in Web Speech API (free, no API key).
//   Speech to text: SpeechRecognition (Chrome, Edge, Safari, Android, iOS Safari). Not in Firefox.
//   Text to speech: speechSynthesis (all modern browsers).
// Indian English (en-IN) is used, so Indian names, places and accents are recognised better.
import { useEffect, useRef, useState } from 'react'

export const VOICE_LANG = 'en-IN'

const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition ?? window.webkitSpeechRecognition) : null
export const canListen = !!Recognition
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow the microphone for this site in your browser settings.',
  'service-not-allowed': 'Microphone access is blocked. Allow the microphone for this site in your browser settings.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice typing needs an internet connection.',
}

/**
 * Speech to text. start() listens until the user stops talking; `onFinal(text)` gets what they said.
 * While listening, `interim` holds the words heard so far (shown live in the input).
 */
export function useSpeechInput({ onFinal }) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const rec = useRef(null)
  const finalCb = useRef(onFinal)
  useEffect(() => {
    finalCb.current = onFinal
  }, [onFinal])
  useEffect(() => () => rec.current?.abort(), [])

  const start = () => {
    if (!Recognition || listening) return
    stopSpeaking() // don't record the assistant's own voice
    const r = new Recognition()
    r.lang = VOICE_LANG
    r.interimResults = true
    r.continuous = false // stops by itself after a pause
    let finalText = ''
    r.onresult = (e) => {
      let heard = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript
        else heard += e.results[i][0].transcript
      }
      setInterim((finalText + heard).trim())
    }
    r.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') setError(ERRORS[e.error] ?? 'Voice typing stopped. Please try again.')
    }
    r.onend = () => {
      setListening(false)
      setInterim('')
      rec.current = null
      if (finalText.trim()) finalCb.current?.(finalText.trim())
    }
    rec.current = r
    setError('')
    setInterim('')
    setListening(true)
    try {
      r.start()
    } catch {
      setListening(false)
    }
  }
  const stop = () => rec.current?.stop() // ends listening and sends what was heard

  return { supported: canListen, listening, interim, error, start, stop }
}

/** Reads text aloud in an Indian English voice when the device has one. */
export function speak(text, { onEnd } = {}) {
  if (!canSpeak || !text) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/₹/g, 'rupees '))
  u.lang = VOICE_LANG
  const voices = window.speechSynthesis.getVoices()
  u.voice = voices.find((v) => v.lang === 'en-IN') ?? voices.find((v) => v.lang?.startsWith('en')) ?? null
  u.rate = 1
  u.onend = () => onEnd?.()
  u.onerror = () => onEnd?.()
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (canSpeak) window.speechSynthesis.cancel()
}
