# Body Harmony: plan and build status

## Status (v1 built)

Hui approved the mockups and decided: **women only** (pink theme kept); **ideal silhouette kept** (same height and shoulders, bust = hip, waist = 70% of hip, captioned as an aesthetic reference, not a health target); **Curvaceous = (bust + hip) / (2 × waist)**; **Androgyny shows both** the tape formula `waist / sqrt(bust × hip)` and Tanner `3 × biacromial − bi-iliac` (optional bone widths; "add measurements" when missing); **BMI shows WHO and Asian bands**; **metric/imperial toggle** in the ⋮ menu (canonical metric stored; display and inputs converted, including foot length).

Built as a plain HTML/CSS/JS PWA in `pwa/` (service worker cache `bodyharmony-v2` (was v1 at first publish), `localStorage` key `bodyharmony.v1`, fonts bundled). Tests: `node --test tests/calc.test.js` (formulas, size lookups, validation, imperial round-trips) and `python tests/e2e.py <url>` (Playwright).

Changes from the mockup stage, found while building:
- **CN panties** now follow ChinaFit AI's hip table (sample hip 94 cm = **L**); the mockup said M. JP and US panty letters follow Goyokikiya (94 cm = M). Retail charts disagree, so the app says "brands differ".
- **US clothing** uses ASTM D5585-11e1 body measurements (as tabulated on Wikipedia, because the current D5585-21 is paywalled), choosing the nearest of the straight and curvy columns. Sample = US 4, shown as approximate.
- **CN clothing**: bust 86 sits exactly between 84 and 88, so the app shows `160/84A` and "or 160/88A". Body type A/Y/B/C is from the bust − waist difference.
- **Foot length** is rounded up to the next 0.5 cm with 0.3 mm tolerance, and shown to 2 decimals in inches so that a metric ↔ imperial round trip never changes the shoe size.
- Bone widths are optional; Tanner needs both. Shoulder width falls back to 0.23 × height for the silhouette when blank.
- Valid input ranges (metric): age 18–100, height 120–220, weight 30–250, bust 60–160, underbust 50–140, waist 40–160, hip 60–170, shoulder 25–55, bi-iliac 18–45, foot 18–32. Bust must exceed underbust.

---

# Original plan (mockup stage)

Rebuild of the unpublished Flutter skeleton at `/workspace/flutterapp` as a client-side HTML/CSS/JS PWA, to be hosted later on GitHub Pages like manexboard. **This step is plan plus static UI mockups only.** Nothing is published, and no GitHub repo is created.

Sample figures used in the mockups (a worked example, not a default user): female, 28 years, 160 cm, 54 kg, bust 86 cm, underbust 70 cm, waist 68 cm, hip 94 cm, shoulder width 37 cm, foot length 23.5 cm.

---

## What the Flutter source actually contained

The project is a theme-and-navigation skeleton. There are **no input fields, no formulas, no size charts, and no silhouette drawing**. Screens are placeholder text.

| Item | Source |
|---|---|
| Title / subtitle | `HomeScreen`: “Body Harmony”, “Personal Proportion Guide” |
| Three destinations | Visual Silhouette · Body Harmony Summary · Styling & Sizing |
| Silhouette copy | “Current vs Ideal (Ratios / Shoulders Fixed)” |
| Summary copy | “BMI, BMR, LBM, Curvaceous Index, Androgyny Index” |
| Sizing copy | “Clothing, Bra & Panties, Shoes — US / JP / CN” |
| README extras | Mentions “body shape classification” and “non-medical disclaimers” |
| Theme | Background `#F6E3EA`, primary `#E6B7C1`, headline `#3B2F2F`, body `#5C4A46` |
| Disclaimer (verbatim from `lib/utils/disclaimer.dart`) | See footer text below |

Disclaimer text, carried into the mockup footer with the manexboard copyright line:

> Body Harmony is a personal reference and visualization tool only. It does not provide medical, health, fitness, or professional advice. All calculations, indices, silhouettes, and recommendations are estimates for informational purposes. Always consult qualified professionals.

Footer also reads `Body Harmony (c) 2025 Lynn Inc` (updated from Gobassky).

