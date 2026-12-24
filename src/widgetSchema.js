// LLM çıktısı hiçbir zaman HTML/JavaScript olarak çalıştırılmaz.
// Yalnızca aşağıdaki izin verilen widget tipleri ekrana çizilir.
export const WIDGET_TYPES = ['note', 'todo', 'countdown', 'link', 'clock', 'progress', 'budget', 'weather']

export function validateWidget(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Yapay zekâ geçerli bir kutu tanımı döndürmedi.')
  }

  const type = String(value.type || '').toLowerCase()
  if (!WIDGET_TYPES.includes(type)) {
    throw new Error(`Desteklenmeyen kutu türü: ${type || 'boş'}`)
  }

  const title = typeof value.title === 'string' ? value.title.trim().slice(0, 70) : ''
  if (!title) throw new Error('Kutu başlığı eksik.')

  const widget = {
    type,
    title,
    w: clampNumber(value.w, 1, 2, 1),
    h: clampNumber(value.h, 1, 2, 1),
  }

  if (type === 'note') {
    widget.content = safeText(value.content || 'Notlarını buraya yazabilirsin.', 1200)
  }
  if (type === 'todo') {
    widget.items = Array.isArray(value.items)
      ? value.items.slice(0, 20).map((item) => ({
          text: safeText(typeof item === 'string' ? item : item.text, 100),
          done: Boolean(typeof item === 'object' && item.done),
        })).filter((item) => item.text)
      : [{ text: 'İlk görevini ekle', done: false }]
  }
  if (type === 'countdown') {
    const target = typeof value.target === 'string' ? value.target : ''
    if (!target || Number.isNaN(new Date(target).getTime())) {
      throw new Error('Geri sayım için geçerli bir tarih gerekli.')
    }
    widget.target = target
    widget.description = safeText(value.description || 'Etkinliğe kalan süre', 120)
    if (value.progress !== undefined) widget.progress = clampNumber(value.progress, 0, 100, 0)
  }
  if (type === 'link') {
    let url
    try {
      url = new URL(value.url)
    } catch {
      throw new Error('Bağlantı kutusu için geçerli bir URL gerekli.')
    }
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Yalnızca http/https bağlantıları kullanılabilir.')
    widget.url = url.href
    widget.description = safeText(value.description || 'Kaydedilmiş bağlantı', 140)
  }
  if (type === 'clock') {
    widget.timezone = safeText(value.timezone || 'Europe/Istanbul', 60)
    try { new Intl.DateTimeFormat('tr-TR', { timeZone: widget.timezone }) }
    catch { widget.timezone = 'Europe/Istanbul' }
  }
  if (type === 'progress') {
    widget.value = clampNumber(value.value, 0, 100, 0)
    widget.description = safeText(value.description || 'Hedefine doğru ilerlemen', 140)
  }
  if (type === 'weather') {
    widget.city = safeText(value.city || '', 80)
    if (!widget.city) throw new Error('Hava durumu kutusu için şehir adı gerekli.')
    widget.temperature = clampNumber(value.temperature, -100, 70, 0)
    widget.description = safeText(value.description || 'Hava durumu', 120)
    widget.feelsLike = clampNumber(value.feelsLike, -100, 70, widget.temperature)
    widget.humidity = clampNumber(value.humidity, 0, 100, 0)
    widget.windSpeed = clampNumber(value.windSpeed, 0, 300, 0)
    widget.weatherCode = clampNumber(value.weatherCode, 0, 99, 0)
    widget.updatedAt = safeText(value.updatedAt || new Date().toISOString(), 40)
  }
  if (type === 'budget') {
    widget.currency = ['TRY', 'USD', 'EUR', 'GBP'].includes(value.currency) ? value.currency : 'TRY'
    widget.total = clampNumber(value.total, 0, 100000000, 0)
    widget.spent = clampNumber(value.spent, 0, 100000000, 0)
    widget.entries = Array.isArray(value.entries) ? value.entries.slice(0, 20).map((entry) => ({
      label: safeText(entry.label || 'Harcama', 60),
      amount: clampNumber(entry.amount, 0, 100000000, 0),
    })) : []
  }
  return widget
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

function safeText(value, max) {
  return String(value ?? '').replace(/[<>]/g, '').trim().slice(0, max)
}

export function parseModelJson(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('Yapay zekâ boş yanıt verdi.')
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let parsed
  try { parsed = JSON.parse(cleaned) }
  catch { throw new Error('Yapay zekâ yanıtı JSON biçiminde değil. Lütfen isteğini yeniden ifade et.') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Yapay zekâ yanıtının biçimi beklenen yapıda değil.')
  }
  return parsed
}
