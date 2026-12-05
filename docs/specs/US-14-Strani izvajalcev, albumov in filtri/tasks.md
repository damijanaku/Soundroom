# Naloge: US-14 – Strani izvajalcev, albumov in filtri

Naloge sledijo odvisnostim; vrstni red znotraj posamezne skupine je priporočilo.

## 1. Specifikacija in podatkovni model

- [x] **T001 – Potrditi odprta produktna vprašanja.** Oznake so ID3 `TCON` zvrsti; več izbranih oznak se kombinira z AND; leto izhaja iz `Album.release_year`; nerazpoložljive skladbe so na podrobnostih vidne, a nepredvajljive.
- [x] **T002 – Uskladiti podatkovni model.** Uporabiti many-to-many model `Tag`–`Track`; oznake se preberejo ob uvozu MP3. Pregledati relacije in pravila ob brisanju.
- [x] **T003 – Odločiti o migraciji, če je potrebna.** Uporabnik je izrecno odobril novo migracijo v zaščiteni mapi `backend/alembic/versions/`.

## 2. Zaledni API

- [x] **T004 – Dodati odzive in poizvedbe za izvajalce ter albume.** Uporabiti obstoječe `Artist`, `Album` in `Track`; zagotoviti strani izvajalca in albuma ter pripadajoče skladbe.
- [x] **T005 – Dodati možnosti filtrov kataloga.** Vrnjene izbire naj izhajajo iz dejanskih kataloških vrednosti in upoštevajo potrjeno modeliranje oznak.
- [x] **T006 – Razširiti filtriranje skladb.** Dodati filtre za izvajalca, album, leto in oznake; združiti izbrane pogoje z AND, upoštevati `q`, štetje in paginacijo na strežniku.
- [x] **T007 – Dodati backend teste.** Pokriti zaščito seje, podrobnosti izvajalca/albuma, filtre posamično in v kombinacijah, nezdružljive filtre, prazne rezultate, paginacijo in 404.
- [x] **T008 – Dodati migracijo in teste oznak.** Preveriti omejitve, indekse, relacije ter nadgradnjo/downgrade migracije.

## 3. Odjemalec

- [x] **T009 – Razširiti tipe, API in poizvedovalni cache.** Dodati tipe izvajalca, albuma in možnosti filtrov; parametre vključiti v ključe poizvedb.
- [x] **T010 – Dodati strani izvajalca in albuma.** Dodati zaščitene poti, nalaganje podatkov, povezave iz kataloga, prazen rezultat in obravnavo 404.
- [x] **T011 – Dodati kombinirane filtre kataloga.** Filtre povezati z API-jem, prikazati aktivno stanje ter omogočiti odstranitev posameznega filtra in vseh filtrov.
- [x] **T012 – Ohraniti filtre v URL-ju.** Ob osvežitvi in navigaciji nazaj/naprej obnoviti izbrano stanje; ob spremembi filtra začeti paginacijo znova.
- [x] **T013 – Dodati frontend teste.** Preveriti povezave/strani izvajalcev in albumov, filtre ter njihovo kombiniranje, URL, prazno stanje in predvajanje.

## 4. Integracija in zaključek

- [x] **T014 – Preveriti celoten tok.** Od kataloga odpreti izvajalca in album, kombinirati filtre, osvežiti stran ter preveriti pravilne rezultate.
- [x] **T015 – Posodobiti navodila, če je odkrita vrzel.** `AGENTS.md` zdaj ločuje lokalno izvajanje migracij v Composeu od produkcijskega zagona na Renderju.
- [x] **T016 – Zagnati projektna preverjanja.** Frontend lint/testi/build in backend Ruff/pytest so uspešni; Alembic nadgradnja je preverjena kot offline PostgreSQL SQL.
