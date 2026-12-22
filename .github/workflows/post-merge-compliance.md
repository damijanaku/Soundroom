---
name: Post-Merge Documentation and Architecture Compliance
description: Reviews merged pull requests against Soundroom requirements and architecture decisions
intent: Detect implementation drift from repository requirements and architecture decisions after a pull request reaches main
emoji: "🛡️"

on:
  pull_request:
    branches: [main]
    types: [closed]

if: github.event.pull_request.merged == true && github.event.pull_request.base.ref == 'main'

permissions:
  contents: read
  issues: read
  pull-requests: read

strict: true

network:
  allowed: []

tools:
  github:
    mode: gh-proxy
    toolsets: [default]

safe-outputs:
  create-issue:
    title-prefix: "[Post-merge compliance] "
    max: 1
    deduplicate-by-title: true
    footer: false
---

# Preglej združeni PR glede na dokumentirane zahteve

Preveri samo združeni pull request, ki je v tem tekmovanju prišel iz dogodka `pull_request.closed` na ciljno vejo `main`.

1. Preglej naslov, opis in vse spremenjene datoteke združenega PR-ja. Uporabi GitHub API ali `gh pr view`/`gh pr diff`; ne pregleduj in ne izvajaj izvorne kode iz glave PR-ja.
2. Preberi celoten nabor zahtev:
   - `docs/05-uporabniske-zgodbe.md`
   - `docs/02-funkcionalnosti-in-obseg.md`
   - `docs/04-arhitektura-in-tehnoloski-sklad.md`
   - vse datoteke `docs/adr/*.md`
3. Primerjaj samo spremembe, ki lahko vplivajo na uporabniško vedenje, obseg funkcij, arhitekturo, podatke, varnost ali tehnologije. Ne poročaj o lepoti, odložitvah ali nepomembnem formatiranju.

Za vsako ugotovljeno odstopanje zabeleži:
- mesto v kodi: točen razdelek ali datoteka in vrstica, razred/funkcija ali API pot;
- zahteva: točna referenca, npr. `docs/05-uporabniske-zgodbe.md`, razdelek `US-05`, merilo sprejemljivosti 5; ali ustrezna ADR s statusom in naslovom;
- predlagani popravek: kratek, izvedljiv in neposreden.

Če zahteva ali arhitekturna odločitev ni jasna oziroma manjka dokumentacija, ne ugibaj. Uporabi točno oznako **ni mogoče presoditi** in navedi manjkajoči dokument, uporabniško zgodbo, merilo ali ADR.

Pred ustvarjanjem issueja:
- izpiši preprosto in kratek povzetek opravljenega dela;
- poišči odprte issueje, ki se nanašajo na isti PR ali isto mesto odstopanja;
- če isti odprti issue že obstaja ali če ni nobenega resnega odstopanja oziroma zadeve **ni mogoče presoditi**, pokliči `noop` in navedi kratek razlog;
- če je ugotovljeno odstopanje, ustvari natanko en nov GitHub issue z enim celovitim povzetkom, ne več issuejev.

Naslov issueja mora biti enoličen za PR: `Post-merge compliance: PR #<številka> - <način>/<naslov PR-ja>`.
Telo issue-a mora biti slovensko, jasno in vsebovati:

## Povzetek
Kratek opis, kaj je bil pregledano in ali je bilo ugotovljeno odstopanje ali `ni mogoce presoditi`.

## Ugotovitve
Za vsako ugotovitev navedi tri obvezne točke:
1. Mesto: datoteka in vrstica/razdelek ali API pot.
2. Referenca: točna zahteva, uporabniška zgodba ali ADR.
3. Predlagani popravek: konkretna sprememba.

Če ni ugotovitev, issue ni potreben. Če so samo nejasnosti, jih jasno označi kot **ni mogoče presoditi** in navedi točno manjkajočo ali nejasno dokumentacijo.

Issue ne sme vsebovati skrivnosti, zalednih postopkov ali kopiranega občutljivega materiala. Uporabi samo potrjeno vsebino iz repozitorija in PR-ja.
