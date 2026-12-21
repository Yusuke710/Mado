// Scribe-compatible realtime speech models. Keep audio and token handling
// outside the overlay. Only the single-use token goes into the socket URL.
export async function recognize({
  key,
  model,
  signal,
  onText,
  onReady,
  onError,
}) {
  const res = await fetch(
    'https://api.elevenlabs.io/v1/single-use-token/realtime_scribe',
    {
      method: 'POST',
      headers: { 'xi-api-key': key },
      signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    },
  )
  if (!res.ok) throw Error('Check your ElevenLabs key and speech credits.')
  const { token } = await res.json()
  if (!token) throw Error('Could not get a speech session. Check ElevenLabs.')
  signal.throwIfAborted()
  const query = new URLSearchParams({
    token,
    model_id: model,
    audio_format: 'pcm_24000',
    language_code: 'ja',
    commit_strategy: 'manual',
  })
  const socket = new WebSocket(
    'wss://api.elevenlabs.io/v1/speech-to-text/realtime?' + query,
  )
  const deadline = setTimeout(
    () => onError('Speech took too long to connect. Try again.'),
    12000,
  )
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(deadline)
      socket.close()
    },
    { once: true },
  )
  socket.onclose = () => {
    if (!signal.aborted)
      onError('Speech disconnected. Start again to reconnect.')
  }
  socket.onmessage = ({ data }) => {
    if (signal.aborted) return
    let event
    try {
      event = JSON.parse(data)
    } catch {
      return
    }
    const type = event.message_type
    if (type === 'session_started') {
      clearTimeout(deadline)
      onReady()
    } else if (type === 'partial_transcript' || type === 'committed_transcript')
      onText(event.text || '', type === 'committed_transcript')
    else if (/error|exceeded|denied|time_limit|insufficient/.test(type))
      onError('Check the ElevenLabs model, permissions and credits.')
  }
  return (buffer, commit) => {
    if (socket.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > 240000)
      return onError(
        'Audio is falling behind. Check your connection and restart.',
      )
    socket.send(
      JSON.stringify({
        message_type: 'input_audio_chunk',
        audio_base_64: btoa(String.fromCharCode(...new Uint8Array(buffer))),
        sample_rate: 24000,
        commit,
      }),
    )
  }
}
