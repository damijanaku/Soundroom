# Preizkus skilla post-merge-compliance na PR #14

- **PR:** #14 – `mcp server for app` (združen v `main`: 2026-12-09)
- **Skill:** `.opencode/skills/post-merge-compliance/SKILL.md`
- **Pregledani dokumenti:** `docs/05-uporabniske-zgodbe.md`, `docs/02-funkcionalnosti-in-obseg.md`, `docs/04-arhitektura-in-tehnoloski-sklad.md`, `docs/03-podatkovni-model.md`, `docs/adr/*.md`, `AGENTS.md`

## Povzetek

PR #14 doda lokalni MCP strežnik v `mcp-server/`, ga vpiše v `opencode.json` kot strežnik `soundroom` ter doda teste in README. Uporaba obstoječe prijave in seje ter ločenega računa poslušalca je skladna z ADR 0007 in matriko vlog v `docs/02`. Druge spremembe ne posegajo v uporabniško vedenje, obseg funkcionalnosti, podatkovni model ali varnostno mejo aplikacije.

## Ugotovitve

1. **Mesto:** `opencode.json:5-13` (vpičan lokalni MCP strežnik `soundroom`), `mcp-server/src/server.ts:34`, dokumentacija samo v `mcp-server/README.md`; obstoječi opis arhitekture pa je `docs/04-arhitektura-in-tehnoloski-sklad.md:72-83`.
   **Zahteva/ADR:** `docs/04-arhitektura-in-tehnoloski-sklad.md`, razdelek „Razvojni agent in MCP strežnik“ (vrstice 72–83) opisuje le oddaljeni GitHub MCP strežnik; `AGENTS.md:75-77` zahteva, da se pomembna nova arhitekturna odločitev zapiše kot nov ADR.
   **Predlagani popravek:** v `docs/04` dodati opis lokalnega MCP strežnika `soundroom` (zagon, okoljske spremenljivke `SOUNDROOM_API_URL`, `SOUNDROOM_AGENT_EMAIL`, `SOUNDROOM_AGENT_PASSWORD`, namenski račun poslušalca, obseg orodij in avtentikacija prek `POST /api/auth/login`) ter po `docs/adr/adr-template.md` dodati nov ADR, npr. `docs/adr/0012-lokalni-mcp-streznik.md`.

**Ni mogoče presoditi:** ni bilo postavk, ki jih zaradi manjkajoče ali nejasne dokumentacije ne bi bilo mogoče presoditi.

## Opomba glede issueja