House style taken from manexboard: `viewport-fit=cover`, `env(safe-area-inset-*)`, sticky header (not a fixed overlay), a ⋮ overflow menu, no scrolling where possible, data only in `localStorage` later.

---

## Proposed inputs (Profile)

| Input | Why | Required? |
|---|---|---|
| Sex | BMR, LBM, WHR cut-offs, clothing/bra charts | Yes |
| Age (years) | Mifflin–St Jeor BMR | Yes |
| Height | BMI, BMR, LBM, waist–height, CN/JP clothing height band, silhouette height | Yes |
| Weight | BMI, BMR, LBM | Yes |
| Bust (fullest) | Curvaceous / androgyny, body shape, clothing, bra cup | Yes (female) |
| Underbust | Bra band and cup | Yes for bra |
| Waist (narrowest) | WHR, WHtR, curvaceous / androgyny, body shape, clothing | Yes |
| Hip (fullest) | WHR, curvaceous / androgyny, body shape, clothing, panties | Yes |
| Shoulder width, acromion to acromion | Silhouette (“shoulders fixed”); optional Tanner androgyny | Optional |
| Foot length, heel to longest toe | Shoe size | Yes for shoes |

Units default to metric (cm, kg). A ⋮ menu toggle for in/lb is proposed, not built yet.

All values stay on the device. Nothing is uploaded.

---

## Formulas and sources

### BMI (established)

`BMI = weight(kg) / height(m)²`

Worked example: `54 / 1.60² = 21.1`

**WHO international bands** (WHO TRS 894, 2000; also WHO NLiS):

| Band | BMI (kg/m²) |
|---|---|
| Underweight | < 18.5 |
| Normal | 18.5–24.9 |
| Overweight (pre-obese) | 25.0–29.9 |
| Obesity I / II / III | 30.0–34.9 / 35.0–39.9 / ≥ 40 |

**Singapore / Asian public-health bands** (WHO expert consultation on BMI in Asian populations, Singapore 2002, which added 23 and 27.5 as action points; HPB–MOH Obesity CPG and HealthHub):

| Band | BMI (kg/m²) |
|---|---|
| Underweight | < 18.5 |
| Healthy / low risk | 18.5–22.9 |
| Moderate risk (overweight) | 23.0–27.4 |
| High risk (obesity) | ≥ 27.5 |

Proposal: show **both** labels, e.g. “WHO Normal · Asian Healthy”. The ⋮ menu can prefer one scale later. Example 21.1 is Normal (WHO) and Healthy (Asian).

### BMR — Mifflin–St Jeor (established)

Mifflin MD, St Jeor ST, et al. *A new predictive equation for resting energy expenditure in healthy individuals.* Am J Clin Nutr. 1990;51(2):241–247.

- Women: `10×W(kg) + 6.25×H(cm) − 5×age + (−161)`
- Men: `10×W(kg) + 6.25×H(cm) − 5×age + 5`

Worked example (woman, 54 kg, 160 cm, 28 y): `540 + 1000 − 140 − 161 = 1239 kcal/day`.

This is resting / basal estimate only. No activity multiplier unless Hui wants one later.

### LBM — Boer (established)

Boer P. *Estimated lean body mass as an index for normalization of body fluid volumes in humans.* Am J Physiol. 1984;247:F632–F635. PMID 6496691.

- Women: `0.252×W(kg) + 0.473×H(cm) − 48.3`
- Men: `0.407×W(kg) + 0.267×H(cm) − 19.2`

Worked example: `0.252×54 + 0.473×160 − 48.3 = 41.0 kg`.

This is an estimate from height and weight, not a scan.

### Waist–hip ratio (established, added)

`WHR = waist / hip`

WHO (*Waist Circumference and Waist–Hip Ratio*): substantially increased risk at **≥ 0.85 women**, **≥ 0.90 men**. Example: `68/94 = 0.72` (below the female cut-off).

Asian waist-circumference cut-offs used in Singapore (HPB–MOH CPG, from the Asian-Pacific consensus): **80 cm women**, **90 cm men**. Can be shown as a line under WHR. Not in the Flutter placeholder list, but well sourced.

### Waist–height ratio (established, added)

`WHtR = waist / height`

