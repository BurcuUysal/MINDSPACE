# MINDSPACE — AI-native Personal Canvas

**Your needs. Your space. Powered by AI.**

MINDSPACE, kullanıcının doğal dilde anlattığı ihtiyacı önceden tanımlanmış güvenli widget bileşenlerine dönüştüren kişisel bir AI Canvas uygulamasıdır. Kullanıcı boş bir tuvalle başlar; widget önerisini önizler, kabul veya reddeder, ardından kutularını düzenler ve tuvalini kişiselleştirir.

## Proje Bağlantıları

- **GitHub:** https://github.com/BurcuUysal/MINDSPACE
- **Canlı Demo:** Deploy işlemi tamamlandıktan sonra eklenecek.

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

### Gereksinimler

- Node.js 20.19+ veya 22.12+
- npm
- Gemini API anahtarı (gerçek AI özellikleri için)

### 1. Projeyi bilgisayara indirin

GitHub deposunu klonlayın:

```bash
git clone https://github.com/BurcuUysal/MINDSPACE.git
```

Proje klasörüne girin:

```bash
cd MINDSPACE
```

### 2. Bağımlılıkları yükleyin

```bash
npm install
```

### 3. Ortam değişkenlerini oluşturun

Proje ana dizininde bulunan `.env.example` dosyasını kopyalayarak `.env` dosyası oluşturun:

```bash
cp .env.example .env
```

### 4. Gemini API anahtarını ekleyin

Google AI Studio üzerinden bir Gemini API anahtarı oluşturun:

https://aistudio.google.com/app/apikey

Proje ana dizinindeki `.env` dosyasını açın ve aşağıdaki satırı ekleyin:

```env
GEMINI_API_KEY=BURAYA_GEMINI_API_ANAHTARINIZI_YAZIN
```

`BURAYA_GEMINI_API_ANAHTARINIZI_YAZIN` bölümünü kendi API anahtarınızla değiştirin.

**Önemli:** `.env` dosyası gizli bilgiler içerdiğinden GitHub'a yüklenmemelidir. `.gitignore` dosyasında bu dosya zaten hariç tutulmuştur. `.env.example` ise değişken adını göstermek için depoda tutulur.

### 5. Uygulamayı çalıştırın

```bash
npm run dev
```

Komut çalıştığında backend ve Vite geliştirme sunucusu başlatılır. Terminalde gösterilen yerel adresi tarayıcınızda açın.

Örnek:

```text
http://localhost:5173/
```

## Güvenli Gemini Bağlantısı

Uygulama Gemini API anahtarını tarayıcıya göndermez. API istekleri sunucu tarafında işlenir.

- Yerel geliştirmede `server.js` kullanılır.
- Vercel dağıtımında `api/ai.js` sunucu tarafında çalışır.
- API anahtarı ortam değişkeni olarak tanımlanır.
- Kullanıcıların AI Settings alanına kendi API anahtarlarını girmesi gerekmez.

Tüm kullanıcıların AI istekleri proje sahibinin tanımladığı Gemini API kotasını kullanır. Ücretsiz kullanım kotası sınırsız değildir; kullanım sınırları ve servis erişimi Google tarafından belirlenir.

### Yerel kullanım

1. Google AI Studio üzerinden Gemini API anahtarı oluşturun.
2. Proje kökünde `.env` dosyasını oluşturun.
3. `GEMINI_API_KEY` değişkenine API anahtarınızı ekleyin.
4. `npm install` komutunu çalıştırın.
5. `npm run dev` komutuyla uygulamayı başlatın.

API anahtarı tanımlanmadığında uygulamanın sınırlı demo modu kullanılabilir.

### Vercel dağıtımı

1. GitHub deposunu Vercel'e import edin.
2. Framework Preset olarak Vite seçin.
3. Build Command alanına `npm run build` yazın.
4. Output Directory alanına `dist` yazın.
5. Vercel projesinde **Settings → Environment Variables** bölümünü açın.
6. `GEMINI_API_KEY` adında bir ortam değişkeni oluşturun.
7. Gemini API anahtarınızı değer olarak ekleyin.
8. Production ve gerekiyorsa Preview ortamlarını seçin.
9. Değişiklikleri kaydedip yeniden deploy edin.

Canlı uygulamayı kullanan kişilerin kendi API anahtarlarını oluşturmaları gerekmez. İstekler sunucuda tanımlı proje sahibinin API kotasını kullanır.

## Testler

Testleri çalıştırmak için:

```bash
npm test
```

Üretim derlemesini kontrol etmek için:

```bash
npm run build
```

Golden set dosyası `tests/golden.json` içinde 10 örnek niyet ve beklenen widget türlerini içerir.

`tests/schema.test.js` dosyası izin verilen widget türlerini, tarih/URL doğrulamasını ve bozuk JSON yönetimini test eder.

## Dağıtım

Proje Vercel'e GitHub deposu import edilerek dağıtılabilir.

- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

Uygulamanın gerçek AI özellikleriyle çalışması için `GEMINI_API_KEY` ortam değişkeninin Vercel sunucu ayarlarında tanımlanması gerekir.

Canlı yayın tamamlandıktan sonra oluşturulan URL, bu README dosyasındaki Canlı Demo alanına eklenmelidir.

## Kabul Kriterleri Kontrol Listesi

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

## Teslim Öncesi Tamamlanması Gerekenler

- [ ] Vercel'e deploy et ve canlı URL'yi README'ye ekle.
- [x] GitHub public repo URL'sini README'ye ekle.
- [ ] Boş canvas ve en az 4 widget içeren ekran görüntülerini `screenshots/` klasörüne ekle.
- [ ] 1–3 dakikalık YouTube demo videosu kaydet ve README'ye ekle.
- [ ] Gizli sekmede canlı URL ve video bağlantılarını kontrol et.
- [ ] Uygulamayı farklı kullanıcı adlarıyla test ederek canvas verilerinin ayrıldığını doğrula.
- [ ] FDE / AI Deployment Engineer başvurusunu tamamla ve başvuru kaydını al.

## Bilinen Sınırlar

- Kullanıcı adıyla yerel oturum, gerçek kimlik doğrulama servisi değildir; tarayıcı depolaması temizlenirse yerel veriler silinir. Ders kabul ölçütündeki yerel oturum seçeneği için hazırlanmıştır.
- localStorage verileri aynı tarayıcı/origin içindedir; cihazlar arasında senkronize olmaz.
- Tarayıcı kapalıyken API anahtarı veya widget verileri başka kullanıcıya aktarılmaz.
- Gerçek AI doğal dil kalitesi Gemini API anahtarı ve servis erişimine bağlıdır.
- Uygulama ilk açıldığında bilerek boş gelir; örnek widget'lar otomatik eklenmez.

## Geliştirici

**Burcu Uysal**

GitHub: https://github.com/BurcuUysal
