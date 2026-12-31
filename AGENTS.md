# Navodila za agente

Soundroom je odzivna PWA za osebno glasbeno knjižnico: React/TypeScript na odjemalcu, FastAPI in PostgreSQL na strežniku. Ta navodila veljajo za celoten repozitorij.

## Lokalni zagon in namestitev

1. Pripravite okolje: `cp .env.example .env` in spremenite vsaj `APP_SECRET_KEY`, `POSTGRES_PASSWORD`, `INITIAL_ADMIN_PASSWORD` in `INITIAL_LISTENER_PASSWORD`.
2. Zaženite celoten sistem: `docker compose up --build`.
   - UI: <http://localhost:5173>
   - API dokumentacija: <http://localhost:8000/docs>
   - zdravstvena točka: <http://localhost:8000/api/health>
3. Lokalna storitev backend v `docker-compose.yml` pred zagonom API-ja izvede `alembic upgrade head` in `python -m app.seed`. To velja za lokalni Compose, ne samodejno za produkcijo.
4. Zaustavitev: `docker compose down`; z `docker compose down -v` izbrišete tudi podatke v volumnu `pgdata`.

Ollama ni del osnovnega Composea. Po potrebi jo zaženite ločeno:

```bash
docker compose -f docker-compose.ollama.yml up -d
docker compose -f docker-compose.ollama.yml --profile llm-setup run --rm ollama-pull
```

### Frontend brez Dockerja

```bash
cd frontend
npm ci                 # ali npm install, kadar spreminjate odvisnosti
npm run dev            # Vite na http://localhost:5173, /api posreduje na :8000
npm run lint
npm test               # vitest run --coverage
npm run build          # tsc --noEmit + vite build
```

### Backend brez Dockerja

