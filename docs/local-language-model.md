# Yerel dil modeli

Buzzard, Qwen2.5-1.5B-Instruct Q4_K_M ağırlığını Git dışında çalıştırır. Lisans Apache-2.0. Ücretli bir AI API’si gerekmez.

Kalıcı dosya:

`data/models/language/qwen2.5-1.5b-instruct-q4_k_m.gguf`

SHA-256:

`6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e`

Boyut: 1117320736 bayt.

Çalıştırıcı llama.cpp b12755, MIT. İkili dosya `tools/llama/llama-cli` altında kalır ve depoya girmez. GPU katmanı 0’dır.

Temiz kurulum, depo kökünden:

```bash
node -e "console.log(require('./server/lib/buzzardNative/thinking/localLanguageModel').installLocalLanguageModel())"
```

Kurulum, dosya yoksa veya SHA-256 tutmuyorsa ağırlığı yeniden indirir. Dosya doğruysa yeniden indirmez. Çalıştırıcı yoksa aynı fonksiyon llama.cpp arşivini indirir.

Runtime, `BUZZARD_GGUF_PATH` veya `data/models/language/` içindeki GGUF dosyasını kendisi arar. `BUZZARD_LLAMA_BIN` çalıştırıcı yolunu değiştirir.

1.5B model kısa talimatları bazen tutar. Aynı dizindeki Qwen2.5-3B-Instruct Q4_K_M dosyası varsa runtime onu seçer. Lisansı Apache-2.0, boyutu 2104932768 bayt, SHA-256 `626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d`. Doğrulama geçmeyen çıktı `LOCAL_MODEL` değildir.

Konuşma tanıma ve üretim de yereldir. Whisper small (`data/models/speech/ggml-small.bin`) ve Piper sesleri Git dışındadır. Çalıştırıcılar `tools/whisper` ve `tools/piper` altındadır. Ücretli bir ses servisi gerekmez.

Bu makinede 4 CPU, NVIDIA GPU yok, yaklaşık 16 GiB bellek ve takas alanı yok. 3B model bu sınırda çalıştığı için 7B indirilmedi. On iki konuşmacının profil dosyası ayrıdır. Türkçe ürün sesi yalnızca `tr_TR-antalia-medium.onnx`: CC-BY-4.0, kaynak `ozgurguler/piper-tr-antalia-medium`, veri `cloud0day3/antalia-voice-corpus`. Sentetik tek kadın konuşmacıdır; kurul üyesi değildir ve Sinan Bey kaydıyla eğitilmemiştir. Eski Piper ikilisi çok kodlu fonemde durur. Bu dosyayı yerel `piper-tts` 1.8.0 (GPL-3.0) okur. `tr_TR-dfki-medium` CC-BY-NC-SA-4.0 olduğu için ürün sesi değildir. Diğer dillerin kartında lisans yazmıyorsa alan `NOT_IN_MODEL_CARD` kalır. Sinan Bey’in `m4a` referansı senteze karışmaz. Türkçe toplantı cümlesi paylaşılan Antalia ürün sesiyle okunur. Bu ses hiçbir üyenin kişisel modeli değildir. Kişisel dosya `data/models/speech/members/<uye>.onnx` yolunda aranır; dosya yoksa kayıt `BLOCKED_ASSET` kalır. Canora elif ve emre Apache-2.0 tasarım sesleridir, katalogdadır ve bir üyeye atanmaz. Cem deposu kimlik ister, bu yüzden indirilmedi. dfki ticari kullanıma kapalıdır. Ağır yerel süreçler aynı anda bir kez çalışır. coturn yalnızca yerel TURN denemesidir. FreeSWITCH paketi bu ortamda yoktur; hazır profil çalışmıyor. Operatör hattı yoktur.

Pusat’ın doğrulaması test dosyasına özel değildir. `convene` mevcut orkestratörden geçer: konu sınıflanır, uzman motorları çalışır, cevap motor değeriyle karşılaştırılır, reddedilen metin toplantı kaydına yazılır ve yerine motor cümlesi konur. Kaynak yoksa cevap `UNVERIFIED` kalır.

Whisper transkripti sözlükle değiştirilmez. İsim ve terim ipucu yalnızca `--prompt` olarak verilir. Tanınmayan kelime sessizce düzeltilmez.

