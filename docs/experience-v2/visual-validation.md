# Visual Validation & Device Verification Plan

## 1. Viewport Matrix

Every completed UI milestone (E2–E8) must be visually inspected against `design-exploration/b-wallet/` using sanitized test data across all 6 required viewports:

| Viewport | Width × Height | Target Class | Key Layout Checks |
| --- | --- | --- | --- |
| Narrow mobile | `320 × 568` | Smallest supported phone | No horizontal overflow, readable serif hero, 44px clasp buttons |
| iPhone 12 (Primary) | `390 × 844` | Primary physical target (Safari + standalone PWA) | Exact Direction B proportions, card stack peek, clasp arc clearance, receipt strip |
| Large mobile | `430 × 932` | Pro Max phones | Balanced padding, card scaling via `cqw` |
| Tablet portrait | `768 × 1024` | Just below desktop breakpoint | Mobile clasp layout remains crisp without stretched cards |
| Desktop breakpoint | `800 × 740` | Exact `800px` 3-column switch | `112px` rail + clamped desk pane + content pane; zero overflow |
| Desktop wide | `1440 × 900` | Standard desktop | `112px` rail + `412px` persistent wallet desk + `760px` max content |

## 2. E0 Baseline Capture Status

- **Reference prototype inspected**: Source code and exact CSS/JS specifications of `design-exploration/b-wallet/` (`index.html`, `b.css`, `b.js`) and `design-exploration/shared/` (`shared.css`, `shared.js`) plus `design-exploration/B-SPEC.md` were fully audited in E0.
- **Browser screenshot capture note**: Local `next build` / local dev server loopback (`127.0.0.1`) is blocked inside the sandboxed CLI runner (`connect EPERM 127.0.0.1`), so live Chromium baseline screenshots of the running Next.js app and `b-wallet` prototype could not be captured inside this E0 tool run.
- **Action before E2 visual sign-off**: Capture the E0 legacy baseline screenshots and Direction B reference screenshots in a local Chromium/Playwright session outside the loopback restriction (using isolated synthetic test data) so before/after visual comparisons are archived per milestone.

## 3. Milestone Visual Inspection Checklist

For each milestone screenshot set, visually verify:
1. Background desk warmth (`#171513`), stitched seam subtlety, and absence of legacy emerald-green dominance.
2. Typography hierarchy (Instrument Serif display vs. Geist UI vs. monospace receipt timestamps) and `tabular-nums` alignment.
3. Physical wallet card proportions (`1.586`), chip/art alignment, felt pocket depth, and contrast on light-material cards (Gold, Platinum, Cash).
4. Receipt paper contrast (`#2b2723` / `#1b6a40` on `#ece5d6`), date stamps, and review ticket badges.
5. Skeleton vs. loaded screenshot overlay: confirm identical heights and positions (**0px shift**).

## 4. Physical iPhone 12 Owner Checklist (Required for E8)

Do **not** mark passed without direct owner confirmation on a physical iPhone 12:
- [ ] Standalone PWA launches cleanly from Home Screen (no broken manifest/icon/start URL).
- [ ] Safe-area top/bottom insets and `100dvh` hold steady across portrait, landscape, and Safari URL bar transitions.
- [ ] Wallet card stack drag physics feel responsive without blocking vertical page scroll.
- [ ] Wallet Clasp Dock tap, long-press, swipe-up arc menu, and contextual action feel natural with one thumb.
- [ ] Financial bottom sheets lift cleanly above the iOS on-screen keyboard (`visualViewport`) and dismiss smoothly.
- [ ] Skeleton-to-loaded transitions show no jump, flash of `Rp0`, or shimmer jank.
- [ ] iOS "Reduce Motion" disables travel, shimmer, parallax, and confetti while keeping all actions working.
- [ ] Web Push notification tap opens the authenticated destination cleanly.
- [ ] Service Worker update banner prompts reload safely; offline mode conceals private data.
- [ ] Overall perceived responsiveness meets 60fps-class tactile feel.
