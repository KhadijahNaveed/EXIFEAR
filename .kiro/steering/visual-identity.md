# Haunted UI and Design System

Usability and clarity come first. Atmosphere must never hide, mask, or reduce the legibility of content or controls.

## Color Palette
All colors are defined as CSS custom properties in `src/styles/theme.css`. Use these tokens everywhere — never hardcode hex values in component files.

| Token | Value | Usage |
|---|---|---|
| `--color-bg` | `#0a0a0a` | Page background |
| `--color-surface` | `#111111` | Cards, panels |
| `--color-surface-raised` | `#1a1a1a` | Elevated surfaces |
| `--color-accent-red` | `#cc2200` | GPS eye glow, danger states |
| `--color-accent-green` | `#1a3a1a` | Dark green atmosphere |
| `--color-accent-purple` | `#2d1f3d` | Desaturated purple |
| `--color-text-primary` | `#d4d4d4` | Body text |
| `--color-text-secondary` | `#9a9a9a` | Secondary text that must stay readable (subtitles, descriptions, hints). Meets 4.5:1 on `--color-bg`. |
| `--color-text-dim` | `#666666` | Disabled or unavailable states only. Fails 4.5:1, so never use it for text the user needs to read. |
| `--color-glow-red` | `rgba(204, 34, 0, 0.6)` | Box-shadow glow on GPS photos and the landing Ghost Eye |
| `--color-glow-dim` | `rgba(80, 80, 80, 0.3)` | Box-shadow glow on no-GPS photos |

## Typography
- Headings: `'Creepster'`, fallback `serif`.
- Body: `'Inter'`, `system-ui`, `sans-serif`.
- Monospace (coordinates, metadata values): `'JetBrains Mono'`, `monospace`.
- Fonts are bundled with the app through the `@fontsource/creepster`, `@fontsource/inter` and `@fontsource/jetbrains-mono` packages, imported in `src/main.tsx`. Never load fonts from Google Fonts or any other remote host, and never add a remote `@import url(...)` to any stylesheet.
- Base font size: `16px`. Scale: 0.75rem / 0.875rem / 1rem / 1.25rem / 1.5rem / 2rem / 3rem.

## Ghost Eye
- Photo with GPS data → red glowing eye: `box-shadow: 0 0 12px 4px var(--color-glow-red)`, red iris SVG.
- Photo without GPS data → dimmed eye: opacity `0.30`, no glow.
- Landing Ghost Eye (`<GhostEye tracking>` in the Hero): large red-iris SVG with a soft `--color-glow-red` glow. It is decorative only: `aria-hidden="true"`, not focusable, never placed over text or controls.
- Pupil tracking: only with a fine pointer and no reduced motion; maximum pupil offset 8 px (`EYE_PUPIL_MAX_OFFSET_PX`); updated through `requestAnimationFrame`.
- Optional idle blink: at most once every 6 s, finishing within 300 ms.
- Never use emoji as a substitute for the SVG eye graphic.

## Fog Effect
- Rendered on `<ParticleCanvas>` using Canvas 2D (not CSS backdrop-filter blur). The canvas is fixed behind the whole Landing_Page with `pointer-events: none`.
- Three layers drift continuously at different speeds to create depth. Each puff is a soft radial gradient, not a hard-edged ellipse.

| Layer | Puffs | Size (w × h px) | Opacity | Upward speed (px per 16.7 ms) |
|---|---|---|---|---|
| Far | 20 | 220–360 × 90–150 | 0.025–0.04, faint purple or green tint | 0.05–0.12 |
| Mid | 16 | 140–260 × 60–110 | 0.04–0.06, white | 0.12–0.25 |
| Near | 10 | 90–180 × 40–80 | 0.05–0.08, white | 0.25–0.40 |

- Each puff sways sideways on a slow sine wave (±0.10 to ±0.20 px per frame). Puffs wrap to the bottom when they leave the top.
- Max 60 puffs at once; halve the counts below 768 px. Movement is scaled by frame delta. The loop pauses while the tab is hidden.
- The fog must never reduce text contrast below 4.5:1.
- When `prefers-reduced-motion: reduce` is active, draw a single static frame and do not start the loop.

## No Pointer-Based Masking
- No overlay, mask, gradient, or effect may hide, darken, or reveal content based on pointer position. All content is visible without pointer interaction.
- The flashlight cursor effect has been removed and must not be reintroduced.

## Animation Rules
- All CSS transitions use `var(--transition-fast, 150ms ease)` or `var(--transition-slow, 400ms ease)`.
- Keyframe animations that move elements more than 2 px must be wrapped in `@media (prefers-reduced-motion: no-preference)`.
- No element may flash more than three times in any one-second period.
- Landing title: red `text-shadow` glow; opacity-only flicker on an irregular 6 s cycle with no more than two dips per second; turned off under reduced motion.
- Scroll reveal: content is visible by default. Elements are hidden only while they carry `data-reveal="pending"`, which is set by `useReveal` when `IntersectionObserver` exists and reduced motion is off. Reveal is opacity plus at most 12 px upward movement over `--transition-slow`; Leak Demo rows reveal 150 ms apart.
- Ghost character animation: continuous idle float (3 s sinusoidal vertical, ≤ 8 px displacement). Eye-closing animation plays on clean completion and must finish within 1200 ms.
- Story text reveal: character-by-character typewriter at 30 ms per character. Ghost animation pauses within 1 s of reveal completion.

## Screen-Level Rules
- Landing_Page (entry screen, `/`): fog background plus five sections in this order:
  1. **Hero**: Ghost Eye, "EXIFEAR" title, headline, one-sentence description, Pick Photos and Try Sample Photos, one-line trust statement, scroll cue. Both buttons must be visible without scrolling at 375 × 667 and 1280 × 720.
  2. **Leak Demo**: one sample photo with GPS, time, camera make, model and direction plus one example inference. Every value has a visible "Demo Data" badge.
  3. **How It Works**: three numbered steps (The Ghost Speaks, The Map, Blind the Ghost).
  4. **Trust**: local processing, the Google Maps disclosure, and the cleaning caveat.
  5. **Final CTA**: Pick Photos, Try Sample Photos, a Prevention Guide link and a footer.
- Content max width on the Landing_Page: 960 px. No horizontal scroll at 375 px.
- Navigation (SideNav, BottomNav) is hidden while no photos are loaded. MuteToggle is always visible.
- Ghost Speaks screen: dark vignette overlay, story text centered, photo eye-grid below.
- Map screen: map fills remaining height; Google Maps notice modal appears before the map loads.
- Blind Ghost screen: ghost eye-closing animation after all selected photos are cleaned; background desaturates to grey scale (CSS `filter: grayscale(1)` transition over 800 ms) to signal "calm state."
- All cards and panels use `border: 1px solid rgba(255,255,255,0.08)` and `border-radius: var(--radius-md, 8px)`.
- Minimum touch target size: 44 × 44 px. Applied via `.touch-target` utility class.