Yerel WebRTC oturumunda `dtls` yalnızca iki tarafın bağlantı durumu `connected` ise, `srtp` yalnızca çözülen paket aynı oturumdaki gönderilen baytlarla eşleşirse doğrudur. `secure` ikisi birden varsa açılır. Bu oturum `LOOPBACK`’tir. STUN adayı toplamak internet görüşmesi değildir. coturn kurulu değildir. Ücretli TURN zorunlu değildir. SIP laboratuvar çağrısında RTP vardır, SRTP yoktur, `secure` kapalıdır. Operatörden gelen veya giden arama yoktur. Kendi sunucuda değerlendirilen açık aday FreeSWITCH’tir; kurulu değildir.

27 Kasım 2026 devamı: coturn bu makinede kurulu ve yerel relay adayı alındı. Bu internet görüşmesi değildir. Düz SIP laboratuvarı RTP olarak durur. Ayrı bir laboratuvar çağrısı RFC 3711 AES-CM ve HMAC-SHA1-80 ile SRTP şifreler, doğru paketi çözer ve bozulmuş paketi reddeder. Anahtar laboratuvar vektörüdür. Sinyalleşme TLS değildir. Operatör hattı ve FreeSWITCH yoktur.

27 Kasım 2026 ikinci devam: düz SIP çağrısı ve SRTP laboratuvarı aynı kaldı. Ayrı bir yerel çağrı sinyali TLS üzerinden taşır. Sertifika geçici ve kendinden imzalıdır. Sertifikasız istemci reddedilir. Bu operatör hattı değildir ve medya SRTP sayılmaz.

27 Kasım 2026 üçüncü devam: düz SIP, SRTP ve TLS laboratuvarları aynı kaldı. Ayrı bir yerel REGISTER özet kimlik sorar. Doğru laboratuvar parolası kaydı açar. Yanlış parola, kullanılmış nonce ve sunucunun vermediği nonce reddedilir. Bu operatör hesabı değildir ve medya yoktur.

27 Kasım 2026 dördüncü devam: 17 üye tek `digital_body` katında oturur. Konuşma izni olanlar sırayla paylaşılan Antalia ürün sesiyle rapor okur. Kişisel ses dosyası yoktur. Dudak hareketi önizleme ağındadır ve konuşma bitince durur. Konuşmayan üye kıpırdamaz. Bir üyenin hatası toplantıyı düşürmez. Kullanıcı katılabilir ve tek üyeyle yerel görüşme açabilir. Bu fotogerçek dijital insan, karakter dosyası veya operatör hattı değildir.

27 Kasım 2026 beşinci devam: kullanıcının cümlesi mevcut Pusat `handleRequest` kaydından geçer. Cevabı yalnızca görevin gittiği üye okur. Konuşma izni yoksa yazılır, ses başarı sayılmaz. Sessiz dalga başarı sayılmaz. Özel görüşme toplantı tutanağına yazılmaz. Kayıt üretim veritabanına gitmez. Kişisel ses hâlâ yoktur.

27 Kasım 2026 altıncı devam: Antalia kısa komutları Whisper small ile doğru duyulmuyor. Aynı klipler medium-q5_0 ve large-v3-turbo-q5_0 ile de komut olmayı tutmuyor. Duyulan metin değiştirilmez. Belirteç olasılığı düşükse komut çalıştırılmaz ve tekrar istenir. Üye dosyası yoksa kayıt `BLOCKED_ASSET` kalır. Baş ve göz hareketi önizleme ağındadır.

27 Kasım 2026 yedinci devam: komut, duyulan metin aynı komutsa kabul edilir. Canora emre ile okunan katalog cümlelerinin bir kısmı Whisper small tarafından doğru yazıldı. Antalia kısa komutları doğru yazılmadı. Üye dosyası yalnızca doğrulamadan sonra ayrı bir köke yazılır. Yüklenen iskelet ve ağız morph'u fotogerçek insan sayılmaz.

29 Kasım 2026: yazılan "toplantıyı başlat" mevcut katı çalıştırır. "rapor sun" toplantı yoksa okunmaz. Toplantı varsa Pusat kayıt sayısını okur ve tutanağa yeni satır eklemez.

