# G05 tedarikçi veri bütünlüğü

Tarih: 21 Aralık 2026, Europe/Berlin  
Kanonik depo: `lib/supplier-engine/unifiedStore.js`  
Sonuç: PASS, yerel izole SQLite  
Canlı tedarikçi: EXTERNAL ACCESS REQUIRED

## Tek kanonik depo

HTTP ve TypeScript yolları aynı izole SQLite dosyasını kullanır. Çakışan `BUZZARD_G05_STORE_PATH` ve `BUZZARD_G05_HTTP_STORE_PATH` hâlâ `G05_STORE_PATH_CONFLICT` üretir.

## Fixture dışı SKU

`resolveProductId` sırası:

1. Kayıttaki açık `productId` / `product_id`
2. Fixture haritası
3. Aksi halde çözülmemiş

Fixture dışı SKU için sahte katalog kimliği üretilmez. Açık kimlik varsa saklanır. Kimlik yoksa `product_id` boş kalır ve `compareOfferConsistency` bunu `PRODUCT_ID_UNRESOLVED` olarak raporlar. Fixture eşlemesi bozulmadı: `TSA-TIRE-225-45-17` hâlâ `reifen-pilot-sport`.

## Eski EUR kredi satırları

Eski `g05_http_credit_entries` tablosunda para birimi kolonu yoktu. Wave 5 migrasyonu:

1. Satırda para birimi varsa onu kullanır
2. Yoksa `g05_http_credit` veya `g05_credit_accounts` hesabındaki para birimini kullanır
3. Hiçbiri yoksa uyumluluk için `EUR` varsayar

Test: CHF hesap + eski kredi satırı → kanonik kayıt `CHF`. Eski tablo silinmedi.

## Yeniden çalıştırılan kilitler

- `G05_STORE_PATH_CONFLICT`: PASS
- XXE: PASS `XXE_BLOCKED`
- Stok satın alma: PASS `STOCK_BUY_BLOCKED`
- Eski feed migrasyonu, satır kaybı yok: PASS

## Kalan

Canlı tedarikçi kimlik bilgisi yok. Fixture dışı SKU'ların katalog eşlemesi resmi ürün kaynağı olmadan tamamlanmış sayılmaz.
