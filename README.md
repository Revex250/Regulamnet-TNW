# Site-ul The New World — Regulament + Roleplay & Economie

Site static, gata de pus pe GitHub Pages. Nu are nevoie de build, server sau framework —
doar fișierele din acest folder.

## Pașii, pe scurt

1. Mergi pe **github.com** → **New repository** (poate fi public sau privat, dar GitHub Pages
   gratuit cere de obicei public). Dă-i un nume, de exemplu `the-new-world-rules`.
2. Pe pagina repo-ului nou creat, apasă **Add file → Upload files** și trage înăuntru
   *tot conținutul acestui folder* (`index.html`, `roleplay-economie.html`, folderul
   `assets/`, cele două `.pdf`-uri și `.nojekyll`), apoi **Commit changes**.
3. Intră la **Settings → Pages** (în meniul din stânga al repo-ului).
4. La **Build and deployment → Source**, alege **Deploy from a branch**.
5. Alege branch-ul **main** și folderul **/ (root)**, apoi **Save**.
6. După 1–2 minute, site-ul e live la:
   `https://<numele-tau-de-utilizator>.github.io/the-new-world-rules/`

Acel link îl poți pune direct pe Discord-ul serverului (în descrierea canalului de reguli,
sau ca mesaj fixat) — e public, nu necesită cont Claude și funcționează și pe telefon.

## Dacă modifici regulamentul mai târziu

Site-ul a fost generat automat din `regulament.md` / `regulament_rp_eco.md` — cere o nouă
generare din sursa actualizată, nu edita manual `index.html`/`roleplay-economie.html` (sunt
generate, nu scrise de mână), ca să rămână identice cu PDF-urile.
