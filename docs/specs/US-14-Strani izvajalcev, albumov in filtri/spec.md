# Specifikacija: US-14 – Strani izvajalcev, albumov in filtri

## Povzetek

- **ID:** US-14
- **Funkcionalnost:** F9 – Strani izvajalcev in albumov ter napredni filtri
- **Vloga:** prijavljeni poslušalec (enako velja za urednika in skrbnika pri poslušalskih funkcijah)
- **Stanje:** potrjeno za implementacijo

Kot poslušalec želim brskati po katalogu prek strani izvajalcev in albumov ter filtrirati po letu in oznakah, da odkrijem glasbo tudi brez iskanja po imenu.

## Cilj in obseg

1. Poslušalec lahko iz kataloga odpre stran izvajalca in stran albuma.
2. Stran izvajalca prikaže izvajalca, njegove albume in njegove skladbe.
3. Stran albuma prikaže album in vse skladbe, ki mu pripadajo.
4. Katalog skladb je mogoče filtrirati po izvajalcu, albumu, letu in oznakah.
5. Več izbranih filtrov deluje skupaj: skladba mora ustrezati vsem izbranim filtrom.
6. Ob nič zadetkih se prikaže jasno prazno stanje z možnostjo odstranitve filtrov.

## Zahteve

1. Strani izvajalca in albuma sta dostopni prijavljenim uporabnikom in uporabljata stabilna ID-ja, ne le imen, ki niso nujno enolična.
2. Povezave do izvajalcev in albumov so na voljo iz kataloga skladb; povezava do albuma je prikazana, kadar je skladba povezana z albumom.
3. Rezultati filtrov so omejeni na trenutni katalog. Skladbe brez albuma ali leta nimajo izmišljenih vrednosti za ta metapodatka.
4. Izbrani filtri so vidni v uporabniškem vmesniku in jih je mogoče odstraniti posamezno ali vse hkrati.
5. Stanje filtrov naj bo predstavljeno v URL-ju, da ga je mogoče osvežiti, deliti ali obnoviti z navigacijo nazaj/naprej.
6. Če je v filtriranem katalogu uporabljeno tudi obstoječe besedilno iskanje, se iskalni izraz in vsi filtri uporabijo skupaj.
7. Strani izvajalca in albuma vključita vse povezane skladbe; nerazpoložljive skladbe so označene in jih ni mogoče predvajati. Katalog filtrov ponuja vrednosti, povezane z razpoložljivimi skladbami.

## Merila sprejemljivosti

1. Iz kataloga je mogoče odpreti stran izvajalca. Stran prikaže njegovo ime, povezane albume in skladbe izvajalca.
2. Iz povezave do albuma je mogoče odpreti stran albuma. Ta prikaže naslov albuma, izvajalca, leto izdaje, kadar je znano, in vse skladbe, povezane z albumom.
3. Katalog omogoča izbiro izvajalca, albuma, leta in oznak.
4. Če sta na primer izbrana izvajalec in leto, so prikazane samo skladbe tega izvajalca, katerih leto ustreza izbranemu letu. Enako pravilo preseka velja za vse kombinacije filtrov.
5. Posodobitev filtrov osveži rezultate; osvežitev strani ohrani filtre, zapisane v URL-ju.
6. Ko kombinacija filtrov nima zadetkov, uporabnik vidi prazno stanje in lahko filtre počisti.
7. ID neobstoječega izvajalca ali albuma vrne 404 po obstoječem vzorcu API-ja; stran uporabniku prikaže razumljivo stanje in ne razkrije interne napake.
8. Vsi katalogski API-ji so zaščiteni z veljavno sejo in ne razkrijejo podatkov zunaj obstoječega kataloga.

## Izven obsega

- Urejanje ali ustvarjanje izvajalcev in albumov v uporabniškem vmesniku.
- Urejanje in upravljanje taksonomije oznak, razen če se to izkaže za nujno za vnos podatkov.
- Zunanje iskanje ali pridobivanje metapodatkov izvajalcev, albumov ali oznak.
- Filtriranje zgodovine poslušanja ali priljubljenih.
- Večizvajalski oziroma kompilacijski albumi in napredne relacije med izvajalci.

## Potrjene odločitve

- »Oznake« so glasbene zvrsti iz ID3 `TCON`. Ob uvozu MP3 jih strežnik shrani kot normalizirane oznake, povezane s skladbo. Za skladbe brez `TCON` oznak ni. Ni uporabniškega vmesnika za ročno urejanje oznak.
- Če uporabnik izbere več oznak, skladba ustreza samo, če vsebuje vse izbrane oznake (AND).
- Filter leta uporablja `Album.release_year`; skladba brez povezanega albuma ali znanega leta ne ustreza izbranemu letu.
- Strani izvajalca in albuma prikažejo vse povezane skladbe; nerazpoložljive so vidne, a nepredvajljive.
- Katalog in njegove strani zahtevajo prijavo. Filtriranje se izvede na strežniku pred paginacijo, vrednosti filtrov izhajajo iz razpoložljivih skladb, ID-ji pa se preverjajo na strežniku.
