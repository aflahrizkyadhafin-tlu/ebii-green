# Stand delivery gate

Design read: layar edukasi pameran untuk pengunjung dan petambak nila,
mengikuti identitas hijau EBII dan permintaan animasi penuh.
ENERGY 2 / RHYTHM 2 / MOTION 3. Satu ilustrasi utama menjadi fokus; navigasi
dan penjelasan tetap tenang. Tata letak berubah saat kamera dibuka dan pada
layar kecil, tanpa menyusutkan seluruh layar desktop menjadi poster telepon.

## Evidence

- Core checks: 46 assertions, `node stand/tests/check-core.mjs`.
- Browser checks: 81 assertions using actual Chromium, local TensorFlow.js,
  real MobileNet embeddings, a virtual camera, and synthetic equipment images.
- Viewports: 320, 390, 768, 1024, 1280, and 1920 px. At 1920 × 1080 the
  document has exactly the viewport dimensions, with no page scrolling.
- Screenshots: overview, pH detail, camera, and mobile in the private release
  directory recorded by `/home/sivia/ebii-config/stand-release-path`.
- Palette contrast ratios: cream/background 13.42, muted/background 8.85,
  muted/surface 7.22, selected text/mint 9.32, gold/background 8.80,
  formula text/molecule surface 7.38, meter text/meter body 7.75.
- Selected topic and mode buttons retain at least 4.5:1 text contrast while hovered.
- Camera tests verify permission-denied handling, local example persistence,
  actual embedding matching, tensor disposal, and stopping active tracks.
- Public HTTPS browser check loads the final stylesheet and local model, starts
  the virtual camera, stops it on mode exit, and reports no unhandled errors.
- Production checks: 175 assertions; 67 published asset checksums match source,
  four original landing files and 12 existing container identities are preserved.
- Physical sensor recognition accuracy has not been measured. Setup requires
  examples of the actual equipment, and similar-looking probes can remain
  uncertain. No numerical accuracy claim is displayed.

## Hard gate

- R-02 PASS: authored UI copy contains no em dashes or marketing filler.
- R-03 PASS: six tested widths have no horizontal overflow; mobile reflows.
- R-17 PASS: readings are explicitly labeled illustrations, not live values.
- R-18 PASS: no testimonials or invented people.
- R-23 PASS: original EBII logo reused; requested equipment illustrations are code-native SVG.
- R-24 PASS: topic buttons open actual guides; brand link targets existing EBII.
- R-25 PASS: seven text/surface palette combinations measured above 4.5:1; screenshots reviewed.
- R-26 PASS: mode, topic, step, pause, previous, next, fullscreen, help, camera, capture and delete controls exercised.
- R-27 PASS: camera inactive, waiting for permission/model, denied, insufficient examples, uncertain and matched states exist.
- R-28 PASS: no generic FAQ is present; help explains the actual controls.
- R-32 PASS: native buttons/select/dialog with visible focus; keyboard arrows, Space and Escape handlers.
- R-33 PASS: UI implemented directly in source; no source-patching scripts.
- R-34 PASS: one deliberate exhibition theme; no nonfunctional theme toggle.
- R-35 PASS: static app served through Nginx and exercised in Chromium with the actual local model.
- R-36 PASS: no invented accuracy, uptime, savings, certification or customer claims.
- R-37 PASS: design follows the explicit animation/exhibition brief and original EBII branding; dials recorded above.
- R-38 PASS: every readout is labeled as an explanatory example.
- R-39 PASS: native semantics, accessible names, visible focus, 44 px targets, pause and reduced motion.
- R-40 PASS: image/video dimensions reserved; no remote fonts; ML scripts and model loaded only on camera recognition activation.

## Purpose gate

- R-01 PASS: dark green and mint follow EBII; gold identifies illustrative measurement and data movement.
- R-04 PASS: navigation uses words; arrows indicate previous/next and data direction, not generic feature decoration.
- R-06 PASS: serif headings provide readable exhibition titles; Arial keeps controls readable without a font download.
- R-07 PASS: no decorative grid; the pond cross-section explains sensor placement.
- R-08 PASS: arrows only indicate navigation or the actual information path.
- R-09 PASS: no marketing badges or fake live indicators. Camera status reflects a real stream.
- R-10 PASS: no glassmorphism; explanation surfaces remain opaque.
- R-12 PASS: elevation is limited to modal dialogs and the diagram's pond ground plane.
- R-13 PASS: no decorative glow.
- R-14 PASS: no uniform marketing feature cards; topics share controls because they serve the same teaching task.
- R-19 PASS: fish, water, probe, packets, motor and brush movements illustrate the requested mechanisms and can be paused.
- R-22 PASS: every illustration depicts a requested sensor or supporting device.

## Liveliness gate

- Dials PASS: ENERGY 2 / RHYTHM 2 / MOTION 3 declared and reflected in the working exhibition.
- Focal point PASS: central pond/equipment illustration dominates each view.
- Whitespace PASS: separates topic selection, diagram and reading guide.
- Accent PASS: gold identifies the example reading and information path.
- Identity PASS: pond, tilapia silhouettes and the same physical probe language unify all guides.
- Design read PASS: user brief, audience, brand, layout and motion purpose recorded before publication.

## Craftsmanship and consistency

- C-1 PASS: colors, type, movement and layout purposes are documented above.
- C-2 PASS: no dead controls or planned-feature placeholders.
- C-3 PASS: every section supports selecting, viewing or operating the guide.
- C-4 PASS: six breakpoints, permission failure, blocked storage and reduced motion tested.
- C-5 PASS: recognition limitations are explicit; examples are never presented as actual pond data.
- R-05 PASS: one working exhibit, not a landing page template.
- R-11 PASS: diagram geometry represents equipment; controls use modest 5 to 10 px radii and dialogs 12 px.
- R-15 PASS: action labels describe their behavior in Indonesian.
- R-16 PASS: no AI marketing claims or generic promotional CTA.
- R-20 PASS: the pond, sensor probes and logger visibly identify the aquaculture subject.
- R-21 PASS: dark exhibition background supports prolonged kiosk display and illuminated diagrams.
- R-29 PASS: green, cream and mint with gold for readings; no rainbow data decoration.
- R-30 PASS: layout follows the equipment teaching task, not another product's interface.
- R-31 PASS: major visual decisions and their reasons are written above.