Iskanje odprtih issuejev ni našlo dvojnika (odprti #22–#25 se nanašajo na odpovedi agentic workflowa). Issue ni bil ustvarjen; predlagani naslov bi bil `Post-merge compliance: PR #14 - mcp server for app`.

---

# Odgovor agenta

## Povzetek

Pregledal sem združen PR **#14 – »mcp server for app«** (`baseRefName: main`, združen 2026-12-09, merge commit `73e507f`). PR doda nov lokalni MCP strežnik v `mcp-server/` (TypeScript/Node.js, stdio), njegovo konfiguracijo v `opencode.json` ter manjšo prilagoditev `frontend/src/styles.css`.

Preveril sem ga proti `docs/05-uporabniske-zgodbe.md` (zlasti US-13, US-14), `docs/02-funkcionalnosti-in-obseg.md`, `docs/04-arhitektura-in-tehnoloski-sklad.md`, vsem ADR-jem (`0001`–`0011`), specifikacijama US-13 in US-14 ter `docs/03-podatkovni-model.md` in `docs/06-wireframes.md`. Klici MCP strežnika se ujemajo z obstoječimi potmi API-ja in merili US-13/US-14 ter z zahtevo po CSRF žetonu iz ADR 0007. Sprememba CSS je skladna z US-10 in WF-08. Materialna odstopanja so predvsem v manjkajoči dokumentaciji arhitekturne odločitve.

## Ugotovitve

### 1. Nov arhitekturni del in odvisnost nista dokumentirana v `docs/04` niti v ADR-ju

- **Mesto:** `opencode.json:4-13` (vnos `mcp.servers.soundroom`), `mcp-server/package.json:1-21`, `mcp-server/src/index.ts:1-6`, `mcp-server/src/server.ts:30-179` (`createSoundroomMcpServer`), `mcp-server/README.md` (celotno poglavje o namestitvi in orodjih).
- **Zahteva/ADR:** `docs/04-arhitektura-in-tehnoloski-sklad.md`, razdelek **»Razvojni agent in MCP strežnik«** (vrstice 72–83) opisuje samo oddaljeni GitHub MCP strežnik; razdelek **»Tehnološki sklad«** (vrstice 85–98) ne navaja Node.js/TypeScript MCP strežnika, uradnega MCP SDK ali priprave z `npm --prefix mcp-server ci`. `AGENTS.md`, razdelek **»Dokumentacija«**, zahteva, da se pomembna nova odločitev zapiše kot nov ADR po `docs/adr/adr-template.md`; v `docs/adr/` ni ADR-ja, ki bi obravnaval lokalni Soundroom MCP strežnik.
- **Predlagani popravek:** dopolniti `docs/04-arhitektura-in-tehnoloski-sklad.md`: v razdelek »Razvojni agent in MCP strežnik« dodati opis lokalnega MCP strežnika `soundroom` (stdio, orodja in vir `soundroom://context/data-model`, namestitev `npm --prefix mcp-server ci`, zahteva Node.js 20+), v »Tehnološki sklad« dodati vrstico za MCP strežnik (Node.js 20+, TypeScript, `@modelcontextprotocol/server` v2, `zod`) in po potrebi posodobiti `README.md:59` ter seznam strukture v `AGENTS.md`. Dodati nov ADR (npr. `docs/adr/0012-mcp-streznik-za-agenta.md`) z odločitvijo, alternativami (neposreden dostop do baze, uporaba skrbniških poverilnic, brez MCP) in posledicami.

### 2. Nova pot avtentikacije in okoljske poverilnice za agenta niso dokumentirane v arhitekturi

- **Mesto:** `mcp-server/src/api-client.ts:130-192` (`ensureAuthenticated`, `login`, `backendFromEnvironment`), `mcp-server/src/server.ts:87-156` (orodja `list_favorites`, `list_listening_history`, `set_track_favorite`), `opencode.json:8-12` (okoljske spremenljivke `SOUNDROOM_API_URL`, `SOUNDROOM_AGENT_EMAIL`, `SOUNDROOM_AGENT_PASSWORD`).
- **Zahteva/ADR:** `docs/04-arhitektura-in-tehnoloski-sklad.md`, razdelek **»Avtentikacija in upravljanje uporabnikov«** (vrstice 50–57), opisuje samo brskalniški tok (`GET /api/auth/me`, piškotek `HttpOnly`, CSRF iz odgovora) in v razdelku »Razvojni agent in MCP strežnik« (vrstice 74–76) samo žeton `GITHUB_PERSONAL_ACCESS_TOKEN`; ne omenja ločenega računa poslušalca za agenta, okoljskih spremenljivk `SOUNDROOM_AGENT_*` ali shranjevanja sejnega piškotka in CSRF žetona v pomnilniku lokalnega MCP procesa. **ADR 0007 – Avtorizacija in preverjanje pravic na strežniku (status: sprejeto)** zahteva strežniško preverjanje seje in CSRF, kar koda upošteva, vendar nov odjemalec/način prijave ni dokumentiran kot del arhitekture.
- **Predlagani popravek:** v `docs/04-arhitektura-in-tehnoloski-sklad.md` (razdelek »Avtentikacija in upravljanje uporabnikov« oziroma »Razvojni agent in MCP strežnik«) opisati, da se MCP strežnik prijavi kot ločen, aktiven račun z vlogo `listener` prek obstoječe poti `POST /api/auth/login`, da se sejni piškotek in CSRF žeton hranita samo v pomnilniku procesa ter da se za spreminjajoče zahteve pošilja `X-CSRF-Token`; dokumentirati prepoved uporabe skrbniških/uredniških osebnih poverilnic in varen vnos gesla prek okolja. Če naj se nastavitev in politika tega dostopa obravnavata kot arhitekturna odločitev, jo vključiti v nov ADR iz točke 1.

### 3. ni mogoče presoditi – ali je dostop agenta do podatkov aplikacije v načrtovanem obsegu izdelka

- **Mesto:** `mcp-server/src/server.ts:40-156` (orodja berejo priljubljene in zgodovino poslušanja ter spreminjajo priljubljene), `mcp-server/README.md`, razdelek »Requirements and setup« in »Tools«.
- **Zahteva/ADR:** `docs/02-funkcionalnosti-in-obseg.md`, razdelek **»Uporabniške vloge«** in **»Out of scope«**, ter `docs/04-arhitektura-in-tehnoloski-sklad.md`, razdelek **»Razvojni agent in MCP strežnik«**, ne opredeljujejo, ali je produkt dovoljeno izpostaviti avtomatiziranemu agentu oziroma ločenemu službenemu računu in ali sme ta brati/pisati uporabniške podatke (priljubljene, zgodovina). Manjka ustrezen razdelek v dokumentaciji ali ADR s politiko dostopa agentov.
- **Predlagani popravek:** ni mogoče presoditi brez dopolnitve dokumentacije; navesti odločitev o dovoljenem obsegu agentovega dostopa (samo branje, pisanje priljubljenih, prepoved dostopa do drugih uporabnikov) v `docs/04` oziroma novem ADR-ju in po potrebi v `docs/02` glede obsega izdelka.

Issue nisem ustvaril.