Zahtevana sta Python 3.12+ in PostgreSQL.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
export DATABASE_URL="postgresql+psycopg://soundroom:soundroom@localhost:5432/soundroom"
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
ruff check .                       # enako kot v CI; lahko tudi ruff check app tests
pytest
```

Testi zaledja uporabljajo začasno bazo SQLite v pomnilniku (`backend/tests/conftest.py`), zato za `pytest` ni treba imeti tekoče PostgreSQL. Za ročni zagon aplikacije in migracije pa je PostgreSQL potreben.

## CI/CD in nameščanje

- Cevovod je v `.github/workflows/ci-cd.yml` (ne `cd-cd.yml`). Sproži se ob pushu v `main` in ob pull requestu v `main`.
- Zaporedje preverjanj: Ruff (`backend`), ESLint (`frontend`), build odjemalca in slike zaledja, testi odjemalca in zaledja. Za PR se ustvari artifact; na `main` se pripravi še Vercel production artifact.
- Ob uspešnem pushu v `main` se odjemalec namesti na Vercel (`soundroom-six.vercel.app`, konfiguracija `vercel.json`), slika zaledja se objavi v GitHub Container Registry, nato pa se prek deploy hooka sproži namestitev zaledja na Render.
- Predpostavka, da deploy sam izvede migracije, ni varna: trenutni `backend/Dockerfile` zažene samo Uvicorn, migracijski ukaz iz `docker-compose.yml` pa velja le za Compose. Pred spremembo podatkovne sheme preverite dejanski Render Start Command oziroma pre-deploy nastavitev in določite, kako se bo produkcijska migracija izvedla. Produkcijske nastavitve so zaščitene; pred njihovim spreminjanjem pridobite izrecno potrditev uporabnika.
- Potrebne GitHub skrivnosti: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `RENDER_DEPLOY_HOOK_URL`; spremenljivka okolja `VERCEL_SITE_URL`. Skrivnosti ne sodijo v repozitorij.
- `vercel.json` preusmeri `/api/:path*` na nameščeni Render backend. Produkcijska konfiguracija se ne spreminja brez izrecne potrditve.
- Lokalna zgraditev: `cd frontend && npm run build`; `docker compose build`; posamezna slika zaledja z `docker build -t soundroom-backend ./backend`.
- Razvoj poteka po GitHub Flowu: kratkotrajna veja z opisnim imenom (npr. `feature/f1-auth`), nato pull request v zaščiteno vejo `main`.

## Struktura projekta

- `frontend/src/`: React/TypeScript; strani v `pages/`, skupne komponente v `components/`, skupno stanje predvajalnika in API odjemalec v korenu `src/`.
- `frontend/public/`: manifest, ikone in service worker za PWA.
- `backend/app/`: FastAPI; poti API so v `routers/`, modeli in sheme v `models.py` in `schemas.py`, delavec za uvoz v `worker.py` in `importer.py`.
- `backend/tests/`: pytest testi; `backend/alembic/`: migracije baze.
- `docker-compose.yml` in `docker-compose.ollama.yml`: lokalne storitve.
- `.github/workflows/ci-cd.yml`: CI/CD; `vercel.json`: produkcijska konfiguracija odjemalca.
- `docs/`: zasnova, obseg, podatkovni model, arhitektura, uporabniške zgodbe in wireframes; `docs/adr/`: arhitekturne odločitve.

## Dokumentacija

- Pred delom na funkcionalnosti preberite `docs/05-uporabniske-zgodbe.md` ter ustrezne dele `docs/02-funkcionalnosti-in-obseg.md` in `docs/04-arhitektura-in-tehnoloski-sklad.md`.
- Pred arhitekturno ali podatkovno spremembo preglejte povezane ADR-je v `docs/adr/`.
- Pomembno novo odločitev zapišite kot nov ADR po `docs/adr/adr-template.md`; spremembo obstoječe odločitve zabeležite z novim ADR-jem, ki navede, katero odločitev nadomešča.

## Konvencije

- Ohranite obstoječi slog in strukturo. Frontend uporablja TypeScript/React, 2 presledka in obstoječi ESLint; backend uporablja Python, 4 presledke in Ruff (vrstice do 101 znakov, dvojni narekovaji).
- Uporabljajte opisna imena: `PascalCase` za React komponente in tipe, `camelCase` za funkcije/spremenljivke TypeScript, `snake_case` za Python. Teste poimenujte `test_*.py` oziroma `*.test.ts(x)`.
- API spremembe uskladite med routerji, shemami, odjemalcem in testi. Ne dodajajte skrivnosti v repozitorij.
- Za vedenje, ki ga je mogoče preveriti, dodajte ali posodobite test; ne odstranjujte obstoječih testov brez utemeljitve.

## Varnost in omejitve orodja

Projekt uporablja OpenCode, zato so omejitve v `opencode.json` (ne v `.claude/settings.json`). Pravila v `permissions` so obramba v globino, ne peskovnik: lupina še vedno teče z uporabniškimi pravicami, zato je treba tudi dovoljene ukaze pregledati.

- Branje in urejanje je zavrnjeno za `.env` in `.env.*` (izjema je `.env.example`), zasebne ključe (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.kdbx`), `id_rsa*`, `id_ed25519*`, `id_ecdsa*`, mape `.ssh`, `.aws` in `.config/gcloud`, mape `secrets`, datoteke z `credentials`, `.netrc`, `.npmrc` in `.git-credentials`.
- Ukazi lupine za branje, kopiranje, premikanje ali brisanje teh poti so prav tako zavrnjeni.
- Zavrnjeni so nevarni ukazi: rekurzivni `rm`, `git push --force` oziroma `-f`, `git reset --hard`, `git clean -fd`, `sudo`, `mkfs`, `dd if=`, `shutdown`, `reboot`, brisanje Docker volumnov, `chmod 777`, `eval`, `bash -c`, `sh -c`, `zsh -c` ter neposredni `bash`, `sh` in `zsh`.
- Če je za delo nujen zavrnjen ukaz, ga zahtevajte od uporabnika. Varnostnih pravil ne spreminjajte brez izrecne potrditve.
- Hook `.opencode/plugins/format-on-edit/index.js` se po uspešnem `edit`, `write` ali `patch` na `.py`, `.ts`, `.tsx`, `.js` ali `.jsx` zažene prek `.opencode/scripts/format-changed.sh`. Za backend požene Ruff (`ruff format` in `ruff check --fix`), za frontend pa ESLint `--fix`. Za delovanje potrebuje `bash` (na Windows Git Bash ali WSL). Če orodje ni nameščeno, hook to zapiše in nadaljuje; napaka hooka ne prekine urejanja.
- Hook ne nadomešča celotnih preverjanj. Pred oddajo še vedno zaženite lint in teste po spodnjem postopku.

