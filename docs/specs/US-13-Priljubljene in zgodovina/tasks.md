# Naloge: US-13 – Priljubljene skladbe in zgodovina poslušanja

Naloge sledijo odvisnostim; vrstni red znotraj posamezne skupine je priporočilo.

## 1. Podatki in zaledni API

- [ ] **T001 – Potrditi shemo in vedenje ob brisanju skladbe.** Uskladiti imena/tipov tabel, zgodovinski posnetek metapodatkov, nullable povezavo zgodovine na skladbo in pravila kaskad. Pregledati ADR 0007 ter po potrebi zapisati nov ADR.
- [ ] **T002 – Ustvariti migracijo baze.** Dodati tabele za uporabnikove priljubljene in dogodke poslušanja, enoličnost `(user_id, track_id)` za priljubljene, tuje ključe in indekse za poizvedbe. **Blokirano do izrecne potrditve uporabnika**, ker so migracije zaščitene po `AGENTS.md`.
- [ ] **T003 – Dodati modele in Pydantic sheme.** Dodati ORM modele/relacije ter odzive za priljubljene in zgodovino; čas dogodka naj bo strežniški UTC.
- [ ] **T004 – Implementirati API za priljubljene.** Dodati `GET /api/favorites`, `PUT /api/tracks/{track_id}/favorite` in `DELETE /api/tracks/{track_id}/favorite`; preverjati sejo, CSRF, razpoložljivost in lastništvo na strežniku.
- [ ] **T005 – Implementirati API zgodovine.** Dodati paginirani `GET /api/listening-history` in `POST /api/listening-history`; uporabnika/čas določiti na strežniku, shraniti naslov/izvajalca za zgodovinsko berljivost in podpreti idempotency ključ.
- [ ] **T006 – Vključiti stanje priljubljenosti v odziv skladbe.** Dodati `is_favorite` za trenutnega uporabnika v iskanje in podrobnosti brez spreminjanja globalnega modela skladbe.
- [ ] **T007 – Dodati teste za zaledje.** Preveriti seje/CSRF, izolacijo dveh uporabnikov, idempotentne mutacije, paginacijo in vrstni red, 404 za neveljavno skladbo ter obstanek zgodovine po odstranitvi skladbe.

## 2. Odjemalec

- [ ] **T008 – Dodati tipe ter API/React Query podporo.** Razširiti tipe, dodati zahteve in poizvedbe/mutacije za favorite in history ter pravilno posodobiti cache po preklopu oznake.
- [ ] **T009 – Dodati oznako priljubljene skladbe.** Prikazati dostopen preklop v pogledih, kjer so skladbe prikazane, vključno s predvajalnikom; ob napaki prikazati stanje brez lažnega uspeha.
- [ ] **T010 – Dodati stran priljubljenih.** Prikazati razpoložljive priljubljene skladbe, prazno stanje in možnost predvajanja posamezne skladbe ali seznama.
- [ ] **T011 – Dodati stran zgodovine.** Prikazati naslov, izvajalca in lokalno oblikovan čas poslušanja; prikazati ločene ponovitve in paginacijo.
- [ ] **T012 – Dodati navigacijo.** Dodati povezavi do `/favorites` in `/history` v namizni stranski meni in mobilni meni/tab navigacijo.
- [ ] **T013 – Zabeležiti poslušanje iz predvajalnika.** Ob prvem prehodu 50 % trajanja poslati en zahtevek za posamezno predvajanje. Ne beležiti preskoka pred pragom; pavza/nadaljevanje ne ustvarita drugega dogodka; neuspeh beleženja ne prekine predvajanja.
- [ ] **T014 – Dodati teste za odjemalca.** Preveriti preklop/prikaz priljubljenih, predvajanje seznama, prikaz prazne in polne zgodovine ter enkratnost beleženja pri pragu.

## 3. Integracija in zaključek

- [ ] **T015 – Preveriti celoten tok.** Po odobritvi migracije zagnati nadgradnjo baze in ročno preveriti prijavo z dvema računoma: uporabnikovi podatki so ločeni, predvajanje zabeleži dogodek, favorite ostanejo po ponovni prijavi.
- [ ] **T016 – Zagnati projektna preverjanja.** Zagnati `npm run lint`, `npm test`, `ruff check .` in `pytest` po navodilih `AGENTS.md`; zabeležiti morebitne okoljske omejitve.
