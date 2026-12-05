# Specifikacija: US-13 – Priljubljene skladbe in zgodovina poslušanja

## Povzetek

- **ID:** US-13
- **Funkcionalnost:** F8 – Priljubljene skladbe in zgodovina poslušanja
- **Vloga:** prijavljeni poslušalec (enako velja za urednika in skrbnika, kadar uporabljata poslušalske funkcije)
- **Stanje:** pripravljeno za tehnični načrt

Kot poslušalec želim označiti priljubljene skladbe in pregledati zgodovino svojega poslušanja, da hitro najdem glasbo, ki mi je všeč.

## Zahteve

1. Prijavljeni uporabnik lahko priljubljeno oznako za posamezno skladbo vklopi ali izklopi. Oznaka se ohrani po osvežitvi strani in ponovni prijavi.
2. Uporabnik lahko odpre svoj seznam priljubljenih skladb in predvaja posamezno skladbo ali seznam od izbrane skladbe naprej.
3. Uporabnik lahko pregleda zgodovino poslušanja. Zapis vsebuje skladbo, naslov, izvajalca in čas poslušanja.
4. Zgodovina vsebuje ločen zapis za vsako poslušano predvajanje iste skladbe; ponovljena poslušanja se ne združujejo.
5. Priljubljene oznake in zgodovina so vezane na uporabniški račun. Uporabnik lahko bere ali spreminja samo svoje podatke.
6. Dostop do API-ja brez veljavne seje je zavrnjen. Strežnik preveri uporabnika pri vsaki zahtevi; varnost ni odvisna od skrivanja strani ali gumbov v odjemalcu.
7. Seznam priljubljenih in zgodovina prikazujeta samo skladbe, ki so še na voljo za predvajanje. Zgodovinski zapis se ohrani tudi, če skladba kasneje ni več na voljo; tak zapis prikaže metapodatke in ne omogoča predvajanja.

## Merila sprejemljivosti

1. Na mestu, kjer je skladba predstavljena, prijavljeni uporabnik vidi preklopno oznako »Priljubljena«. Vklop in izklop se shranita; ob napaki se uporabniku prikaže neuspeh in vmesnik ne kaže napačnega shranjenega stanja.
2. Uporabnik odpre svoj seznam »Priljubljene«, vidi vse trenutno razpoložljive označene skladbe in jih lahko predvaja posamično ali kot zaporedje.
3. Ko uporabnik skladbo posluša najmanj polovico njenega trajanja, se v njegovo zgodovino zapiše en dogodek. Pavza ali nadaljevanje istega predvajanja ne ustvari dodatnega dogodka; preskok pred polovico ga ne zabeleži. Ta meja ustreza obstoječemu pravilu za upoštevanje poslušanih skladb pri priporočilih.
4. Zgodovina prikaže naslov, izvajalca in čas vsakega dogodka, najprej najnovejše. Več poslušanj iste skladbe je prikazanih kot ločeni dogodki.
5. Poslušalec A prek API-ja ne more prebrati, dodati ali odstraniti priljubljene oznake niti zgodovine poslušalca B, tudi če pozna identifikatorje. Neprijavljene zahteve so zavrnjene.
6. Zapis zgodovine nastane na strežniku na podlagi identitete seje in veljavne skladbe; odjemalec ne more zapisati dogodka za drugega uporabnika ali poljubnega časa.
7. Prazna seznama prikažeta jasno prazno stanje; prazna zgodovina ali seznam priljubljenih ni napaka.

## Izven obsega

- Brisanje posameznih ali vseh zapisov zgodovine.
- Izvoz, iskanje ali filtri zgodovine.
- Skupni ali javni seznam priljubljenih.
- Sinhronizacija priljubljenih ali zgodovine z zunanjimi storitvami.

## Predpostavke

- »Poslušana skladba« pomeni predvajanje, ki doseže najmanj 50 % trajanja. To loči dejansko poslušanje od hitrih preskokov in sledi pragu, ki ga predvajalnik že uporablja za priporočila.
- Čas poslušanja je strežniški čas dogodka v UTC; odjemalec ga prikaže v lokalnem časovnem pasu.
- Seznam priljubljenih je brez podvojenih skladb; vsaka skladba ima največ eno priljubljeno oznako na uporabnika.
