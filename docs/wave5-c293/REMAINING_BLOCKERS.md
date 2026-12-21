# Kalan engeller

Tarih: 21 Aralık 2026, Europe/Berlin

## Birleştirme engelleri

1. İnsan incelemesi #559–#562 için yok.
2. Bu PR tabanlarında GitHub CI çalışmadı.
3. Wave 5 düzeltmeleri push edilmedi. Uzak #561 hâlâ G09 bağımsız yükleme hatasını taşır.
4. #561, G08 sözleşmesi olmadan güvenli birleştirilemez.
5. Canlı doğrulama yok.
6. Satış ve stok satın alma kilitleri kapalı kalmalı.

## Güvenlik

- Yerel dry-run oturum üreticisi canlı kimlik değildir.
- Üretim API bağlama gözlenmedi.
- Uzak PR başları Wave 5 güvenlik düzeltmelerini içermez.

## Veri

- G03 yapılandırılmamış dry-run siparişleri bellek rezervasyonu kullanır; kalıcı değildir.
- Fixture dışı SKU katalog eşlemesi resmi ürün kaynağı olmadan tamamlanmaz.
- Eski kredi satırında hesap para birimi de yoksa uyumluluk varsayılanı `EUR` kalır.

## Uyum

- EE/RO/SK `LOCAL_SOURCE_CONFLICT` açık.
- KDV oranları doğrulanmadı.
- Yaptırım CLEAR değil.
- Gümrük doğrulanmadı.

## Dış sistemler

Kimlik, tedarikçi, pazaryeri, ödeme, kargo, resmi KDV/gümrük/yaptırım, canlı FX.

## Bu turda yapılmayanlar

Push yok. Merge yok. Yeni PR yok. Workflow değişikliği yok. Satış açılmadı.
