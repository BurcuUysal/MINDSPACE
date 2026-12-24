import { parseModelJson, validateWidget } from './widgetSchema.js'

const TIMEOUT_MS = 25000

export async function understandIntent(prompt, widgets) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const instruction = `
Sen MINDSPACE adlı kişisel AI Canvas uygulamasının niyet çözümleyicisisin.
Kullanıcı isteğini önce anla. Genel bilgi/soru/sohbet ise doğrudan yanıtla; yalnızca kullanıcı bir araç, takip alanı veya tuval kutusu istediğinde widget oluştur. Aşağıdaki JSON işlemlerinden BİRİNİ döndür:
Genel soruya yanıt: {"action":"answer","answer":"Türkçe, açık ve faydalı yanıt"}
Yeni kutu: {"action":"create","widget":{"type":"note|todo|countdown|link|clock|progress|budget","title":"...","w":1,"h":1,...}}
Var olan kutuyu güncelle: {"action":"update","id":"mevcut-kutu-id","changes":{"title":"...","content":"..."}}
Kutu sil: {"action":"delete","id":"mevcut-kutu-id"}
Taşı: {"action":"move","id":"mevcut-kutu-id","position":"start|end"}
Boyutlandır: {"action":"resize","id":"mevcut-kutu-id","w":1|2,"h":1|2}
Yalnızca JSON döndür. Markdown veya açıklama ekleme. Asla HTML, CSS veya JavaScript üretme.
Sadece izin verilen widget türlerini kullan: note, todo, countdown, link, clock, progress, budget, weather.
ÖNEMLİ KARAR KURALLARI:
- Kullanıcı bilgi soruyor, fikir istiyor, bir konuyu açıklatıyor, çeviri/özet/öğrenme/kod yardımı istiyor veya sohbet ediyorsa action=answer kullan. Cevabı answer alanına koy.
- Kullanıcı açıkça tuvaline ekle, oluştur, takip et, liste yap, planlayıcı hazırla gibi bir araç istiyorsa action=create kullan.
- Eksik bilgi olmadan doğru araç oluşturulamıyorsa action=answer ile tek bir netleştirici soru sor.
- Her soruyu otomatik olarak not kutusuna çevirme.
- Gerçek zamanlı bilgi gerekiyorsa uydurma; elindeki veri yeterli değilse güncel kaynak gerektiğini açıkça belirt veya gerekli konum/tarih bilgisini sor.
Widget alanları:
- note: content
- todo: items (string dizisi)
- countdown: target (ISO tarih), description
- link: url (http/https), description
- clock: timezone (varsayılan Europe/Istanbul)
- progress: value (0-100), description
- budget: currency (TRY/USD/EUR/GBP), total, spent, entries [{label,amount}]
Tarih belirsizse countdown yerine note oluştur ve eksik tarihi açıklama olarak sor.
Var olan kutular: ${JSON.stringify(widgets.map(w => ({id:w.id,type:w.type,title:w.title})))}
Kullanıcı hangi kutudan bahsettiğini belirtirse mevcut id'yi kullan.
İstek mevcut kutuyu geliştirmek, değiştirmek, silmek, taşımak veya boyutlandırmakla ilgili değilse create kullan.
`

    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        prompt,
        widgets: widgets.map(w => ({ id: w.id, type: w.type, title: w.title })),
        context: {
          now: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul',
        },
      }),
    })

    if (!response.ok) {
      const details = await response.json().catch(() => null)
      const message = details?.error || details?.message || `AI servisi HTTP ${response.status} hatası verdi.`
      throw new Error(message)
    }

    const data = await response.json()
    if (data?.error) throw new Error(data.error)
    const parsed = parseModelJson(data.output)
    return validateOperation(parsed)
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('AI isteği zaman aşımına uğradı. Tekrar deneyebilirsin.')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function validateOperation(result) {
  const action = result.action
  if (!['answer', 'create', 'update', 'delete', 'move', 'resize'].includes(action)) {
    throw new Error('AI geçerli bir işlem türü döndürmedi.')
  }
  if (action === 'answer') {
    const answer = typeof result.answer === 'string' ? result.answer.trim().slice(0, 5000) : ''
    if (!answer) throw new Error('Yapay zekâ yanıt üretemedi. Tekrar deneyebilirsin.')
    return { action, answer }
  }
  if (action === 'create') return { action, widget: validateWidget(result.widget) }
  if (!result.id || typeof result.id !== 'string') throw new Error('İşlem için hedef kutu bulunamadı.')
  if (action === 'update') {
    const changes = { ...result.changes }
    if (changes.type || changes.id || changes.w || changes.h) delete changes.type
    if (Object.keys(changes).length === 0) throw new Error('Güncelleme için yeni bir içerik belirtilmedi.')
    return { action, id: result.id, changes }
  }
  if (action === 'resize') return { action, id: result.id, w: result.w === 2 ? 2 : 1, h: result.h === 2 ? 2 : 1 }
  if (action === 'move') return { action, id: result.id, position: result.position === 'start' ? 'start' : 'end' }
  return { action, id: result.id }
}