29 Kasım 2026 devam: Antalia kaydı kesilmiyor, 22050 Hz ve tek kanal. Whisper'ın yazdığı metin değiştirilmez. Komut, tüm cümle tek bir katalog cümlesine kesin oturursa kabul edilir. "güvenlik bu mu", "fakat kontrol", "gümmülük kontrol" ve "market aslar" kabul edilmez.

29 Kasım 2026 portre: Pusat’ın görseli sahibinin verdiği fotoğraftır. Dosya `public/council/pusat.png`, tam boy referans `public/council/pusat-reference.png`. Bu kayıt tek başına bir glTF iskeleti, taranmış beden veya fotogerçek dijital insan değildir. Kişisel ses dosyası yoktur.

29 Kasım 2026 tam avatar: aynı iki fotoğraf Pusat’ın ayakta duran gövdesidir. Ön yüz `pusat-reference.png` içindeki tam boydur ve `public/council/pusat-body.png` olarak durur. Profil ve sırt aynı sayfanın sağ kolonundandır. Başın önündeki plaka `pusat.png` portresidir. Bu kayıt fotoğraf referansıdır.

29 Kasım 2026 çalışma odası: Pusat’ın oda fotoğrafları `public/council/pusat-office/` altındadır. Görünüm sayfası ve komuta masası durağan referanstır.

29 Kasım 2026 stage 1: `scripts/build_pusat_stage1.py` dosyası `data/models/avatars/pusat.glb` derili insan iskeletini üretir. 42 eklem, ayrı baş, boyun, gövde, kol, el, parmak, bacak ve göz ağları vardır. Ağız, gülümseme, kırpma, kaş, huni ve viseme morph’ları köşe deltası taşır. Klipler idle, breathe, head_turn, blink, look, gesture, fingers, expression, talk, walk ve sit gerçekten oynar. Yüz dokusu portre fotoğrafının önden izdüşümüdür. Boy ölçeği fotoğrafta yoktur ve varsayılmıştır. Burun köprüsü, kulak içi, diş ve cepteki parmaklar çözülmez. `public/council/pusat-office/room.glb` masa, sandalye, kanepe, kitaplık, duvar, cam ve toplantı masasını ayrı nesne olarak tutar. Kamera turu, masaya yürüyüş ve oturma klipleri vardır. Tavan tesisatı, raf arkaları ve ölçü çizimi fotoğraflarda yoktur. Bu bir tarama değildir ve fotogerçek dijital insan değildir. Diğer üyelerin karakter dosyası yoktur. Kişisel ses bu aşamada yoktur. Aynı gün WebGL kontrolü: Three.js modeli ön, yan, arka, yüz ve tam boy olarak çizdi. Bel boşluğu kapatıldı, yüz dokusu portreye oturtuldu, gözler öne alındı, oda kamerası içeri alındı, sandalye oturulur bir oturak oldu. Ön kol dönüşü üst kola sızmadı. Renderlar `docs/pusat-stage1-renders/` altındadır. Aynı gün son kalite geçişi: portre ve yan fotoğrafa göre yumuşak burun, çene, göz çukuru ve kulak kabartması eklendi; yüz dokusu hâlâ önden izdüşümdür. Ayak tabanı ayakta ve yürüme sonunda zemine iner, oturuşta kalça sandalyededir. 42 eklem ve 11 klip durur. Fotogrametri veya 3D tarama yapılmadı.

29 Kasım 2026 hareket: `live` klibi ayakta duran fotoğrafı oynatır. Göğüs nefes alır, omurga hafif sallanır, baş öne ve yana döner, iki göz kırpılır. Göz yerleri ayakta duran kareden ölçüldü: görüntüde sol iris yaklaşık (200, 88), sağ iris yaklaşık (256, 86). Kapak aşağı ve öne kayar. Konuşma sayfası `/public/pusat/live.html` ve `/public/pusat/talk.html` bu döngüyü çizer. Konuşurken ağız, Antalia sesinin genliğine açılır. Tam dönüş ve uzun adım düz fotoğrafı gerer; yan profil ölçülmedi. Üretimde bu sayfalar 404 döner. `photoreal`, `scannedBody` ve `digitalHuman` kapalıdır.

