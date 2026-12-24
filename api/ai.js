import { runGemini } from '../lib/gemini.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Yalnızca POST isteği kabul edilir.' })
  try {
    const result = await runGemini(req.body || {})
    return res.status(200).json(result)
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.message || 'AI servisi şu anda kullanılamıyor.' })
  }
}