// Anahtar girilmeden de arayüz ve akış denenebilsin diye sınırlı demo modu.
// Gerçek doğal dil anlama için Ayarlar bölümüne Gemini API anahtarı girilmelidir.
export function localIntent(prompt, widgets) {
  const q = prompt.toLocaleLowerCase('tr-TR')
  const target = widgets.find((w) => q.includes(w.title.toLocaleLowerCase('tr-TR'))) || widgets[0]

  if (/(sil|kaldır|yok et)/.test(q) && target) return { action: 'delete', id: target.id }
  if (/(büyüt|genişlet)/.test(q) && target) return { action: 'resize', id: target.id, w: 2, h: 2 }
  if (/(küçült|daralt)/.test(q) && target) return { action: 'resize', id: target.id, w: 1, h: 1 }
  if (/(taşı|en sona|sona al)/.test(q) && target) return { action: 'move', id: target.id, position: 'end' }
  if (/(başına al|öne al)/.test(q) && target) return { action: 'move', id: target.id, position: 'start' }

  let widget
  if (/(geri say|sınav|kaç gün|doğum günü|etkinlik)/.test(q)) {
    const dateMatch = prompt.match(/(\d{4}-\d{2}-\d{2})/)
    const date = dateMatch ? `${dateMatch[1]}T09:00:00` : ''
    if (date) widget = { type: 'countdown', title: prompt.slice(0, 42), target: date, description: 'Hedefine kalan süre', w: 1, h: 1 }
    else widget = { type: 'note', title: 'Tarih gerekli', content: 'Geri sayım oluşturmak için tarihi YYYY-AA-GG biçiminde yaz. Örnek: 2027-01-15', w: 1, h: 1 }
  } else if (/(yapılacak|görev|todo|alışveriş list)/.test(q)) {
    widget = { type: 'todo', title: 'Yapılacaklarım', items: ['İlk görevini yaz', 'Tamamladığında işaretle'], w: 1, h: 2 }
  } else if (/(harcama|bütçe|butce|para takip)/.test(q)) {
    widget = { type: 'budget', title: 'Bütçe takipçisi', currency: 'TRY', total: 10000, spent: 0, entries: [], w: 1, h: 2 }
  } else if (/(saat|zaman)/.test(q)) {
    widget = { type: 'clock', title: 'Dünya saati', timezone: 'Europe/Istanbul', w: 1, h: 1 }
  } else if (/(ilerleme|hedef|progress)/.test(q)) {
    widget = { type: 'progress', title: 'Hedef takibi', value: 25, description: 'İlerlemeni güncelle', w: 1, h: 1 }
  } else if (/(link|bağlantı|site|web sitesi)/.test(q)) {
    const url = prompt.match(/https?:\/\/[^\s]+/)?.[0]
    if (url) widget = { type: 'link', title: 'Kaydedilen bağlantı', url, description: 'Hızlı erişim', w: 1, h: 1 }
  }
  if (!widget) widget = { type: 'note', title: prompt.trim().slice(0, 42) || 'Yeni not', content: prompt.trim(), w: 1, h: 1 }
  return { action: 'create', widget: validateWidget(widget), demoMode: true }
}
