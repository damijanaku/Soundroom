# Tehnični načrt: US-13 – Priljubljene skladbe in zgodovina poslušanja

## Cilj

Dodati trajne, zasebne priljubljene skladbe in zgodovino poslušanja v obstoječi React/FastAPI aplikaciji, pri čemer API preverja lastništvo na strežniku.

## Trenutno stanje

- `Track` že vsebuje naslov, izvajalca, trajanje in razpoložljivost.
- API za skladbe in sezname je zaščiten s sejo; osebni seznami preverjajo `owner_id`.
- Odjemalec ima skupen predvajalnik in pri poslušanju že zbira napredek za priporočila. Zgodovina rekomendacij je trenutno le v pomnilniku odjemalca in ni uporabniška, trajna zgodovina.
- Navigacija vsebuje strani knjižnice in seznamov, ne pa strani priljubljenih ali zgodovine.
- Spremembe podatkovnega modela zahtevajo migracijo Alembic. Mapa `backend/alembic/versions/` je po navodilih repozitorija zaščitena in se je brez izrecne potrditve ne sme spreminjati.

## Predlagani podatkovni model

1. Tabela `user_favorites`: `id` ali sestavljeni ključ, `user_id`, `track_id`, `created_at`; unikatna omejitev `(user_id, track_id)` in kaskadno brisanje ob odstranitvi uporabnika/skladbe. Priporočena je vezava na obstoječi `User` in `Track`.
2. Tabela `listening_history`: `id`, `user_id`, `track_id`, `played_at`; indeksi za `(user_id, played_at)` in tuje ključe. Vsak dosežen prag poslušanja ustvari svoj dogodek, tudi če gre za isto skladbo.
3. `played_at` se nastavi na strežniku v UTC. Uporabniški identifikator se vedno vzame iz seje, nikoli iz telesa zahtevka.

Imena in tipi stolpcev se uskladijo z dejanskimi konvencijami modelov in migracij pred implementacijo. Pregledati je treba ADR 0007 (avtorizacija na strežniku); nov ADR je potreben, če se med izvedbo sprejme nova pomembna arhitekturna odločitev.

## API

Dodati zaščitene poti, skladne z obstoječim REST slogom:

- `GET /api/favorites` – razpoložljive priljubljene skladbe prijavljenega uporabnika.
- `PUT /api/tracks/{track_id}/favorite` in `DELETE /api/tracks/{track_id}/favorite` – idempotentno vklopi oziroma izklopi oznako; pri spreminjanju zahtevkov zahtevaj CSRF.
- `GET /api/listening-history?page=1` – dogodki trenutnega uporabnika, najnovejši prvi, z največ 20 zapisi na stran.
- `POST /api/listening-history` – zabeleži dosežen prag poslušanja za skladbo. Zahtevek poda samo `track_id`; strežnik preveri, da je skladba veljavna in na voljo, nato ustvari časovni žig in pripis uporabniku iz seje.

Za zapis poslušanja preprečiti ponovljene dogodke ob React ponovnem izrisu, ponovnem pošiljanju ali ponovnem predvajanju istega trenutnega vira. Predlagani odjemalec pošlje dogodek enkrat, ko napredek prvič doseže 50 % trajanja; strežnik ne sprejema odjemalčevega časa ali uporabniškega ID-ja. Če so potrebni ponovni poskusi zaradi omrežja, naj zahtevek vsebuje idempotency ključ za posamezno predvajanje, ki ga strežnik uporabi za preprečitev dvojnega zapisa.

Vsi odzivi vključijo samo podatke za prikaz (naslov, izvajalec, album/čas po potrebi, razpoložljivost in ID skladbe). API ne sme razkriti tujih zapisov; manjkajoč oziroma tuj ID naj sledi obstoječemu vzorcu 404.

## Odjemalec

- Razširiti tip `Track`/odziv API-ja z `is_favorite` za stanje oznake v knjižnici in iskanju. Vrednost se izračuna glede na prijavljenega uporabnika; ni lastnost globalne skladbe.
- Dodati API funkcije in React Query poizvedbe/mutacije za priljubljene ter zgodovino. Po spremembi oznake posodobiti ali razveljaviti ustrezne cache vnose.
- Dodati kontrolnik »Priljubljena« v prikaze skladb in predvajalnik, pri čemer stanje prikazuje povratno informacijo o čakanju/napaki.
- Dodati zaščiteni strani `/favorites` in `/history`; priljubljene uporabijo obstoječi predvajalnik za predvajanje seznama, zgodovina pa prikaže datum/čas ter naslov in izvajalca z razvrstitvijo, ki jo vrne API.
- Dodati povezavi v namizno in mobilno navigacijo. Uporabiti obstoječe prazno stanje, odzivne sloge in dostopne oznake.
- Povezati zaznavo 50 % napredka v `player.tsx` z mutacijo zgodovine. Enkratnost dogodka sledi identifikatorju aktivnega predvajanja, ne zgolj ID-ju skladbe, da se ločeni poslušanji iste skladbe zabeležita ločeno.

## Varnost in robni primeri

- Vsaka pot zahteva veljavno sejo; mutacije zahtevajo CSRF.
- Lastništvo izhaja iz `ctx.user.id`; ne sprejemati `user_id` od odjemalca.
- Uporabnikova priljubljena oznaka ne spreminja globalnega zapisa skladbe.
- Seznam priljubljenih izloči skladbe, kjer je `is_available` neresničen. Zgodovina ostane ohranjena tudi, če je skladba pozneje odstranjena; odziv mora še vedno imeti dovolj shranjenih metapodatkov ali jasno določeno vedenje ob brisanju.
- Če se skladba izbriše, zgodovinski zapis naj ostane smiseln. Pred migracijo izbrati med `track_id` z `ON DELETE SET NULL` in posnetkom naslova/izvajalca v dogodku; priporočilo je `SET NULL` skupaj s posnetkom `track_title` in `artist_name`, da zgodovina ostane berljiva.
- Začasna napaka pri beleženju zgodovine ne sme ustaviti predvajanja. Odjemalec lahko neuspešen zapis omejeno ponovno poskusi z istim idempotency ključem.

## Preverjanje

- Backend testi: izolacija po uporabniku, zavrnitev brez seje/CSRF, idempotentno dodajanje in odstranjevanje priljubljenih, vrstni red/paginacija zgodovine, validacija skladbe in zapis strežniškega časa.
- Frontend testi: preklop oznake in cache osvežitev, predvajanje priljubljenih, prikaz zgodovine/praznega stanja ter en dogodek pri doseženem pragu in brez dogodka pri preskoku.
- Po izvedbi zagnati obvezna preverjanja iz `AGENTS.md` (lint in testi obeh delov); migracijo preveriti še na PostgreSQL, ker testi zaledja privzeto uporabljajo SQLite.

## Odprta izvedbena odvisnost

Za dokončanje funkcije je potrebna nova migracija v zaščiteni mapi `backend/alembic/versions/`. Pred ustvarjanjem te migracije je treba pridobiti izrecno potrditev uporabnika, kot zahtevajo navodila repozitorija. Ta načrt in razčlenitev nalog ne ustvarjata migracije.
