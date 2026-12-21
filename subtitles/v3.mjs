import WebSocket from 'ws'
export function streamSTT(receive) {
  const begin = Date.now()
  const ws = new WebSocket(
    'wss://api.elevenlabs.io/v1/speech-to-text/realtime?model_id=scribe_v3_live&audio_format=pcm_24000&language_code=ja&commit_strategy=manual',
    {
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY },
      handshakeTimeout: 7000,
    },
  )
  ws.on('message', (raw) => {
    const m = JSON.parse(raw)
    receive(m.message_type, m.text || '', Date.now() - begin)
  })
  ws.on('close', () => receive('disconnected', '', Date.now() - begin))
  ws.on('error', (e) => receive('error', e.message, Date.now() - begin))
  return {
    send(pcm, commit) {
      if (ws.readyState === 1)
        ws.send(
          JSON.stringify({
            message_type: 'input_audio_chunk',
            audio_base_64: pcm.toString('base64'),
            sample_rate: 24000,
            commit,
          }),
        )
    },
    end() {
      ws.close()
    },
  }
}
