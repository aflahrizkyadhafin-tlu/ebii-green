# EBII landing and login

Reference: https://www.uupm.cc/demo/telemedicine, reviewed 13 November 2026.
UI UX Pro Max design-system and Next.js searches informed the implementation;
the user-selected reference governs the final visual direction.

- Layout: two-column hero, pale-blue feature section, filterable parameter cards,
  split monitoring preview, phone-access section, navy footer. Login uses the same
  visual system with a focused form and a desktop illustration panel.
- Typography: self-hosted DM Sans, matching the reference and the requested sans serif.
- Color: blue primary, teal secondary, slate text; darker primary blue keeps white
  button text readable. Dark mode uses separate surface, text, and control tokens.
- ENERGY 3 / RHYTHM 4 / MOTION 2: spacious informational sections, alternating
  surfaces, short hover transitions; no continuous animation or hidden content.
- The existing logo and icons remain in use. Demo readings are labeled, without
  claimed savings, customer counts, testimonials, or model accuracy.
- CSS is scoped to `.ebii-public`; dashboard and guest layouts keep their own styles.

## Illustration

Asset: `public/images/aquaculture-hero.webp`, 1280 × 960. Generated with the built-in
imagegen tool, then encoded as WebP. It illustrates a setting, not an actual EBII site.

Prompt: “Landscape editorial illustration for an Indonesian aquaculture monitoring
website hero, reused on its login page. A clean tropical freshwater tilapia farming
pond with a small blue paddlewheel aerator gently churning water, a narrow walkway,
green vegetation and palms in the distance, early morning soft natural light. Calm
blue-green water, restrained colors, credible modest Indonesian rural aquaculture
setting. No people, logos, text, interface overlays, or watermark. Wide composition
that works cropped to a 4:3 card. Lifelike editorial illustration; do not depict a
specific actual EBII installation.”

DM Sans is distributed under the SIL Open Font License; the license is stored in
`public/fonts/dm-sans-OFL.txt`.