NICE NG246 (and the long-standing Ashwell “keep your waist to less than half your height” advice): **≥ 0.5** increased risk, **≥ 0.6** further increased, same for women and men. Example: `68/160 = 0.43`.

### Curvaceous Index — no established official formula (proposed, needs approval)

There is no ISO, WHO, or anthropometric standard called “Curvaceous Index”. Attractiveness and fashion papers talk about *curvaceousness* using bust-to-waist and waist-to-hip ratios (e.g. Fisher & Voracek, *Journal of Cosmetic Dermatology*, 2006), but they do not define a single named index.

**Proposed, unit-free, transparent definition:**

`CI = (bust + hip) / (2 × waist)`

- 1.00 = a straight column (bust, waist and hip equal)
- Higher = more waist definition relative to bust and hip
- Example: `(86 + 94) / (2 × 68) = 1.32`

This will be labelled in the app as a Body Harmony definition, not a clinical score.

### Androgyny Index — two options (needs approval)

**A. Tanner’s Discriminant Androgyny Score (established, 1951)**

`3 × biacromial diameter − bi-iliac diameter` (cm)

Adult means about **93 men**, **78 women**, SD about 5 (Tanner 1951/1962; also *J Epidemiol Community Health* papers). This needs **bone widths** measured with an anthropometer (shoulder bone to shoulder bone, iliac crest to iliac crest), not bust/hip circumferences. Most people will not have these.

**B. Practical circumference formula (proposed, not Tanner) — used in the mockup**

`AI = waist / √(bust × hip)`

- 1.00 = no waist definition
- Lower = more waist definition (less “androgynous” / straighter)
- Example: `68 / √(86 × 94) = 0.76`

This uses the same tape measurements as the rest of the app. It is **not** Tanner’s score and must not be labelled as if it were, unless Hui also collects bone widths and we show Tanner separately.

### Body shape (fashion convention, not a medical standard)

The Flutter README mentioned classification. Proposed rules (common fashion 5% / 75% style, thresholds flagged as ours):

Let B, W, H be bust, waist, hip.

- **Hourglass:** `|B−H| / max(B,H) ≤ 0.05` and `W ≤ 0.75 × min(B,H)`
- **Pear:** `H ≥ 1.05 × B` and `W < 0.80 × H`
- **Inverted triangle:** `B ≥ 1.05 × H` and `W < 0.80 × B`
- **Rectangle:** `|B−H| / max(B,H) ≤ 0.05` and `W > 0.75 × min(B,H)`
- **Apple:** waist close to the larger of bust/hip (not caught above)

Example 86 / 68 / 94 classifies as **Pear**.

### “Ideal” silhouette — shoulders fixed (proposed, needs approval)

The Flutter line was “Current vs Ideal (Ratios / Shoulders Fixed)”. Proposed drawing rule:

- Both figures use the **same height** and the **same shoulder width** (measured, or a fallback of about 0.23 × height if omitted).
- **Current** uses the entered bust / waist / hip, converted to a front width for the SVG.
- **Ideal** (aesthetic reference only, **not a health target**): bust = hip, waist = **0.70 × hip**, shoulders unchanged.

Wording is sensitive. The mockup keeps the original word “Ideal” and adds the caption “aesthetic reference, not a health target.” Hui can rename it to “Reference” or drop the comparison and show only the current figure.

---

## Size charts (US / JP / CN)

All suggestions are **body-measurement guides**, not a promise that a labelled garment will fit. Brands, vanity sizing and ease allowances vary, especially in the US.

### Clothing

- **JP — JIS L 4005:2023** (women’s garments; excerpt published by Kaken Test Center). For regular height R ≈ 158 cm: 7R bust 80 / hip 89, **9R 83 / 91**, **11R 86 / 93**, **13R 89 / 95**. Letter sizes at height 154–162 cm include **M: bust 79–87, hip 87–95, waist 64–70**. Example 86 / 68 / 94 at 160 cm → **11R / M**.
- **CN — GB/T 1335.2-2008** (women’s garment sizing). Label form `height/bust + body type`. Type **A** is a 14–18 cm bust-minus-waist drop (Y 20–24, B 9–13, C 4–8). A-series midpoints commonly cited: `160/84A` = height 160, bust 84, waist 66–68, hip 90. Example is close to **160/84A** (bust-waist = 18, at the A/Y edge; hip a little larger than the A midpoint).
- **US — no mandatory government standard.** ASTM D5585-21 is the voluntary misses body-measurement standard (sizes 00–20); official tables are paywalled and not reproduced here. Retail “catalog” sizes also drift with vanity sizing. The mockup maps 86 / 68 / 94 cm (about 33.9 / 26.8 / 37.0 in) to an approximate **US 4**, clearly labelled “approx.” A working midpoint table can be built from public catalog charts later, always as a range, never as “the” US size.

