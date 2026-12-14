# Design Direction — Direction B: Neo Physical Wallet

Approved visual source of truth: [`design-exploration/B-SPEC.md`](../../design-exploration/B-SPEC.md), [`design-exploration/b-wallet/b.css`](../../design-exploration/b-wallet/b.css), [`design-exploration/shared/shared.css`](../../design-exploration/shared/shared.css). Direction A and Direction C are explicitly excluded.

## 1. Visual Identity & Restraint

- **Warm graphite & felt desk**: Deep warm charcoal desk (`#171513` → `#201c19`), subtle fractal noise texture, stitched leather perimeter seam (`1.5px dashed rgba(255,240,220,.07)`), and pointer-driven warm glow (disabled under reduced motion).
- **Physical wallet card stack**: Recessed felt pocket (`.mat`) with ISO/IEC 7810 ID-1 (`1.586`) cards sized in container query units (`cqw`), depth scaling, dimming (`--dim`), and spring-driven drag physics.
- **Wallet Clasp Dock**: Mobile stitched leather pill dock (`.dk-bar`) with sinusoidal 7-destination arc menu (`.dk-menu`) and contextual action pill; transforms to a `112px` left rail at `>= 800px` beside a `412px` persistent wallet desk pane.
- **Receipt-strip timeline**: Warm parchment paper (`#f1ebdd` → `#e8e0cf`) emerging from a recessed reader slit (`.slit`) with monospace timestamps, dashed date stamps, and dotted row dividers.
- **Colour discipline**: Warm pearl (`#efe9df`) is the primary accent. Green (`#86d6a3` on dark, `#1b6a40` on paper) is restricted to positive financial amounts and confirmed states—never the dominant brand color.

## 2. Exact Design Tokens

### Colour & Surface Tokens

| Token | Value | Role |
| --- | --- | --- |
| `--bg` | `#171513` | Primary warm graphite canvas |
| `--bg2` | `#211e1b` | Elevated desk tone |
| `--leather` | `#2b2622` | Leather pocket, clasp pill, secondary container |
| `--pearl` | `#efe9df` | Primary CTA fill, hero highlights, active indicators |
| `--ink` | `#f2ede5` | Primary text on dark surfaces |
| `--mute` | `#a79e93` | Secondary text, eyebrows, labels |
| `--line` | `rgba(255,240,220,.1)` | Hairline borders and dividers |
| `--ice` | `#9cc9e8` | Links, projection estimates, today indicator |
| `--lav` | `#b6a4ff` | Focus ring, switches, badges, milestone track |
| `--pos` | `#86d6a3` | Positive financial amounts on dark surfaces |
| `--warn` | `#f0b25a` | Budget warnings (≥85%), review badges |
| `--paper` | `#ece5d6` | Receipt strip and review ticket surface |
| `--pink` | `#2b2723` | Primary ink on receipt paper |
| `--ppos` | `#1b6a40` | Positive amounts and approved stamp on paper |
| `--sh-bg` | `#221f1c` | Bottom sheet surface (`#2a2521` → `#1d1a17`) |
| `--sh-scrim` | `rgba(8,6,4,.62)` | Bottom sheet backdrop |
| `--toast-bg` / `--toast-ink` | `#efe9df` / `#1b1816` | Toast surface and text |
| `--focus` | `#b6a4ff` | `:focus-visible` outline (`2px solid`) |
| `--err-line` / `--err-bg` | `rgba(255,160,130,.4)` / `rgba(255,160,130,.08)` | Component error surface on dark |

### Skeleton Tokens

| Token | Dark surface | Paper surface (`.paper`, `.rv`) |
| --- | --- | --- |
| `--sk-base` | `rgba(255,232,200,.085)` | `rgba(70,48,24,.12)` |
| `--sk-hi` | `rgba(255,222,180,.22)` | `rgba(255,255,255,.65)` |
| `--sk-angle` | `112deg` | `112deg` |
| `--sk-dur` | `2.8s` | `2.8s` |
| `--sk-r` | `9px` | `9px` |

### Typography

- **Display / Editorial Serif (`--serif`)**: `Instrument Serif` (self-hosted via `next/font/google` to satisfy `font-src 'self'` CSP), weight `400`, tracking `-0.01em`. Used for page headers (`38–40px`), hero net worth (`46px`), daily allowance (`34–42px`), card titles, and sheet headers (`28px`).
- **Interface Sans (`--sans`)**: `Geist` (already bundled via `geist/font/sans`), body `14–15px`, eyebrows `11px` uppercase `0.14em` tracking weight `600`, buttons `14px` weight `600`.
- **Receipt Monospace (`--mono`)**: `ui-monospace, "SF Mono", Menlo, monospace` for receipt date stamps (`11px` uppercase `0.12em`) and row timestamps (`12px`).
- **Tabular numerals**: `font-variant-numeric: tabular-nums` on every monetary amount, percentage, and countdown.

## 3. Wallet Card Variants & Compliance

Seven approved visual variants plus one graceful default (`neutral` graphite-leather) for unmapped wallets:

| Variant | Class | Visual Treatment |
| --- | --- | --- |
| BCA Paspor Blue | `.wc-blue` | Deep sapphire gradient, radial wave, decorative chip, NFC waves |
| BCA Paspor Gold | `.wc-gold` | Warm brushed gold, dark bronze ink, decorative chip, NFC waves |
| BCA Paspor Platinum | `.wc-platinum` | Brushed silver-platinum diagonal grain, slate ink, decorative chip |
| ShopeePay | `.wc-shopeepay` | Coral-orange gradient, stylized bag mark, QR mark (no chip) |
| Cash | `.wc-cash` | Banknote parchment, guilloché pattern, security band, seal |
| Emergency Fund / Protected Savings | `.wc-savings` | Matte graphite vault, lavender hairline rings, lock icon |
| Mutual Funds / Investment | `.wc-invest` | Deep navy, restrained conic iridescent foil edge, sparkline |
| Default / Liability | `.wc-default` / `.wc-liability` | Warm stitched graphite card (distinct muted rose/amber edge for liabilities) |

**Compliance**: Original art only. No real card numbers, CVV, PIN, expiry dates, or official bank logos. Non-affiliation disclaimer must appear in Settings.

## 4. English-Only Interface & Formatting Standard

- **Language**: 100% natural English UI copy. Preserve original bank names, merchant names, user-entered descriptions/notes, and imported Gmail text.
- **Currency (IDR)**: Exact `BigInt`-safe integer formatting using dot grouping and **no space** after `Rp`: `Rp6.500.000`, `−Rp42.500`, `+Rp14.500.000`. Compact form: `Rp2.8M`, `Rp300K`, `Rp100M` (always paired with accessible full-value text via `aria-label` or `title`).
- **Dates & Time**: `14 Dec 2026` (`en-GB`, `Asia/Jakarta` / WIB), 24-hour time (`08:12 WIB`).
- **Percentages**: Dot decimal separator (`76.9%`).
