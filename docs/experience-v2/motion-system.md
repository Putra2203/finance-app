# Motion System Architecture

Motion is a centralized, physics-based product system built on `motion/react` (approved for installation in E1) and CSS transforms. No GSAP, Three.js, or Rive.

## 1. Centralized Spring & Timing Tokens

Located in `src/lib/motion/tokens.ts`:

| Token | Physics (`type: "spring"`) | Approximate Feel | Primary Usage |
| --- | --- | --- | --- |
| `springs.snap` | `stiffness: 520, damping: 38` | ~180 ms, no overshoot | Button press, toggles, chips, notification snap-back |
| `springs.smooth` | `stiffness: 220, damping: 27` | ~320 ms, calm settle | Bottom sheets open/close, view/tab transitions, arc menu |
| `springs.lively` | `stiffness: 260, damping: 18` | ~450 ms, ~6% overshoot | Wallet card stack drag release, shared-layout card expansion, initial card fan |
| `springs.gentle` | `stiffness: 90, damping: 20` | ~700 ms, unhurried | Animated financial value transitions |

**Durations (`durations`)**: `micro: 0.12`, `short: 0.2`, `med: 0.32`, `long: 0.56` (seconds; `120ms / 200ms / 320ms / 560ms`).  
**Easings (`easings`)**: `out: [0.2, 0.8, 0.2, 1]`, `inOut: [0.65, 0, 0.35, 1]`.

## 2. Core Interaction Primitives

1. **Press feedback (`Pressable`)**: Subtle `scale(0.97)` on tap with `springs.snap`.
2. **Wallet Card Stack (`WalletStack`)**:
   - Uses `useMotionValue` + `useSpring(springs.lively)` for smooth drag & flick momentum.
   - Axis-locked gesture detection with `6px` threshold so vertical page scrolling on mobile remains natural and unblocked.
   - Depth transform (`translate3d`, `scale`, `opacity`, `--dim`) applied strictly via compositor properties.
   - Full accessible alternatives: `‹` / `›` 44px buttons, wallet dot buttons, tap peeking card, and `ArrowUp/Down/Left/Right` + `Enter/Space`.
3. **Shared-Element Card Expansion**:
   - Uses Motion `layoutId={`wallet-card-${wallet.id}`}` within `<LayoutGroup>` (or measured FLIP transform fallback across route boundaries) to expand the active card into Wallet Detail.
4. **Wallet Clasp Arc Menu**:
   - Sinusoidal horizontal arc (`--x: round(40 * sin(j/6 * π))px`) with staggered `22ms` spring entrance from the clasp pill; instant dismissal on `Escape`, scrim click, or route navigation.
5. **Receipt-Strip Emergence**:
   - Paper receipt slides downward out of `.slit` (`translateY(-92%) → 0`, `560ms` ease-out) on wallet entry/switch, disabled when reduced motion is active or when cached content is merely re-rendered.
6. **Bottom Sheet (`BottomSheet`)**:
   - Spring open/close (`springs.smooth`), drag handle + header vertical drag-to-dismiss (`dy > 28%` height or `vy > 700px/s`), scrim opacity linked to drag offset, `visualViewport` keyboard lift, explicit `44×44` close button, `Escape` dismissal, focus trap + focus restoration, and dirty-form confirmation before discarding unsaved financial input.
7. **Animated Financial Values (`AnimatedMoney`)**:
   - Animates **only** from a previously known confirmed value to a newly confirmed value (`springs.gentle`).
   - **Never** counts up from `0` on initial load or unknown prior state.
   - **Never** animates when privacy mode is active (immediately renders `Rp••••••` without leaking intermediate digits).
   - Sets `aria-label` to the final formatted IDR string so screen readers never announce intermediate frames.
8. **Milestone Celebration**:
   - Triggered **only** by confirmed financial milestone crossings (persisted/tracked per milestone crossing ID so it never replays on reload).
   - Uses ≤36 compositor-only particles (WAAPI / Motion transforms) + metallic medal reveal; in reduced-motion mode, renders static medal + polite toast.

## 3. Reduced Motion, Backgrounding & CSP Safety

- Wrap protected app tree in `<MotionConfig reducedMotion="user">`.
- Under `prefers-reduced-motion: reduce`:
  - All springs snap to final target; shimmer sweeps stop (`animation: none`); pointer glow and parallax tilt disable; celebration particles omit; receipt slide-out and view travel disable.
  - All functional state changes, focus management, and status announcements remain intact.
- Pause nonessential ambient/shimmer animations on `document.visibilityState === "hidden"`.
- **CSP verification (E1 gate)**: Verify `motion/react` in production `next build && next start` against `src/proxy.ts`'s `style-src 'self' 'nonce-...'`. Motion's JS CSSOM `element.style` mutations are CSP-safe; avoid any runtime `<style>` tag injection without nonce.
