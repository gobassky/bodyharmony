# Body Harmony

A personal proportion guide as an installable web app (PWA): BMI (WHO and Asian bands), BMR, lean body mass, waist ratios, curvaceous and androgyny indices, a current-vs-ideal silhouette, and US / JP / CN size suggestions for clothing, bras, panties and shoes.

- Plain HTML/CSS/JS. Everything runs on your device; measurements are kept in `localStorage` and never uploaded.
- Reference tool only, not medical, health, fitness or professional advice. Formulas, sources and the definitions made up for this app are listed in the app under **Formulas & sources** and in `PLAN.md`.
- Tests: `node --test tests/calc.test.js`; browser checks: `python tests/e2e.py http://127.0.0.1:8000` (serve this folder first).
- Fonts (Nunito, Playfair Display) are bundled under the SIL Open Font License 1.1.

(c) 2025 Gobassky
