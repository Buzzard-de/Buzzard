# Libri inventory-feed format discrepancy

Research date: 3 December 2026 (Europe/Berlin). Official Libri pages only. No file was downloaded. The pending approval in `LIBRI_APPROVAL_DECISION.md` was not expanded and was not signed. The German draft was not sent.

## German page

Source: https://www.libri.de/de/fuer-den-handel/ecommerce/produktdaten-fuer-den-online-auftritt/

No publication date is printed on the page. The page image path contains `2021/12`. That is a picture path, not a stated page date.

Wording:

> Benötigen Sie von Libri nur eine Übersicht der lieferbaren Titel oder wünschen ein stündliches Update über den Libri-Bestand? Dafür bieten wir Ihnen die passende Lösung – den Libri Inventory Feed (IVF).
>
> Der IVF mit Ihren persönlichen Zugangsdaten ist als TXT-Datei erhältlich und wird via FTP-Server angesteuert. Er beinhaltet unsere aktuell geführten Bestandstitel mit Informationen zu EAN, Preis (Verkaufs- und Einkaufspreis), Bestand und Gewicht.

Format described: TXT.

Fields described: EAN, selling price, purchase price, stock, and weight.

Transport: FTP, with the retailer's own access data. Rhythm: hourly.

## English page

Source: https://www.libri.de/en/for-traders/ecommerce/product-data-for-ecommerce-erp/

No publication date is printed on the page.

Wording:

> Do you already use catalogue data and only require an overview of titles available from Libri or would you like an hourly update of Libri’s inventory? Here we can also provide you with a suitable solution: the Libri Inventory Feed (IVF).
>
> The IVF with your personal access data is available as a CSV file and can be accessed via FTP server. It includes our current stock titles as well as information on EAN, price, stock, weight and the currency units of the respective product group.

Format described: CSV.

Fields described: EAN, price, stock, weight, and the currency units of the product group.

Transport: FTP, with personal access data. Rhythm: hourly.

## Same feed or two feeds

Both pages use the name Libri Inventory Feed and the abbreviation IVF. Both say the file is hourly, uses personal access data, and is reached by FTP. Both list current stocked titles. The German page names two prices. The English page names one price and adds currency units. Neither page says that TXT and CSV are two files, and neither page says that one word is a translation of the other.

Whether the pages describe one feed or two feeds is unresolved.

## What this is not

The Libri.Support article on Libri.Pro stock counting describes a bookseller scanning their own shelves. That file is not the IVF.

The support article on ONIX 3.1 describes catalogue data. It is not the hourly inventory file. Its Excel guide was not downloaded.

## Approval

The existing request still asks for a synthetic hourly TXT sample or a column specification. This note does not add a CSV request, does not authorise a download, and does not change the decision status. The decision remains `PENDING HUMAN APPROVAL`.

## Batch 15 recheck

Both pages were fetched again on 3 December 2026 (Europe/Berlin). The German page still says the hourly Inventory Feed is a TXT file with EAN, selling price, purchase price, stock, and weight. The English page still says the same named feed is a CSV file with EAN, price, stock, weight, and currency units. Neither page is dated. The English page adds that individual IVFs can be requested. That sentence does not say TXT and CSV are one file, and it does not say they are two files.

A Libri.Support FAQ changed on 6 May 2025 lists IVF among the catalogue directories that stay on the old address, and lists Order and ASR among the directories that move. That separates the inventory directory from order and shipment directories. It does not name TXT or CSV.

Encoding, delimiter, decimal marks, weight units, VAT treatment of either price, and whether stock is a unit count or a class remain unpublished. The discrepancy stays unresolved. Approval stays `PENDING HUMAN APPROVAL`.
