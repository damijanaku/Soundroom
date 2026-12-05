# Tehnični načrt: US-14 – Strani izvajalcev, albumov in filtri

## Cilj

Dodati brskanje po izvajalcih in albumih ter strežniško kombiniranje katalogskih filtrov v obstoječo React/TypeScript in FastAPI aplikacijo.

## Trenutno stanje

- `Artist` ima enolično normalizirano ime ter relacije do albumov in skladb.
- `Album` je povezan z izvajalcem ter hrani naslov, neobvezno leto izdaje in pot do naslovnice.
- `Track` je povezan z izvajalcem in ima neobvezno povezavo do albuma.
- `GET /api/tracks` trenutno podpira besedilno iskanje in paginacijo po 20 skladb na stran; rezultati morajo biti na voljo za predvajanje.
- Knjižnica že prikaže izvajalca in album kot besedilo, vendar ne ponuja strani izvajalca ali albuma.
- Podatkovni model trenutno nima oznak/zvrsti. Potrjeno je, da bodo oznake predstavljale ID3 `TCON` zvrsti, shranjene kot relacija skladbe–oznaka ob uvozu.
- Backend uporablja ORM modele in Alembic; migracije v `backend/alembic/versions/` so zaščitene po `AGENTS.md` in zahtevajo izrecno uporabniško potrditev.
- Pregledati je treba ADR 0007 za zaščito API-ja. Za obstoječe relacije izvajalec–album–skladba ni predvidena nova arhitekturna odločitev; morebitni nov model oznak je treba oceniti po potrditvi njihovega pomena.

## Predlagani API

API pogodba za implementacijo:

- `GET /api/artists/{artist_id}` – podrobnosti izvajalca in njegovi albumi; skladbe so paginirane ali dosegljive prek kataloškega filtra.
- `GET /api/albums/{album_id}` – podrobnosti albuma in skladbe albuma.
- Razširiti `GET /api/tracks` z neobveznimi filtri `artist_id`, `album_id`, `year` in `tag` (več vrednosti po dogovorjeni semantiki), ob ohranitvi `q` in `page`.
- Dodati zaščiten vir za izbire filtrov, na primer `GET /api/catalog/filters`, ki vrne samo vrednosti, prisotne v katalogu. Če oznake zahtevajo tabelo, vrne stabilne ID-je in prikazna imena oznak.

Pravila poizvedbe:

1. Filtri različnih vrst se združijo z AND.
2. Večvrednostni filter oznak se združi z AND.
3. Filter leta uporablja `Album.release_year`; skladbe brez znanega leta ne ustrezajo izbranemu letu.
4. Filtriranje, štetje zadetkov in paginacija se izvajajo v SQL na strežniku.
5. Vsak ID filtra se validira; neobstoječi ID ne sme povzročiti razkritja ali napake poizvedbe.
6. Podrobnost albuma/izvajalca uporablja povezane zapise in obstoječe vzorce za 404.

## Podatkovni model in migracije

- Za izvajalce, albume, leto in relacije skladb zadošča trenutni model.
- Dodati `Tag` tabelo z enoličnim `normalized_name` in many-to-many relacijo `Track`–`Tag`. Normalizacija prepreči podvojene oznake zaradi velikih črk ali diakritike, ob prikazu pa se ohrani čitljivo ime.
- MP3 parser prebere več vrednosti `TCON`; ob uvozu se oznake normalizirajo, ustvarijo po potrebi in povežejo s skladbo. Obstoječih datotek migracija ne pregleduje; njihove oznake se zapolnijo ob ponovnem uvozu ali prihodnjem dogovorjenem postopku.
- Dodati Alembic migracijo za `tags` in povezovalno tabelo `track_tags`, s tujimi ključi, unikatnimi omejitvami in indeksi. Uporabnik je izrecno odobril migracijo za to zgodbo.
- Preveriti vedenje pri brisanju izvajalca/albuma/oznake in ohraniti skladnost s trenutnimi tujimi ključi.

## Odjemalec

- Dodati zaščitene poti `/artists/:artistId` in `/albums/:albumId` v `App.tsx`.
- Izvajalca in album v vrsticah kataloga prikazati kot dostopni povezavi; gumbi za predvajanje in čakalno vrsto naj ostanejo ločeni od povezav.
- Dodati razrede odzivov za izvajalca, album, njihove skladbe in vrednosti filtrov.
- Filtre prikazati v katalogu; shraniti izbrane vrednosti v iskalne parametre URL-ja in jih vključiti v React Query `queryKey`.
- Ob spremembi filtra zahtevati novo stran rezultatov (stran 1); paginacija se ne sme izvajati samo nad že naloženimi rezultati.
- Dodati prazno stanje za nič zadetkov, stanje nalaganja in obravnavo napak/404.
- Ohraniti obstoječi predvajalnik in njegovo stanje pri navigaciji med katalogom, izvajalcem in albumom.

## Varnost in robni primeri

- Vsi novi API-ji zahtevajo prijavljeno sejo, skladno z obstoječim vzorcem `get_current_auth`.
- ID-je in filtre preverja strežnik; odjemalec ni varnostna meja.
- Prazne oziroma manjkajoče metapodatke (brez albuma ali leta) obravnavati brez lažnih vrednosti.
- Kombinacija izvajalca A in albuma izvajalca B ne sme vrniti skladb: presečni pogoji morajo veljati tudi, če so ID-ji posamezno veljavni.
- Prazna stran zaradi filtra ali strani zunaj obsega mora vrniti običajen prazen odziv, ne strežniške napake.
- Katalog filtrov upošteva samo razpoložljive skladbe; podrobnosti izvajalca in albuma prikažejo tudi nerazpoložljive, vendar brez možnosti predvajanja.

## Preverjanje

- Backend testi: prikaz strani izvajalca in albuma, tuji/manjkajoči ID-ji, filtriranje po vsakem polju, kombinacije filtrov, neujemajoči ID-ji izvajalec/album, paginacija po filtriranju in prazni zadetki.
- Testi oznak pokrijejo dodelitev iz `TCON`, filtriranje z AND, normalizacijo in migracijo, če okolje omogoča PostgreSQL.
- Frontend testi: navigacija s katalogskih vrstic, stran izvajalca/albuma, stanje filtrov v URL-ju, kombiniranje filtrov, prazen rezultat, napaka in predvajanje.
- Po spremembah zagnati `npm run lint`, `npm test`, `ruff check .` in `pytest` po `AGENTS.md`; ob spremembi gradnje tudi `npm run build`.

## Odvisnosti in omejitve

- Migracija je odobrena; pred uporabo novega API-ja je treba preveriti nadgradnjo baze. Lokalni Compose in produkcijski zagon lahko uporabljata različne ukaze za zagon.