29 Kasım 2026 ağız: kapalı dudak çizgisi 85 piksel. Üç yeni karede diş ve aradaki koyu boşluk görünüyor: `public/council/pusat-teeth-smile.jpg`, `pusat-teeth-open.jpg`, `pusat-teeth-grass.jpg`. Mine rengi gülümseyen karenin orta kesicilerinden alındı. Üstte sekiz diş var; orta kesiciler yanlardakinden uzun. Altta altı diş, biraz daha sarı. Ağız boşluğu o karedeki koyu aralıktan alındı. Dil hâlâ net görünmüyor. Kapalı duruşta dudak dişi örter. `mouthSmile` üst sırayı açar, `jawOpen` konuşma açıklığını açar. Taç yüzeyleri taranmış değildir. `photoreal`, `scannedBody` ve `digitalHuman` kapalıdır.

29 Kasım 2026 oranlı figür: sahnede görünen beden ayakta duran fotoğrafın kendisidir. Bahçe ve zemin kesilmiştir. Yüz bir küreye gerilmez; fotoğraftaki piksel yerinde durur. Boy ölçeği hâlâ varsaymadır. Yan ve arka fotoğraf figürün çevresine sarılmaz. Dönünce ölçülmüş bir profil değil, kenar görünür. Kapsül iskelet dosyada durur ve sahnede çizilmez. Fotoğraf aynı iskelete bağlıdır; idle, nefes, baş çevirme, yürüme ve oturma klibi fotoğrafı oynatır. Büyük bükülme düz fotoğrafı gerer. `photoreal`, `scannedBody` ve `digitalHuman` kapalıdır. Konuşan ses Antalia'dır.

29 Kasım 2026 stage 2: `server/lib/voice/personalVoice.js` Antalia ile kişisel ses arasında seçim yapar. Varsayılan ve tek aktif sağlayıcı Antalia'dır. Kişisel Piper modeli yoktur, ACTIVE değildir ve referans dosyası senteze karışmaz. Referans `assets/voice-reference/pusat-suleyman-reference.m4a` yolundadır ve public git geçmişine girmez. Model yoksa konuşma Antalia'ya döner. Ücretli bir ses servisi açılmadı.

29 Kasım 2026 stage 3: yerel bas-konuş ekranı `/public/pusat/talk.html` ve `POST /api/pusat/talk`. Mikrofon kaydı Whisper'a gider, duyulan metin `handleRequest` ile Pusat'a gider, cevap Antalia ile okunur. Üretimde sayfa ve uç 404 döner. Kişisel ses modeli yoktur. Ücretli bir servis açılmadı.

29 Kasım 2026 kısa komut: kısa Antalia klipleri için yerel tanıma Zipformer transducer'dır. Model `oayk/zipformer-asr-turkish-v1` offline int8, Apache-2.0, Git dışındadır: `data/models/speech/stt-tr-zipformer/`. Çözücü `modified_beam_search` ve katalog hotword puanı 1.5 kullanır. Ham metin değiştirilmez. Kulak, her katalog cümlesinin gürültü ölçeği 0 ve 0.2 olan iki Antalia örneğine bakar. Genel kabul uzaklığı 0.11, fark 0.04'tür. `gümrük kontrol` en yakın etiketse ve fark en az 0.04 ise uzaklık 0.17'ye kadar kabul edilir. Bunun dışındaki okuma reddedilir; ölçülen bir okuma uzaklık 0.172 ve fark 0.012 ile reddedildi. "merhaba nasılsın", "bugün hava çok güzel", "iyi günler" ve "teşekkür ederim" komut olmaz. Metin ve kulak farklı komut söylerse komut çalışmaz. Ücretli bir servis çağrılmaz.

Avatar önizlemesi ses genliğine bağlı authored mesh’tir ve gerçek karakter değildir. Üye `.gltf` veya `.glb` dosyası `data/models/avatars/` altında yoksa durum `BLOCKED_ASSET`. Yüklenen dosya da fotogerçekçi yüz veya taranmış beden sayılmaz. İnternet WebRTC görüşmesi iki ayrı uç gerektirir. coturn paketi kurulu değilse durum `BLOCKED_EXTERNAL` kalır. SIP laboratuvarı operatör hattı değildir.
