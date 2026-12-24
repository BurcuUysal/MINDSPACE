import http from 'node:http'
import { runGemini } from './lib/gemini.js'

const server = http.createServer(async (req, res) => {
  if (req.url !== '/api/ai' || req.method !== 'POST') {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ error: 'Bulunamadı.' }))
  }
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 20000) {
      res.writeHead(413, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ error: 'İstek çok büyük.' }))
    }
  }
  try {
    const result = await runGemini(JSON.parse(raw || '{}'))
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(result))
  } catch (error) {
    res.writeHead(error.status || 500, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: error.message || 'AI servisi kullanılamıyor.' }))
  }
})
server.listen(3001, () => console.log('MINDSPACE AI backend: http://localhost:3001'))