## Pred oddajo spremembe

Agent mora lint in teste zagnati sam z ukazi iz tega razdelka; ne prelagajte jih na uporabnika.

Vedno zaženite lint in teste obeh delov:

```bash
cd frontend && npm run lint && npm test
cd backend && ruff check . && pytest
```

Če okolje zagona ne dovoljuje (npr. manjkajoče odvisnosti ali storitve), to jasno navedite v povzetku spremembe. Za spremembe, ki vplivajo na zgraditev, po potrebi zaženite tudi `npm run build` oziroma `docker compose build`.

## Zaščitene spremembe

Brez izrecne potrditve uporabnika ne spreminjajte ali ustvarjajte:

- `backend/alembic/versions/` (migracije baze);
- `.github/workflows/` (CI/CD cevovodi);
- `.env`, `.env.*` (razen `.env.example`) ali nastavitev skrivnosti/okolij za nameščene storitve;
- varnostnih pravil v `opencode.json` ter hookov in skriptov v `.opencode/plugins/` in `.opencode/scripts/`;
- produkcijskih in infrastrukturnih nastavitev, vključno z `vercel.json`, konfiguracijo Vercela, Renderja in GitHub Container Registryja.

Običajne spremembe aplikacijske kode, testov in dokumentacije so dovoljene.

## Pullfrog agent instructions

Before doing anything, read the issue: labels, Issue Type, title and body.

### Determine work profile

- Type: Bug / Feature / Task.
  - Primary source: the issue's native GitHub **Issue Type** field (`issueType`). If it is set to Bug, Feature, or Task, that is sufficient — do NOT require a type label.
  - Fallback: only if the Issue Type is unset or cannot be read with your tools, look for a type label: `bug` or `defect` (Bug), `feature` or `enhancement` (Feature), `task` (Task).
- Size: `size:small` or `size:large` (from labels).

If neither a native Issue Type nor a type label can be determined, or the size label is missing, stop, comment on the issue which one is missing, and do not open a PR.

### Rules

#### size:small + Bug or Task

- Make a minimal, focused change.
- Run relevant tests/linters and verify the fix.
- Open a PR with a short summary and verification steps.

#### size:large + Bug or Task

- First post a short plan on the issue: root cause hypothesis, files to change, risks.
- Then implement in small commits.
- In the PR describe what must be verified after the change (test commands, manual checks).

#### Feature (any size)

- Before implementation, post in the issue:
  - spec (what and why, acceptance criteria)
  - plan (approach, files, alternatives)
  - tasks (checklist)
  Scale detail to the size: small feature = short spec + checklist; large feature = full spec, design notes, task breakdown.
- Wait for the plan to be in the issue, then implement it.
- PR must link the issue and reference the spec/tasks.

### Review and fixes

- You are NOT the reviewer. Do not approve or merge your own PR.
- When review comments arrive, you may fix them.
- You have at most 2 fix attempts per PR (tracked with labels fix-attempt-1, fix-attempt-2, or by counting your previous fix commits).
- If after 2 fix attempts there are still unresolved review comments, or you are asked for a third fix:
  - stop changing code,
  - add the label `needs-human` to the PR,
  - post a comment summarizing what is unresolved and what you tried.
- Never remove the `needs-human` label yourself.
