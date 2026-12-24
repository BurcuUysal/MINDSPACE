const MODEL = 'gemini-3.5-flash-lite'

export async function runGemini({ prompt, widgets = [], context = {} }) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    const error = new Error('Sunucu AI anahtarı yapılandırılmamış. Proje yöneticisi GEMINI_API_KEY ayarını yapmalı.')
    error.status = 503
    throw error
  }
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 6000) {
    const error = new Error('Geçerli bir istek yazmalısın (en fazla 6000 karakter).')
    error.status = 400
    throw error
  }
  const safeWidgets = Array.isArray(widgets) ? widgets.slice(0, 40).map(w => ({ id: String(w.id || '').slice(0, 100), type: String(w.type || '').slice(0, 30), title: String(w.title || '').slice(0, 120) })) : []
  const now = typeof context.now === 'string' && !Number.isNaN(Date.parse(context.now)) ? context.now : new Date().toISOString()
  const timezone = typeof context.timezone === 'string' ? context.timezone.slice(0, 80) : 'Europe/Istanbul'
  const instruction = `Sen MINDSPACE adlı kişisel AI Canvas uygulamasının asistanısın. Kullanıcıya genel sorularda doğrudan, doğru ve Türkçe yanıt ver. Kullanıcının cihazından gelen güncel bağlam: ISO zaman ${now}; zaman dilimi ${timezone}. Güncel tarih, saat, hafta günü veya takvim sorularında kesin olarak bu bağlamı kullan; gerçek zamanlı bilgi uydurma. Bilgi güncel değilse bunu belirt. Kullanıcı açıkça tuvaline bir araç/kutu eklemek isterse widget oluştur. Eksik bilgi varsa tek net soru sor. Yalnızca JSON döndür, Markdown ekleme.\n\nİzin verilen yanıt biçimleri:\nGenel yanıt: {"action":"answer","answer":"..."}\nYeni widget: {"action":"create","widget":{"type":"note|todo|countdown|link|clock|progress|budget","title":"...","w":1,"h":1,...}}\nGüncelle: {"action":"update","id":"...","changes":{"title":"...","content":"..."}}\nSil: {"action":"delete","id":"..."}\nTaşı: {"action":"move","id":"...","position":"start|end"}\nBoyutlandır: {"action":"resize","id":"...","w":1|2,"h":1|2}\nWidget türleri: note(content), todo(items string[]), countdown(target ISO tarih,description), link(url,description), clock(timezone), progress(value 0-100,description), budget(currency,total,spent,entries).\nMevcut widgetlar: ${JSON.stringify(safeWidgets)}\nKullanıcı yalnızca bilgi soruyorsa action=answer. Her soruyu widget yapma. Kullanıcı açıkça oluştur/tuvalime ekle/liste hazırla/planlayıcı oluştur derse action=create. HTML, CSS veya JS üretme.`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 25000)
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
      body: JSON.stringify({ systemInstruction: { parts: [{ text: instruction }] }, contents: [{ role: 'user', parts: [{ text: prompt.trim() }] }], generationConfig: { responseMimeType: 'application/json' } })
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const error = new Error(data?.error?.message || `Gemini servisi ${response.status} hatası verdi.`)
      error.status = response.status >= 500 ? 502 : 400
      throw error
    }
    const output = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('')
    if (!output) throw new Error('AI boş yanıt verdi. Tekrar deneyebilirsin.')
    return { output }
  } catch (error) {
    if (error.name === 'AbortError') {
      const timeout = new Error('AI isteği zaman aşımına uğradı. Tekrar deneyebilirsin.')
      timeout.status = 504
      throw timeout
    }
    throw error
  } finally { clearTimeout(timer) }
}
