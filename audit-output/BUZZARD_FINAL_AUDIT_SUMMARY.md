# Son sayım

13 Aralık 2026, Europe/Berlin. Yalnızca okuma. Commit, deploy ve yeniden adlandırma yok. 1.922 kararı duruyor: 1.833 arşiv, 62 birleştir, 17 entegre, 10 reddet. Hiçbiri uygulanmadı.

## Üç cevap

1. Gerçekten okunan dosya: **10.121**. Bunun 3.631'i mevcut HEAD, 6.490'ı bu dalda olmayan yoldur. Okunamayan: 0. İşlevi kanıtlanamayan ama okunan: 1.353.

2. 6.939 ayrı küme değildir. 449 unknown zaten 6.490'ın içindedir. O 6.490 yolun benzersiz programlama kodu: **1.087.916** satır. Test, HTML, CSS, SQL, JSON ve Markdown dahil değildir. Boş ve salt yorum satırları dahil değildir. Aynı blob bir kez sayıldı.

3. Mevcut HEAD ile bu 6.490 birleşince, ortak blob çıkarıldıktan sonra gerçek programlama kodu: **1.241.906** satır. Aynı kural. Ortak kısım 124 satırdır. 154.114 + 1.087.916 − 124 = 1.241.906.

## Tarihsel yöntem, ayrı

5 Aralık `e4b89029`: 2.927 dosya, 304.493 fiziksel satır. Bu turda aynı kural tuttu.

13 Aralık `682e3a5c`: 2.181 dosya, 207.881 fiziksel satır. Bu turda aynı kural tuttu. Blob başına bir kez: 196.271.

Bu tarihsel toplam test, HTML, CSS ve SQL içerir. 1.241.906 ile toplanmaz.

Aynı tarihsel uzantılar, HEAD ve 6.490 birlikte, blob başına bir kez: 1.400.813 fiziksel satır.

197.586 yöntem notunda yoktur. Eklenmedi.

## Kayıtlar

- `BUZZARD_6939_FILE_INVENTORY.csv`: 6.490 yol
- `BUZZARD_CURRENT_BRANCH_INVENTORY.csv`: 3.631 yol
- `BUZZARD_PROGRAMMING_CODE_COUNT.csv`: dosya bazında satır
- `BUZZARD_DUPLICATE_CONTENT_AUDIT.csv`: 417 aynı blob grubu
- `BUZZARD_UNREADABLE_AND_UNKNOWN_FILES.csv`: 1.353 işlevi belirsiz, 0 okunamayan
- `BUZZARD_FILE_NAMING_RECOMMENDATIONS.csv`: 9 paket girişi, yeni ad yok
- `BUZZARD_CODE_COUNT_COMPARISON.md`

Farklı blob olup boşluksuz tam metni aynı olan çift çıkmadı. Satır parçası klonu ayrıca taranmadı. Birebir aynı içerik, aynı blobdur.
