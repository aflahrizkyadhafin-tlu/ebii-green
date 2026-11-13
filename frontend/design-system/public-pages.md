# EBII Public Website Design System

Applies to all unauthenticated and public routes wrapped in `.ebii-public`:
- `/` (`app/page.tsx`) — Flagship 9-section JALA-architecture landing page
- `/solusi` (`app/solusi/page.tsx`) — Farmer & Partner Admin solutions + 4-node ecosystem hub
- `/teknologi` (`app/teknologi/page.tsx`) — IoT probe/meter telemetry, 3 AI spaces (with MAE), Aerator Intelligence & CO₂e
- `/panduan` (`app/panduan/page.tsx`) — Commodity water quality guide (Nila Tawar, Nila Salin, Lele, Vaname Payau) & literature citations
- `/tentang` (`app/tentang/page.tsx`) — EBII overview, T-A-N-G-G-U principles, security & data governance
- `/faq` (`app/faq/page.tsx`) — Filterable & searchable technical FAQ
- `/kontak` (`app/kontak/page.tsx`) — Partner onboarding guide & pond readiness checklist
- `/guest` (`app/guest/page.tsx`) — Interactive guest simulation clearly labeled `Data Demo`
- `/login` (`app/login/page.tsx`) — Split authentication portal with `aquaculture-hero.webp`

Authenticated `/dashboard/*` routes stay isolated and follow `nexlink-dashboard.md`.

## Aesthetic & Layout Reference
Inspired by the Indonesian aquaculture platform aesthetic of `https://jala.tech/id` and adapted strictly to EBII Green System's factual capabilities without fabricated metrics, testimonials, or unimplemented forms:
- **Typography**: Self-hosted `Poppins` (weights `400/500/600/700`, headings/nav/buttons/KPIs) and `Roboto` (`400/500/700`, body copy) loaded locally from `/public/fonts/*.woff2`.
- **Two-Tone Headings**: Primary `#002147` navy ink paired with Azure/Teal `.public-accent` spans (`#0a6bbd` -> `#0f766e`).
- **Signature Surfaces**:
  - `.public-hero-dark`: Full-bleed dark `#030a13` atmospheric aquaculture header with directional scrim and light action contrast.
  - `.public-wave-bg`: Diagonal `#c2e0f0 -> #eef7fc -> #ffffff` gradient (dark-theme `#09203d -> #07162b`).
  - `.public-radial-glow` + `.public-net-pattern`: Soft ocean radial glow with subtle dot-mesh accents.
  - `.public-footer`: 5-column light-ice footer (`#f8fbff`, column headers `#123b5a`) switching to `#050f1f` in dark mode.
- **Visual Assets (`/public/images/`)**:
  - `hero-aquaculture-dark.webp`: Moody backlit dark aquaculture shrimp close-up blended into `#030a13` left copy space.
  - `aquaculture-hero.webp`: Tropical aerated pond panorama.
  - `iot-probe-illustration.webp`: Submersible multi-parameter probe & waterproof telemetry gateway illustration.
  - `farmer-pond-monitoring.webp`: Indonesian pond operator monitoring water data at pondside.

## Accessibility & Contrast Contracts
- WCAG 2.1 AA text contrast (`>= 4.5:1` normal, `>= 3:1` UI borders/controls) in both `html[data-theme="light"]` (`--public-primary: #0a6bbd`, `--public-ink: #002147`, `--public-muted: #385271`) and `html[data-theme="dark"]` (`--public-bg: #061325`, `--public-ink: #eef6ff`, `--public-primary: #75bcff`).
- Touch targets `>= 44x44px` across buttons, filters, theme toggle, language selector, password reveal button, and mobile accordion navigation.
- Zero horizontal overflow verified from `320px` mobile up to `1440px` desktop, with full ID/EN translation via `<Text>`/`usePreferences()`.
