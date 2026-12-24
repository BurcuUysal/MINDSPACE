import { useEffect, useMemo, useRef, useState } from 'react'
import { understandIntent } from './ai'
import { validateWidget } from './widgetSchema'
import './App.css'

const USERS_KEY = 'mindspace_users_v1'
const SESSION_KEY = 'mindspace_session_v1'
const KEY_PREFIX = 'mindspace_canvas_'

function readJSON(key, fallback) {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}
function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}
function makeId() {
  return globalThis.crypto?.randomUUID?.() || `w-${Date.now()}-${Math.random().toString(16).slice(2)}`
}
function newWidget(widget) {
  return { ...validateWidget(widget), id: makeId(), x: 0, y: 0, createdAt: Date.now() }
}
function formatMoney(amount, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount || 0)
}

function parseCountdownTarget(text) {
  const isoMatch = text.match(/(?:^|[^0-9])(\d{4})-(\d{1,2})-(\d{1,2})(?:[^0-9]|$)/)
  if (isoMatch) {
    const [, year, month, day] = isoMatch
    const date = new Date(Number(year), Number(month) - 1, Number(day), 9, 0, 0)
    if (!Number.isNaN(date.getTime())) return date
  }

  const dottedMatch = text.match(/(?:^|[^0-9])(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[^0-9]|$)/)
  if (dottedMatch) {
    const [, day, month, year] = dottedMatch
    const date = new Date(Number(year), Number(month) - 1, Number(day), 9, 0, 0)
    if (!Number.isNaN(date.getTime())) return date
  }

  const now = new Date()
  if (/bugün/.test(text)) return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
  if (/yarın/.test(text)) return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0)

  const dayMatch = text.match(/(\d+)\s*(?:gün|gun)\s+(?:sonra|için)/)
  if (dayMatch) return new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(dayMatch[1]), 9, 0, 0)

  const weekMatch = text.match(/(\d+)\s*(?:hafta)\s+(?:sonra|için)/)
  if (weekMatch) return new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(weekMatch[1]) * 7, 9, 0, 0)

  return null
}

function weatherEmoji(code) {
  if (code === 0) return '☀️'
  if ([1, 2].includes(code)) return '🌤️'
  if (code === 3) return '☁️'
  if ([45, 48].includes(code)) return '🌫️'
  if ([51, 53, 55, 56, 57].includes(code)) return '🌦️'
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return '🌧️'
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '❄️'
  if ([95, 96, 99].includes(code)) return '⛈️'
  return '🌡️'
}

