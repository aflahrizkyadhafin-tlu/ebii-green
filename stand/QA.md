# Stand delivery gate

Design read: layar edukasi pameran untuk pengunjung dan petambak nila,
mengikuti identitas hijau EBII dan permintaan animasi penuh.
ENERGY 2 / RHYTHM 2 / MOTION 3. Satu ilustrasi utama menjadi fokus; navigasi
dan penjelasan tetap tenang. Tinggi mengikuti viewport. Navigasi ringkas dan
tab pada layar kecil mempertahankan ruang baca tanpa scroll halaman. Efek
emas menandai telunjuk dan pilihan, bukan hiasan di seluruh antarmuka.

## Evidence

- Core checks: 56 assertions, `node stand/tests/check-core.mjs`.
- Browser checks: 81 assertions using actual Chromium, local TensorFlow.js,
  real MobileNet embeddings, a virtual camera, and synthetic equipment images.
- Viewport and fingertip checks: 91 assertions. All 12 guides fit in the
  workspace at 320×568, 360×640, 390×844, 568×320, 844×390, 768×1024,
  1024×600, 1280×720, 1366×768, 1536×864, 1600×950, 1920×800 and
  1920×1080. Document dimensions equal the viewport, with no page scrolling.
  Visible controls remain at least 44 px and stay inside the viewport.
- Screenshots: overview, pH detail, camera, and mobile in the private release
  directory recorded by `/home/sivia/ebii-config/stand-release-path`.
- Palette contrast ratios: cream/background 13.42, muted/background 8.85,
  muted/surface 7.22, selected text/mint 9.32, gold/background 8.80,
  formula text/molecule surface 7.38, meter text/meter body 7.75.
- Selected topic and mode buttons retain at least 4.5:1 text contrast while hovered.
- Camera tests verify permission-denied handling, local example persistence,
  actual embedding matching, tensor disposal, and stopping active tracks.
- The real MediaPipe Tasks Vision 1.2.2 model detects 21 landmarks in Google's
  official hand photograph, then paints both the fingertip marker and screen
  overlay through a live canvas stream. Controlled landmark output separately
  verifies one-second dwell, no repeated clicks, hand loss, loading cancellation,
  model timeout, and worker cleanup.
- Public HTTPS browser check verifies no page scroll at 1366×768 and 320×568,
  loads the actual local hand model, draws both effects from the hand photograph,
  stops the camera, clears effects, and reports no unhandled browser errors.
- Production checks: 194 assertions. All 74 published assets match source on
  disk; changed entry scripts and stylesheet also match through the CDN.
  Four original homepage files, Nginx configuration, and 12 container identities
  are preserved.
- Physical sensor recognition accuracy has not been measured. Setup requires
  examples of the actual equipment, and similar-looking probes can remain
  uncertain. No numerical accuracy claim is displayed.

## Hard gate

- R-02 PASS: authored UI copy contains no em dashes or marketing filler.
- R-03 PASS: all 12 topics fit at 13 tested viewport sizes; no vertical/horizontal page scroll or controls clipped by the viewport.
- R-17 PASS: readings are explicitly labeled illustrations, not live values.
- R-18 PASS: no testimonials or invented people.
- R-23 PASS: original EBII logo reused; requested equipment illustrations are SVG and the requested fingertip effect uses Canvas. The test hand photograph is not published.
- R-24 PASS: topic buttons open actual guides; brand link targets existing EBII.
- R-25 PASS: seven text/surface palette combinations measured above 4.5:1; screenshots reviewed.
- R-26 PASS: mode, topic, step, compact navigation, view tabs, full explanation, pause, previous, next, fullscreen, help, camera, capture and delete controls exercised.
- R-27 PASS: camera inactive, waiting for permission/model, denied, insufficient examples, uncertain and matched states exist.
- R-28 PASS: no generic FAQ is present; help explains the actual controls.
- R-32 PASS: native buttons/select/dialog with visible focus; keyboard arrows, Space and Escape handlers.
- R-33 PASS: UI implemented directly in source; no source-patching scripts.
- R-34 PASS: one deliberate exhibition theme; no nonfunctional theme toggle.
- R-35 PASS: static app served through Nginx and exercised in Chromium with actual local equipment and hand models.
- R-36 PASS: no invented accuracy, uptime, savings, certification or customer claims.
- R-37 PASS: design follows the explicit animation/exhibition brief and original EBII branding; dials recorded above.
- R-38 PASS: every readout is labeled as an explanatory example.
- R-39 PASS: native semantics, accessible names, visible focus, 44 px targets, pause and reduced motion.
- R-40 PASS: image/video dimensions reserved; no remote fonts; hand assets load only on camera activation and equipment assets only on recognition activation. Hand inference runs in a worker.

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
- R-19 PASS: fish, water, probe, packets, motor and brush illustrate mechanisms; fingertip trail and dwell ring show camera interaction. Pause and reduced motion are honored.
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
- C-4 PASS: 13 viewport sizes, permission failure, blocked storage, reduced motion, actual hand inference, hand loss and worker cleanup tested.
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