### Bra

- **JP — JIS L 4006** (foundation garments; also described by Lecien against ISO 4416). Underbust in 5 cm steps, tolerance ±2.5 cm: **70 = 67.5–72.5 cm**. Cup from (bust − underbust), 2.5 cm steps: A 10, B 12.5, **C 15**, D 17.5 cm (±1.25). Example drop 16 cm → **70C**.
- **CN** — most mainland brands use the same metric band/cup as JP/EU, so **70C**.
- **US / UK band** — commonly 70 → **32** (the usual JP/EU-to-US conversion; Lecien and retail charts). Cup letters match through D; from E upwards US uses DD, etc. Example → **32C**.
- Note: some US stores still use a “+4 inches” band method, which would label the same body a 34. The plan is the modern / ISO-aligned underbust method, with a short note if Hui wants it.

### Panties

No single official ISO panty letter chart. A typical hip-based retail guide (e.g. Japanese brand conversion charts such as Goyokikiya, with a brand-varies caveat):

| Hip (cm) | JP | US | CN (typical letter) |
|---|---|---|---|
| 85–90 | S | S | S |
| **90–95** | **M** | **M** | **M** |
| 95–100 | L | L | L |

Example hip 94 cm → **M / M / M**. Always shown as a guide.

### Shoes

- **JP** uses foot length in centimetres (Mondopoint / 10). Example **23.5**.
- **CN** often uses Mondopoint in millimetres: **235**.
- **US women’s** conversion from **ISO 19407:2023** (footwear sizing conversion): 23.5 cm / 235 mm ≈ **US 6.5**. Last shape and width still vary by brand.

---

## Screens in this mockup

Static HTML in `/workspace/bodyharmony/mockup`. Phone screenshots (390×844, 2×, iPhone-style safe areas 47 / 34) in `/workspace/bodyharmony/shots/`:

| File | Screen |
|---|---|
| `shots/mockup-home.png` | Home: wordmark, profile chip, three destination buttons |
| `shots/mockup-profile.png` | Measurements / Profile |
| `shots/mockup-summary.png` | Body Harmony Summary (shape + indices) |
| `shots/mockup-silhouette.png` | Current vs Ideal SVG, shoulders fixed |
| `shots/mockup-sizing.png` | Clothing, bra, panties, shoes — US / JP / CN |
| `shots/mockup-menu.png` | ⋮ menu on Home |

Not built yet (by design): live formulas, `localStorage`, service worker, icons, GitHub Pages, publish.

---

## Open questions for Hui

1. The original is pink and feminine. Keep it **women-only**, or add a **men’s mode** (same BMI/BMR/LBM; different clothing and no bra/panties)?
2. For the silhouette, keep an **aesthetic “Ideal”** (shoulders fixed, bust = hip, waist = 70% of hip), let the user set a target, or show **current only** and drop the word “ideal”?
3. **Curvaceous Index** has no official formula — is ` (bust + hip) / (2 × waist) ` acceptable? For **Androgyny**, use the practical ` waist / √(bust × hip) `, Tanner’s bone-width score (needs two extra measurements), or both?
4. BMI: show **both WHO and Asian/Singapore** bands (as in the mockup), or default to Asian only?
5. Units: **metric only**, or a cm/kg ↔ in/lb toggle in the ⋮ menu?

---

## Next step (after Hui approves the mockups and the questions)

Implement the real PWA under `/workspace/bodyharmony/pwa` (manifest, service worker starting at v1, `localStorage`, the approved formulas and charts), bump the SW on every change, then publish to GitHub Pages only when Hui says to publish. No coding of the live app until then.