async function fetchWeatherForCity(city) {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr&format=json`
  const geoResponse = await fetch(geoUrl)
  if (!geoResponse.ok) throw new Error('Şehir araması şu anda yapılamıyor. Tekrar deneyebilirsin.')
  const geo = await geoResponse.json()
  const place = geo.results?.[0]
  if (!place) throw new Error(`${city} için şehir bulunamadı. Şehir adını kontrol edip tekrar yaz.`)
  const params = new URLSearchParams({ latitude: place.latitude, longitude: place.longitude, current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m', timezone: 'auto' })
  const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
  if (!weatherResponse.ok) throw new Error('Hava durumu verisi alınamadı. Biraz sonra tekrar dene.')
  const data = await weatherResponse.json()
  const current = data.current
  if (!current) throw new Error('Hava durumu servisi geçerli veri döndürmedi.')
  const descriptions = { 0: 'Açık', 1: 'Çoğunlukla açık', 2: 'Parçalı bulutlu', 3: 'Kapalı', 45: 'Sisli', 48: 'Kırağılı sis', 51: 'Hafif çisenti', 53: 'Çisenti', 55: 'Yoğun çisenti', 61: 'Hafif yağmurlu', 63: 'Yağmurlu', 65: 'Kuvvetli yağmurlu', 71: 'Hafif kar yağışlı', 73: 'Kar yağışlı', 75: 'Yoğun kar yağışlı', 80: 'Sağanak yağışlı', 81: 'Sağanak yağışlı', 82: 'Kuvvetli sağanak', 95: 'Gök gürültülü fırtına', 96: 'Dolu ihtimalli fırtına', 99: 'Kuvvetli fırtına' }
  return validateWidget({ type: 'weather', title: `${place.name} hava durumu`, city: [place.name, place.admin1].filter(Boolean).join(', '), temperature: current.temperature_2m, feelsLike: current.apparent_temperature, humidity: current.relative_humidity_2m, windSpeed: current.wind_speed_10m, weatherCode: current.weather_code, description: descriptions[current.weather_code] || 'Güncel hava durumu', updatedAt: current.time, w: 1, h: 1 })
}

function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    const clean = username.trim().replace(/\s+/g, ' ').slice(0, 32)
    if (clean.length < 2) return setError('En az 2 karakterli bir kullanıcı adı gir.')
    onLogin(clean)
  }
  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brand login-brand"><span className="brand-mark">m</span><span className="brand-name">mindspace</span></div>
        <div className="login-kicker">SENİN ALANIN, SENİN KURALLARIN</div>
        <h1>İhtiyaçlarına<br /><em>alan aç.</em></h1>
        <p>Kendi kişisel alanını oluştur. Ne istediğini anlat, MINDSPACE senin için bir araç hazırlasın.</p>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="username">Kullanıcı adı</label>
          <input id="username" value={username} onChange={e => { setUsername(e.target.value); setError('') }} placeholder="Örn. burcu" autoComplete="username" autoFocus />
          {error && <div className="inline-error">{error}</div>}
          <button className="primary-button" type="submit">Çalışma alanıma gir <span>→</span></button>
        </form>
        <div className="login-foot">Basit yerel oturum · Hesabın yalnızca bu tarayıcıda saklanır</div>
      </div>
      <div className="login-decoration decor-one" /><div className="login-decoration decor-two" />
    </div>
  )
}

function Widget({ widget, onChange, onDelete, onEdit, onMoveStart, onResizeStart, onShrink, onGrow }) {
  const [todoText, setTodoText] = useState('')
  const [entryLabel, setEntryLabel] = useState('')
  const [entryAmount, setEntryAmount] = useState('')
  const [noteText, setNoteText] = useState(widget.content || '')

  useEffect(() => setNoteText(widget.content || ''), [widget.content])

  function update(patch) { onChange(widget.id, patch) }
  function addTodo(event) {
    event.preventDefault()
    if (!todoText.trim()) return
    update({ items: [...(widget.items || []), { text: todoText.trim(), done: false }] })
    setTodoText('')
  }
  function addExpense(event) {
    event.preventDefault()
    const amount = Number(entryAmount)
    if (!entryLabel.trim() || !Number.isFinite(amount) || amount <= 0) return
    const entries = [...(widget.entries || []), { label: entryLabel.trim(), amount }]
    update({ entries, spent: entries.reduce((sum, item) => sum + item.amount, 0) })
    setEntryLabel(''); setEntryAmount('')
  }
  const remaining = Math.max(0, new Date(widget.target).getTime() - Date.now())
  const days = Math.floor(remaining / 86400000)
  const hours = Math.floor((remaining % 86400000) / 3600000)

  return (
    <article
      className={`widget-card ${widget.w === 2 ? 'wide' : ''} ${widget.h === 2 ? 'tall' : ''}`}
      style={{
        left: widget.x ?? 16,
        top: widget.y ?? 16,
        width: 320,
        height: 300,
        zoom: Math.max(0.75, Math.min(1.75, (widget.width ?? 320) / 320)),
      }}
      onPointerDown={event => {
        if (event.target.closest('button, input, textarea, a, .widget-actions, .resize-hint')) return
        onMoveStart(event, widget.id)
      }}
    >
      <div className="widget-top">
        <div className="widget-type"><span>{widgetIcon(widget.type)}</span>{widgetLabel(widget.type)}</div>
        <div className="widget-actions">
          <button title="AI ile düzenle" onClick={() => onEdit(widget)} aria-label="Düzenle">✦</button>
          <button title="Kutuyu küçült" onClick={() => onShrink(widget.id)} aria-label="Kutuyu küçült">−</button>
          <button title="Kutuyu büyüt" onClick={() => onGrow(widget.id)} aria-label="Kutuyu büyüt">＋</button>
          <button title="Sil" onClick={() => onDelete(widget.id)} aria-label="Sil">×</button>
          <span className="drag-grip" title="Sürükleyerek taşı" onPointerDown={e => onMoveStart(e, widget.id)}>⠿</span>
        </div>
      </div>
      <h3 className="widget-title">{widget.title}</h3>

      {widget.type === 'note' && (
        <div className="note-widget">
          <textarea value={noteText} onChange={e => setNoteText(e.target.value)} onBlur={() => update({ content: noteText })} placeholder="Notunu buraya yaz..." />
          <span className="widget-footnote">Düzenlemek için yaz, kaydetmek için alana tıkla.</span>
        </div>
      )}

      {widget.type === 'todo' && (
        <div className="todo-widget">
          <div className="todo-list">
            {(widget.items || []).map((item, index) => (
              <label className={`todo-row ${item.done ? 'done' : ''}`} key={`${item.text}-${index}`}>
                <input type="checkbox" checked={item.done} onChange={() => update({ items: widget.items.map((x, i) => i === index ? { ...x, done: !x.done } : x) })} />
                <span>{item.text}</span>
                <button type="button" onClick={() => update({ items: widget.items.filter((_, i) => i !== index) })} aria-label="Görevi sil">×</button>
              </label>
            ))}
          </div>
          <form className="mini-add" onSubmit={addTodo}><input value={todoText} onChange={e => setTodoText(e.target.value)} placeholder="Yeni görev ekle..." /><button>＋</button></form>
          <div className="widget-footnote">{(widget.items || []).filter(x => x.done).length} / {(widget.items || []).length} tamamlandı</div>
        </div>
      )}

      {widget.type === 'countdown' && (
        <div className="countdown-widget">
          {remaining > 0 ? <><div className="count-number">{days}<small>gün</small></div><div className="count-sub">{hours} saat kaldı</div></> : <div className="count-sub">{'Zamanı geldi veya tarih geçti.'}</div>}
          {widget.progress !== undefined && <div className="progress-track"><span style={{ width: `${widget.progress}%` }} /></div>}
          <div className="widget-footnote">{widget.description} · {new Date(widget.target).toLocaleDateString('tr-TR')}</div>
        </div>
      )}

      {widget.type === 'link' && (
        <a className="link-widget" href={widget.url} target="_blank" rel="noreferrer">
          <span className="link-globe">↗</span><span><strong>{new URL(widget.url).hostname}</strong><small>{widget.description}</small></span><b>→</b>
        </a>
      )}

      {widget.type === 'clock' && <ClockWidget timezone={widget.timezone} />}

      {widget.type === 'progress' && (
        <div className="progress-widget">
          <div className="progress-value">{widget.value}<small>%</small></div>
          <div className="progress-track"><span style={{ width: `${widget.value}%` }} /></div>
          <input aria-label="İlerleme yüzdesi" type="range" min="0" max="100" value={widget.value} onChange={e => update({ value: Number(e.target.value) })} />
          <div className="widget-footnote">{widget.description}</div>
        </div>
      )}

      {widget.type === 'weather' && (
        <div className="weather-widget">
          <div className="weather-main"><span className="weather-symbol">{weatherEmoji(widget.weatherCode)}</span><strong>{Math.round(widget.temperature)}°</strong><small>C</small></div>
          <div className="weather-description">{widget.description}</div>
          <div className="weather-city">{widget.city}</div>
          <div className="weather-details"><span>Hissedilen <b>{Math.round(widget.feelsLike)}°</b></span><span>Nem <b>%{Math.round(widget.humidity)}</b></span><span>Rüzgâr <b>{Math.round(widget.windSpeed)} km/sa</b></span></div>
          <div className="widget-footnote">Open-Meteo · {widget.updatedAt ? new Date(widget.updatedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : 'Güncel veri'}</div>
        </div>
      )}

      {widget.type === 'budget' && (
        <div className="budget-widget">
          <div className="budget-numbers"><div><small>Harcanan</small><strong>{formatMoney(widget.spent, widget.currency)}</strong></div><div><small>Bütçe</small><strong>{formatMoney(widget.total, widget.currency)}</strong></div></div>
          <div className="progress-track"><span style={{ width: `${Math.min(100, widget.total ? widget.spent / widget.total * 100 : 0)}%` }} /></div>
          <form className="budget-add" onSubmit={addExpense}>
            <input value={entryLabel} onChange={e => setEntryLabel(e.target.value)} placeholder="Harcama adı" />
            <input value={entryAmount} onChange={e => setEntryAmount(e.target.value)} type="number" min="0" placeholder="₺" />
            <button aria-label="Harcama ekle">＋</button>
          </form>
          <div className="budget-entries">{(widget.entries || []).slice(-3).map((entry, i) => <div key={`${entry.label}-${i}`}><span>{entry.label}</span><b>{formatMoney(entry.amount, widget.currency)}</b></div>)}</div>
        </div>
      )}
      <div className="resize-hint" title="Boyutlandırmak için sürükle" onPointerDown={e => onResizeStart(e, widget.id)}>⤡</div>
    </article>
  )
}

function ClockWidget({ timezone }) {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <div className="clock-widget"><div>{new Intl.DateTimeFormat('tr-TR', { timeZone: timezone, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now)}</div><small>{new Intl.DateTimeFormat('tr-TR', { timeZone: timezone, dateStyle: 'full' }).format(now)}</small></div>
}

function widgetIcon(type) {
  return ({ note: '✎', todo: '☑', countdown: '◷', link: '↗', clock: '◴', progress: '◒', budget: '₺', weather: '☼' })[type] || '▦'
}

function widgetLabel(type) {
  return ({ note: 'NOT', todo: 'YAPILACAKLAR', countdown: 'GERİ SAYIM', link: 'BAĞLANTI', clock: 'SAAT', progress: 'İLERLEME', budget: 'BÜTÇE', weather: 'HAVA DURUMU' })[type] || type?.toUpperCase()
}

function PreviewModal({ preview, onSave, onReject }) {
  if (!preview) return null
  const w = preview.widget
  return (
    <div className="modal-backdrop">
      <div className="preview-modal">
        <div className="modal-kicker"><span>✦</span> AI ÖNİZLEME</div>
        <h2>İsteğine uygun bir kutu hazırladım.</h2>
        <p className="modal-description">Saklamadan önce önizleyebilirsin. Evet dersen kişisel tuvaline eklenecek.</p>
        <div className="preview-card">
          <div className="widget-type"><span>{widgetIcon(w.type)}</span>{widgetLabel(w.type)} · ÖNİZLEME</div>
          <h3>{w.title}</h3>
          {w.type === 'note' && <p>{w.content}</p>}
          {w.type === 'todo' && (w.items || []).map((x, i) => <div className="preview-line" key={i}>○ {typeof x === 'string' ? x : x.text}</div>)}
          {w.type === 'countdown' && <div className="preview-big">{new Date(w.target).toLocaleDateString('tr-TR')}</div>}
          {w.type === 'link' && <p>{w.url}</p>}
          {w.type === 'clock' && <p>{w.timezone}</p>}
          {w.type === 'progress' && <div className="preview-big">%{w.value}</div>}
          {w.type === 'budget' && <div className="preview-big">{formatMoney(w.total, w.currency)} bütçe</div>}
          {w.type === 'weather' && <><div className="preview-big">{weatherEmoji(w.weatherCode)} {Math.round(w.temperature)}°C</div><p>{w.city} · {w.description}</p><p>Hissedilen {Math.round(w.feelsLike)}° · Nem %{Math.round(w.humidity)} · Rüzgâr {Math.round(w.windSpeed)} km/sa</p></>}
        </div>
        <div className="approval-question">Saklayayım mı?</div>
        {preview.demoMode && <div className="demo-note">Demo modu: Sunucu AI bağlantısı kullanılamadı; bu öneri demo modunda oluşturuldu.</div>}
        <div className="modal-actions"><button className="secondary-button" onClick={onReject}>Hayır, vazgeç</button><button className="primary-button" onClick={onSave}>Evet, tuvalime ekle <span>→</span></button></div>
      </div>
    </div>
  )
}

function SettingsModal({ onClose }) {
  return (
    <div className="modal-backdrop">
      <div className="settings-modal">
        <button className="modal-close" onClick={onClose}>×</button>
        <div className="modal-kicker"><span>✦</span> AI SETTINGS</div>
        <h2>Gemini bağlantısı</h2>
        <p className="modal-description">MINDSPACE, Gemini bağlantısını güvenli sunucu üzerinden kullanır. Kullanıcıların kendi API anahtarlarını girmesi gerekmez.</p>
        <div className="settings-help">Sunucu yöneticisi Gemini API anahtarını Vercel ortam değişkeni olarak GEMINI_API_KEY adıyla eklemelidir. Anahtar tarayıcıya gönderilmez ve GitHub deposunda tutulmaz.</div>
        <a className="api-link" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">Google AI Studio ↗</a>
        <div className="modal-actions"><button className="primary-button" onClick={onClose}>Tamam</button></div>
      </div>
    </div>
  )
}

function AnswerModal({ answer, onClose }) {
  if (!answer) return null
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="answer-modal" role="dialog" aria-modal="true" aria-label="AI yanıtı" onClick={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Kapat">×</button>
        <div className="modal-kicker"><span>✦</span> AI YANITI</div>
        <div className="answer-content">{answer}</div>
        <div className="modal-actions"><button className="primary-button" onClick={onClose}>Tamam</button></div>
      </div>
    </div>
  )
}

function App() {
  const [username, setUsername] = useState(() => localStorage.getItem(SESSION_KEY) || '')
  const [widgets, setWidgets] = useState([])
  const [loadedUser, setLoadedUser] = useState('')
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [answerOpen, setAnswerOpen] = useState('')
  const canvasRef = useRef(null)
  const interactionRef = useRef(null)
  const [editTarget, setEditTarget] = useState(null)
  const [pendingWeather, setPendingWeather] = useState(false)

  const storageKey = username ? `${KEY_PREFIX}${encodeURIComponent(username.toLocaleLowerCase('tr-TR'))}` : ''
  useEffect(() => {
    if (!username) return
    const stored = readJSON(storageKey, [])
    setWidgets(Array.isArray(stored) ? stored : [])
    setLoadedUser(username)
  }, [username, storageKey])

  useEffect(() => {
    if (username && loadedUser === username) writeJSON(storageKey, widgets)
  }, [widgets, username, storageKey, loadedUser])

  useEffect(() => {
    function movePointer(event) {
      const active = interactionRef.current
      if (!active || !canvasRef.current) return
      const rect = canvasRef.current.getBoundingClientRect()
      const dx = event.clientX - active.startX
      const dy = event.clientY - active.startY
      if (active.mode === 'move') {
        const x = Math.max(0, Math.min(rect.width - 240, active.originX + dx))
        const y = Math.max(0, Math.min(rect.height - 120, active.originY + dy))
        setWidgets(current => current.map(item => item.id === active.id ? { ...item, x, y } : item))
      } else {
        const scale = Math.max(0.75, Math.min(1.75, (active.originWidth + dx) / 320))
        const width = Math.round(320 * scale)
        const height = Math.round(300 * scale)
        setWidgets(current => current.map(item => item.id === active.id ? { ...item, width, height } : item))
      }
    }
    function stopPointer() { interactionRef.current = null }
    window.addEventListener('pointermove', movePointer)
    window.addEventListener('pointerup', stopPointer)
    window.addEventListener('pointercancel', stopPointer)
    return () => {
      window.removeEventListener('pointermove', movePointer)
      window.removeEventListener('pointerup', stopPointer)
      window.removeEventListener('pointercancel', stopPointer)
    }
  }, [])

  function beginWidgetInteraction(event, id, mode) {
    event.preventDefault()
    event.stopPropagation()
    const item = widgets.find(widget => widget.id === id)
    if (!item) return
    interactionRef.current = {
      id, mode, startX: event.clientX, startY: event.clientY,
      originX: item.x ?? 16, originY: item.y ?? 16,
      originWidth: item.width ?? 320, originHeight: item.height ?? 300,
    }
  }

  const completedCount = useMemo(() => widgets.reduce((sum, w) => sum + (w.type === 'todo' ? (w.items || []).filter(x => x.done).length : 0), 0), [widgets])

  function login(name) {
    const users = readJSON(USERS_KEY, [])
    if (!users.some(x => x.toLowerCase() === name.toLowerCase())) writeJSON(USERS_KEY, [...users, name])
    localStorage.setItem(SESSION_KEY, name)
    setLoadedUser('')
    setUsername(name)
    setWidgets(readJSON(`${KEY_PREFIX}${encodeURIComponent(name.toLocaleLowerCase('tr-TR'))}`, []))
    setNotice('')
  }
  function logout() {
    localStorage.removeItem(SESSION_KEY)
    setUsername('')
    setLoadedUser('')
    setWidgets([])
    setPrompt('')
    setNotice('')
    setError('')
  }
  async function submitPrompt(event) {
    event?.preventDefault()
    if (!prompt.trim() || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      const requestText = prompt.trim()
      const weatherIntent = /(hava durumu|hava durum|şu an hava|şehrin havas|ısı kaç derece)/i.test(requestText)
      if (pendingWeather && requestText) {
        const weatherWidget = await fetchWeatherForCity(requestText)
        setPreview({ widget: weatherWidget, demoMode: false })
        setPendingWeather(false)
        setPrompt('')
        return
      }
      if (weatherIntent) {
        const cityMatch = requestText.match(/(?:hava durumu|hava durum|şu an hava|şehrin havas|ısı kaç derece)(?:\s+(?:için|nedir|nasıl|şuan))?\s+(.+)$/i)
        const leadingCityMatch = requestText.match(/^(.+?)\s+ hava durumu$/i) || requestText.match(/^(.+?) hava durumu$/i)
        const city = (cityMatch?.[1] || leadingCityMatch?.[1])?.trim()
        if (!city) {
          setPendingWeather(true)
          setNotice('Hangi şehrin hava durumunu görmek istiyorsun? Şehir adını yaz. Örnek: Antalya')
          setPrompt('')
          return
        }
        const weatherWidget = await fetchWeatherForCity(city)
        setPreview({ widget: weatherWidget, demoMode: false })
        setPrompt('')
        return
      }
      const countdownIntent = /(geri sayım|geri sayim|kaç gün|kac gun|ne kadar kaldı|ne kadar kaldi|geriye say)/i.test(requestText)
      if (countdownIntent) {
        const target = parseCountdownTarget(requestText)
        if (!target) {
          setNotice('Geri sayım için tarihi yaz. Örnek: 2027-01-15 tarihine geri sayım oluştur')
          setPrompt('')
          return
        }
        const countdownWidget = validateWidget({
          type: 'countdown',
          title: requestText.replace(/(?:için)?\s*(?:geri sayım|geri sayim)\s*(?:oluştur|ekle|yap)?/i, '').trim() || 'Önemli gün',
          target: target.toISOString(),
          description: 'Hedefe kalan süre',
          w: 1,
          h: 1,
        })
        setPreview({ widget: countdownWidget, demoMode: false })
        setPrompt('')
        return
      }
      const result = await understandIntent(requestText, widgets)
      if (result.action === 'answer') {
        setAnswerOpen(result.answer)
      } else if (result.action === 'create') {
        setPreview({ widget: result.widget, demoMode: Boolean(result.demoMode) })
      } else if (result.action === 'delete') {
        const target = widgets.find(w => w.id === result.id)
        if (!target) throw new Error('Silinecek kutuyu bulamadım. Kutu başlığını da yazabilirsin.')
        setWidgets(current => current.filter(w => w.id !== result.id))
        setNotice(`“${target.title}” kutusu silindi.`)
      } else if (result.action === 'update') {
        if (!widgets.some(w => w.id === result.id)) throw new Error('Düzenlenecek kutuyu bulamadım.')
        setWidgets(current => current.map(w => {
          if (w.id !== result.id) return w
          const validated = validateWidget({ ...w, ...result.changes })
          return { ...w, ...validated }
        }))
        setNotice('Kutu güncellendi.')
      } else if (result.action === 'resize') {
        if (!widgets.some(w => w.id === result.id)) throw new Error('Boyutlandırılacak kutuyu bulamadım.')
        setWidgets(current => current.map(w => w.id === result.id ? { ...w, w: result.w, h: result.h } : w))
        setNotice('Kutu boyutu güncellendi.')
      } else if (result.action === 'move') {
        const target = widgets.find(w => w.id === result.id)
        if (!target) throw new Error('Taşınacak kutuyu bulamadım.')
        setWidgets(current => {
          const rest = current.filter(w => w.id !== result.id)
          return result.position === 'start' ? [target, ...rest] : [...rest, target]
        })
        setNotice('Kutu yeni konumuna taşındı.')
      }
      setPrompt('')
    } catch (err) {
      setError(err.message || 'Bir hata oluştu. Lütfen tekrar dene.')
    } finally {
      setBusy(false)
    }
  }
  function savePreview() {
    if (!preview) return
    setWidgets(current => [...current, { ...newWidget(preview.widget), x: 16 + (current.length % 3) * 345, y: 16 + Math.floor(current.length / 3) * 325, width: 320, height: 300 }])
    setPreview(null)
    setNotice('Araç tuvaline eklendi ve otomatik kaydedildi.')
  }
  function rejectPreview() {
    setPreview(null)
    setNotice('Önizleme reddedildi. Tuvaline hiçbir şey eklenmedi.')
  }
  async function shareCanvas() {
    const shareData = {
      title: `${username} - MINDSPACE Tuvali`,
      text: `${widgets.length} widget içeren kişisel MINDSPACE tuvalim`,
      url: window.location.href,
    }
    try {
      if (navigator.share) {
        await navigator.share(shareData)
        setNotice('Tuval paylaşıldı.')
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href)
        setNotice('Tuval bağlantısı panoya kopyalandı.')
      } else {
        setNotice(`Bu tarayıcı paylaşımı desteklemiyor. Tuval bağlantısı: ${window.location.href}`)
      }
    } catch (error) {
      if (error.name !== 'AbortError') setError('Tuval paylaşılırken bir sorun oluştu.')
    }
  }
  function updateWidget(id, patch) {
    setWidgets(current => current.map(w => w.id === id ? { ...w, ...patch } : w))
  }
  function resizeWidget(id, amount) {
    setWidgets(current => current.map(widget => {
      if (widget.id !== id) return widget
      const nextWidth = Math.max(240, Math.min(520, (widget.width ?? 320) + amount))
      const scale = nextWidth / 320
      return {
        ...widget,
        width: nextWidth,
        height: Math.round(300 * scale),
      }
    }))
  }
  function startEdit(widget) {
    setEditTarget(widget)
    setPrompt(`"${widget.title}" kutusunu geliştir: `)
    document.querySelector('.prompt-input')?.focus()
  }
  if (!username) return <Login onLogin={login} />

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={e => e.preventDefault()}><span className="brand-mark">m</span><span className="brand-name">mindspace</span></a>
        <button className="create-button" onClick={() => { setPrompt(''); setNotice('Yeni bir fikir yazmaya hazırsın.'); document.querySelector('.prompt-input')?.focus() }}><span className="plus">＋</span><span>Yeni tuval</span></button>
        <div className="nav-group">
          <div className="nav-label">ÇALIŞMA ALANI</div>
          <div className="nav-item selected"><span className="nav-icon">▦</span> Tuvalim</div>
          <div className="nav-item"><span className="nav-icon">◷</span> {widgets.length} araç</div>
        </div>
        <div className="sidebar-tip"><span>✦</span><p>Bir fikrin mi var?<br /><b>Yaz, tuvaline dönüştürelim.</b></p></div>
        <div className="sidebar-footer">
          <div className="avatar">{username.slice(0, 1).toUpperCase()}</div>
          <div className="profile-copy"><strong>{username}</strong><span>Kişisel çalışma alanı</span></div>
          <button className="more-button" title="Oturumu kapat" onClick={logout}>↪</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="crumbs"><span>Çalışma Alanım</span><span className="slash">/</span><strong>Tuval</strong></div>
          <div className="topbar-actions">
            <span className="save-status"><i /> Otomatik kaydedildi</span>
            <button className="ask-button" onClick={() => document.querySelector('.prompt-input')?.focus()}>✦ <span>Soru Sor</span></button>
            <button className="settings-button" onClick={() => setSettingsOpen(true)}>⚙ <span>AI Ayarlar</span></button>
            <button className="share-button" onClick={shareCanvas}>Paylaş <span>↗</span></button>
          </div>
        </header>

        <div className="content">
          <section className="intro">
            <div className="eyebrow"><span className="eyebrow-star">✳</span> SENİN KİŞİSEL ALANIN</div>
            <h1>İhtiyaçlarına<br /><em>alan aç.</em></h1>
            <p>Fikirlerini, planlarını ve ihtiyaç duyduğun araçları tek bir alanda topla.<br className="desktop-break" /> Ne istediğini söyle, kendi tuvalini oluştur.</p>
          </section>

          <section className="composer-wrap top-composer">
            <form className="composer" onSubmit={submitPrompt}>
              <span className="composer-spark">✳</span>
              <input className="prompt-input" value={prompt} onChange={e => { setPrompt(e.target.value); setError('') }} placeholder={pendingWeather ? 'Şehir adını yaz... (Örn. Antalya)' : 'Ne oluşturmak veya değiştirmek istersin?'} aria-label="AI komut alanı" />
              <button type="button" className="voice-button" title="Sesli yazma" onClick={() => {
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
                if (!SpeechRecognition) return setError('Bu tarayıcı sesli yazmayı desteklemiyor.')
                const recognition = new SpeechRecognition()
                recognition.lang = 'tr-TR'; recognition.onresult = e => setPrompt(old => `${old} ${e.results[0][0].transcript}`.trim())
                recognition.onerror = () => setError('Ses algılanamadı. Tekrar deneyebilirsin.')
                recognition.start()
              }}>♩</button>
              <button type="submit" className="send-button" disabled={busy || !prompt.trim()}>{busy ? <span className="spinner" /> : '↑'}</button>
            </form>
            <div className="composer-hint"><span>✦</span> İstediğini AI asistanına sor, tuvaline araç eklesin.</div>
            {error && <div className="alert error-alert" role="alert">{error}</div>}
            {notice && <div className="alert notice-alert" role="status">{notice}</div>}
          </section>

          <section ref={canvasRef} className={`canvas ${widgets.length ? 'has-widgets' : ''}`} aria-label="Kişisel tuval">
            {widgets.length === 0 ? (
              <div className="empty-state">
                <div className="empty-symbol"><span>✳</span></div>
                <h2>Tuvalin seni bekliyor.</h2>
                <p>Henüz bir widget'ın yok. İlk fikrini aşağıya yaz.</p>
                <div className="empty-examples">
                  <button onClick={() => setPrompt('2027-01-15 tarihindeki sınavım için geri sayım oluştur')}>◷ Sınavıma geri sayım ekle</button>
                  <button onClick={() => setPrompt('Bugünkü yapılacaklarım için bir görev listesi oluştur')}>☑ Yapılacaklar listesi oluştur</button>
                  <button onClick={() => setPrompt('Hava durumu göster')}>☀ Hava durumu ekle</button>
                  <button onClick={() => setPrompt('Aylık harcamalarımı takip edeceğim bir bütçe kutusu oluştur')}>₺ Bütçe takipçisi oluştur</button>
                </div>
              </div>
            ) : (
              <div className="widget-grid">
                {widgets.map((widget, index) => <Widget key={widget.id} widget={{ ...widget, x: widget.x ?? 16 + (index % 3) * 345, y: widget.y ?? 16 + Math.floor(index / 3) * 325 }} onChange={updateWidget} onDelete={id => { setWidgets(current => current.filter(w => w.id !== id)); setNotice('Araç silindi.') }} onEdit={startEdit} onMoveStart={(e, id) => beginWidgetInteraction(e, id, 'move')} onResizeStart={(e, id) => beginWidgetInteraction(e, id, 'resize')} onShrink={id => resizeWidget(id, -40)} onGrow={id => resizeWidget(id, 40)} />)}
              </div>
            )}
            <div className="canvas-caption"><span>SENİN TUVALİN</span><span>{widgets.length} ARAÇ · {completedCount} GÖREV TAMAMLANDI</span></div>
          </section>

          <footer className="page-footer"><span>Zihnin çalışma biçimine göre tasarlandı.</span><span>MINDSPACE <b>·</b> KİŞİSEL AI TUVALİ</span></footer>
        </div>
      </main>

      <PreviewModal preview={preview} onSave={savePreview} onReject={rejectPreview} />
      <AnswerModal answer={answerOpen} onClose={() => setAnswerOpen('')} />
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  )
}

export default App
