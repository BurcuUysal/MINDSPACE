# MINDSPACE — AI-native Personal Canvas

**Your needs. Your space. Powered by AI.**

MINDSPACE, kullanıcının doğal dilde anlattığı ihtiyacı önceden tanımlanmış güvenli widget bileşenlerine dönüştüren kişisel bir AI Canvas uygulamasıdır. Kullanıcı boş bir tuvalle başlar; widget önerisini önizler, kabul veya reddeder, ardından kutularını düzenler ve tuvalini kişiselleştirir.

## Özellikler

- Kullanıcı adıyla yerel oturum; her kullanıcı için ayrı canvas kaydı.
- İlk girişte boş canvas.
- Gemini 3.5 Flash Lite ile genel amaçlı sohbet ve doğal dil → JSON widget/işlem tanımı; API anahtarı güvenli sunucu tarafında tutulur.
- API anahtarı yokken temel akışları denemek için sınırlı demo modu.
- Önizleme ve “Saklayayım mı?” onayı; reddedilen kutu kaydedilmez.
- Note, todo, countdown, link, clock, progress ve budget widget bileşenleri.
- Widget taşıma (sürükle-bırak), sıralama ve CSS yeniden boyutlandırma.
- Widget içeriğini doğrudan düzenleme; AI komutuyla güncelleme, silme, taşıma ve boyutlandırma.
- localStorage ile kullanıcı bazlı kalıcılık.
- Hata, zaman aşımı ve bozuk JSON yanıtı yönetimi.
- İsteğe bağlı sesli giriş (tarayıcı Web Speech API desteği varsa).

## Teknolojiler

- React 19
- Vite
- JavaScript (ES modules)
- CSS Grid / native drag and drop
- Gemini API (`gemini-3.5-flash-lite`)
- localStorage
- Node.js built-in test runner

## Mimari

```text
Natural language prompt
        |
        v
AI intent resolver (Gemini API / limited demo fallback)
        |
        v
JSON parser + widget schema validation
        |
        v
Allowed operation: create / update / delete / move / resize
        |
        +--> Preview and user approval (create)
        |
        v
Prebuilt React widget components
        |
        v
User-specific localStorage canvas
```

LLM'den HTML veya JavaScript alınmaz ve çalıştırılmaz. Model yalnızca izin verilen widget türleri ve işlemleri içeren JSON üretir. Uygulama bu çıktıyı doğrular ve kendi React bileşenleriyle çizer.

## Kurulum

Node.js 20.19+ veya 22.12+ önerilir.

```bash
npm install
# .env dosyasına GEMINI_API_KEY=... ekle
npm run dev
```

Vite'ın terminalde verdiği yerel adresi aç.

## Güvenli Gemini bağlantısı

Uygulama Gemini API anahtarını tarayıcıya göndermez. Yerel geliştirmede `server.js`, dağıtımda `api/ai.js` sunucu tarafında çalışır.

### Yerel kullanım

1. Google AI Studio üzerinden bir Gemini API anahtarı oluştur.
2. Proje kökünde `.env` dosyası oluştur ve şu satırı ekle: `GEMINI_API_KEY=BURAYA_API_ANAHTARI`.
3. `npm install` ve `npm run dev` komutlarını çalıştır.
4. Kullanıcılar AI Settings alanına anahtar girmeden asistanı kullanabilir.

`.env` dosyası `.gitignore` içindedir; GitHub'a yükleme.

### Vercel dağıtımı

Vercel projesinde Settings → Environment Variables bölümüne `GEMINI_API_KEY` adında gizli değişken ekle. Değeri Gemini anahtarın olsun. Production/Preview ortamlarını seçip kaydet ve yeniden deploy et. Kullanıcıların kendi API anahtarlarına ihtiyacı yoktur. Tüm kullanıcıların istekleri proje sahibinin Gemini kotasını kullanır; ücretsiz kota sınırsız değildir.

## Testler

```bash
npm test
npm run build
```

Golden set dosyası `tests/golden.json` içinde 10 örnek niyet ve beklenen widget türlerini içerir. `tests/schema.test.js` izin verilen widget türlerini, tarih/URL doğrulamasını ve bozuk JSON yönetimini test eder.

## Dağıtım

Vercel'e GitHub deposunu import ederek deploy edebilirsin. Framework preset Vite olarak algılanır; build komutu `npm run build`, output directory `dist` olur. Uygulama statik ön yüz olarak dağıtılır. Gerçek AI için proje yöneticisi `GEMINI_API_KEY` ortam değişkenini sunucuda tanımlamalıdır; kullanıcıların API anahtarı girmesi gerekmez.

## Kabul kriterleri kontrol listesi

| Kriter | Uygulama |
|---|---|
| Z1 Login | Kullanıcı adıyla yerel oturum; kullanıcı bazlı canvas anahtarı |
| Z2 Boş canvas | Yeni kullanıcıda widget dizisi boş |
| Z3 Niyetten kutu | Gemini JSON intent resolver + demo fallback |
| Z4 Onay | Önizleme; Evet kaydeder, Hayır atar |
| Z5 Pin/taşı/boyutlandır | Tuvalde saklama, sürükle-bırak sıralama, resize |
| Z6 Düzenle/sil | Widget içi düzenleme ve AI update/delete |
| Z7 Kalıcılık | localStorage; yenileme ve tekrar girişte yükleme |
| Z8 Canlı yayın | Vercel için hazır yapılandırma; deploy sonrası URL eklenmeli |
| Z9 Hata yönetimi | Timeout, HTTP, JSON ve schema doğrulama hataları |

## Teslim öncesi tamamlanması gerekenler

- [ ] Vercel'e deploy et ve canlı URL'yi README'ye ekle.
- [ ] GitHub public repo URL'sini README'ye ekle.
- [ ] Boş canvas ve en az 4 widget içeren ekran görüntülerini `screenshots/` klasörüne ekle.
- [ ] 1–3 dakikalık YouTube demo videosu kaydet ve README'ye ekle.
- [ ] Gizli sekmede canlı URL ve video bağlantılarını kontrol et.
- [ ] Uygulamayı farklı kullanıcı adlarıyla test ederek canvas verilerinin ayrıldığını doğrula.

## Bilinen sınırlar

- Kullanıcı adıyla yerel oturum, gerçek kimlik doğrulama servisi değildir; tarayıcı depolaması temizlenirse yerel veriler silinir. Ders kabul ölçütündeki yerel oturum seçeneği için hazırlanmıştır.
- localStorage verileri aynı tarayıcı/origin içindedir; cihazlar arasında senkronize olmaz.
- Tarayıcı kapalıyken API anahtarı veya widget verileri başka kullanıcıya aktarılmaz.
- Gerçek AI doğal dil kalitesi Gemini API anahtarı ve servis erişimine bağlıdır.
- Uygulama ilk açıldığında bilerek boş gelir; örnek widget'lar otomatik eklenmez.
