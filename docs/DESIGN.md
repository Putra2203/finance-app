# Compound design specification

## Approved reference

The HTML prototype in [reference/design](../reference/design/) is the primary visual and interaction reference. [index.html](../reference/design/index.html) loads [style.css](../reference/design/style.css) and [core.js](../reference/design/core.js). [views1.js](../reference/design/views1.js) covers the shell, Home and Activity. [views2.js](../reference/design/views2.js) covers Plan, Wealth and Assistant. [views3.js](../reference/design/views3.js) covers onboarding, settings, notifications and actions. The directory contains source files and no supplied screenshot files. Visual inspection used temporary Chromium screenshots at 390 × 844 and 360 × 800 mobile sizes and 1440 × 980 desktop, including dark mode and modal states. Installed iPhone behavior remains an M5 device check.

Preserve the reference files and the approved visual hierarchy, page composition, navigation and interaction patterns. Build production components using the established app stack and real contracts. Product and financial rules govern behavior. Apply the minimum UI changes listed below and obtain owner approval before any redesign.

## Design tokens

CSS names are from the prototype. Use the same semantic roles across light, dark and system appearance.

| Role | Token | Light | Dark |
| --- | --- | --- | --- |
| Canvas | `--bg` | `#F2F4EF` | `#080C0A` |
| Cards and inputs | `--card` | `#FFFFFF` | `#111714` |
| Inset tiles, tracks, secondary controls | `--card2` | `#EAEEE7` | `#18201C` |
| Primary text | `--ink` | `#0C1410` | `#ECF2ED` |
| Secondary text and captions | `--mute` | `#5A675F` | `#8E9F96` |
| Divider and outline | `--line` | `#E0E5DC` | `#222C27` |
| Primary controls, navigation, progress | `--brand` | `#0B5D45` | `#36CB91` |
| Positive | `--pos` | `#0B8457` | `#4CD99A` |
| Negative or destructive | `--neg` | `#BE3A2A` | `#FF7D6C` |
| Warning | `--warn` | `#A86400` | `#F2B544` |
| Info and imported source | `--info` | `#2361A6` | `#7BB2EE` |
| Expense chart series | `--exp` | `#D9773F` | `#F09A6B` |

- The constant emeralds are `--slab #0B3D2E` and `--slab2 #0F4A38`, with `--lime #C8F26A` for the rising-mark logo, positive hero delta, and lime action variant. The balance hero uses a top-right radial gradient from `#14614A` through `#0B3D2E` to `#082E22`, faint lime rings, white amounts and `#A9C9B9` labels. Its inset tiles use translucent white fills and borders. Primary buttons use white foreground in light mode and `#04140D` in dark mode.
- Category accents pair a line icon with a tinted square. Food `#E07A3F`, groceries `#2F9E5B`, transport `#2F7FD1`, shopping `#C2508A`, entertainment `#8B5CF6`, healthcare `#D94B4B`, other `#7A8580`, rent `#56688F`, utilities `#C9952B`, subscriptions `#6D6AE8`, installments `#A1584A`, income `#0B8457`, transfer and adjustment `#6B7A72`. Treat these as reusable accents for configurable categories.
- Allocation chart colors are money market `#2F9E77`, bonds `#2F7FD1`, index funds `#8B5CF6` and gold `#C9952B`. Projection uses info blue for conservative, brand green for moderate, violet `#8B5CF6` for optimistic, muted dashed for zero return, and dashed warning amber for the target. Use labels, signs and line styles alongside color.

### Typography

Geist with system sans fallback and tabular numerals throughout. The source loads weights 400, 500, 600 and 700 and requests intermediate weights such as 550, 620 and 650 in CSS. Keep the compact numerical hierarchy and use local assets or a supported font delivery method.

| Role | Prototype value |
| --- | --- |
| Body and controls | 16px / 1.5 body. Inputs 16px. Buttons 15px / 600, compact 14px. |
| Large page title | 30px / 1.1 / 650, −0.02em tracking. 26px at ≤380px. Welcome hero title is 40px. |
| Card and sheet headings | 16px / 600 card heading, 20px / 650 section or sheet title. Detail page bar uses 17px. |
| Primary amount | `clamp(30px, 8.5vw, 42px)` / 1.05 / 650, −0.03em tracking. |
| Secondary amounts | 24px / 650. Daily allowance 30px, major amount field 28px, inset values 17px / 620. |
| Rows and supporting text | Row title 15px / 560, secondary text 13–14px, pills 12px / 600, mobile navigation and chart ticks 11px. |

Default to Bahasa Indonesia and localized IDR and dates in production. The artifact uses English UI and Indonesian-style amounts such as `Rp1.234.567`. Use compact `rb` and `jt` labels where space is tight and full values in detail/readouts. Keep exact monetary values accessible and avoid clipped figures at narrow widths.

### Spacing, shape and elevation

| Element | Prototype value |
| --- | --- |
| Page and card grid | Mobile gutter 16px, desktop gutter 32px. Sections 14px apart, tile grid 10px, button and chip rows 8px, field label gap 6px. |
| Cards, tiles and hero | Card padding 16px and radius 20px. Tile padding 12px and radius 14px. Hero padding 18px with 16px bottom and radius 24px. |
| Controls | Standard button ≥44px high, radius 14px. Compact buttons and chips ≥36px, chips fully rounded. Fields ≥48px with 13px radius. Icon buttons 44px square, category icon well 40px with 13px radius. |
| Lists and progress | Rows ≥52px, transactions ≥58px, gaps 12px and 1px divider. Progress tracks 8px high with 4px radius. Allowance ring 86px with 9px stroke. |
| Elevation | Subtle outlines and card shadow `0 1px 2px rgba(8,30,20,.05), 0 8px 28px -14px rgba(8,30,20,.18)`. Hero and floating controls use stronger shadows. Sticky bars use translucent surfaces and blur. |

## Shell and responsive behavior

- Mobile uses a sticky date and large-title header. Home has a personalized greeting, while other destinations use their title. Header controls are a bell with unread badge, initials avatar and settings gear. Destination subtabs sit under the title in a rounded scrollable segmented track with a raised active surface.
- The fixed mobile bottom bar uses outline icons, text and an accent pip for the active destination. Order is Home, Activity, Plan, Wealth, Assistant. Respect `viewport-fit=cover`, dynamic viewport height and top/bottom safe-area insets. Reserve `84px + safe area` under the main content. Place Activity’s floating Add button above the bar and keep the Assistant composer clear of navigation and keyboard.
- At **960px and wider**, replace the bottom bar with a fixed 232px left rail with wordmark and shaded active row. Constrain main content to 1120px and use two columns where `.cols` is present, with designated full-width cards. Secondary pages open beside the rail. Move the composer to the bottom of the content area and the floating Add button to the lower right.
- Below **960px**, use a single card column while retaining internal two- and three-tile metric grids. At **600px and wider**, place the 220px allocation chart beside its legend. At **380px and narrower**, use three category tiles per row instead of four, two detail actions per row instead of three, and the smaller page title. Keep overflow local to chip/segment strips and scrollable content. Check target sizes, right-aligned amounts, translated labels, and safe areas on the target iPhone.

## Page layouts and navigation

Names below follow the reference for identification. Expose destinations and actions as their milestone ships. Keep deep links stable and require a session for private views.

| Destination | Layout in reading order and primary interactions |
| --- | --- |
| Home | Emerald net-worth hero with delta pill, privacy toggle and spendable/protected links to Wallets. Separate allowance card has a payday ring and spending progress and opens Budget. Then four quick actions, main goal, cycle metrics, alerts, paired cash-flow bars, weekly insight and recent activity. Quick actions are Add, Transfer, Sync and Afford it. Alerts, charts and rows link to their corresponding details. |
| Activity → Transactions | Search, filter and sort controls, date chips, removable active filters, count and in/out totals, then date-grouped rows and floating Add. Date sort groups rows. Amount sort uses a flat list. Rows show category icon, merchant, wallet, signed amount, time, provenance and review state. Transaction detail and entry use sheets. |
| Activity → Wallets / Sync | Wallets starts with an aggregate emerald card, Add wallet and Transfer, followed by wallet cards with type, balance and recent activity. Open a wallet detail page for management and history. Sync starts with connection/status and last/next-run tiles, manual sync and reconnect, then review queue and run log. Open run or review details in sheets. |
| Plan → Budget / Payday | Budget leads with remaining headroom and progress against pace, then cycle controls, cumulative spend versus pace and category limits. Payday leads with an emerald payday/income summary, income and bonus inputs, allocation rows with linked currency/percentage controls, available-to-allocate summary, and template and confirmation actions. |
| Plan → Bills / Can I afford it? | Bills shows commitments, due-before-payday and debt tiles, upcoming payments, category chips, paid records and calendar access. Use row controls for reminder and payment actions. Affordability pairs a named purchase form with a tinted status/result card, post-purchase money, allowance, goal and opportunity-cost tiles, and wishlist actions. |
| Wealth → Overview / Goals | Overview has a net-worth hero with asset/liability subtotals, a 6M/1Y growth chart, historical metrics and wealth distribution. Goals uses cards with current/target, progress, contribution rate, next milestone and estimated date. Detail shows a funding ring, projected progress, milestone states and contribution history. |
| Wealth → Portfolio / Projection | Portfolio starts with actual value, invested capital and cash, followed by return tiles, interactive allocation donut and legend, holdings, and activity history. Holding detail and recording actions use page/sheet patterns. Projection starts with a clearly estimated value, target date, contributions and growth. Follow with multi-series comparison, zero-return tiles, assumptions and scenario actions. |
| Assistant → Chat / Insights | Chat starts with scrollable financial-context tiles, New chat and History, then question suggestions or alternating bubbles and a fixed composer. Reply actions link to relevant screens. Insights uses weekly comparison bars, category spending and an on-demand monthly review with copy/open actions. |
| Header → Notifications / Profile / Settings | Notification list has category chips, unread dots, individual and bulk read actions, preferences and lock-screen preview. Select a notification to open its target. Avatar opens a profile sheet. Settings opens a detail page with grouped preference rows, System/Light/Dark segment, privacy, integrations and account actions. |
| Onboarding | Full-screen flow, segmented progress, back arrow and safe-area footer. Reference order is welcome, income, budget, opening balances, goals, optional Gmail, optional push, summary. Keep this composition as steps become available. Gate real setup behind owner sign-in and save validated progress between steps. |

## Component and interaction patterns

- **Cards and rows** Use one dominant amount, quiet supporting labels and small tinted tiles. Place icons and identity on the left, values and status on the right. Use chevrons for drill-in, muted treatments for transfers, and text plus icon for pending or warning states. Keep the visual distinction between primary, neutral, outline and destructive actions.
- **Sheets, pages and dialogs** Mobile sheets slide in above a 42% dark scrim, with a 24px top radius, 92dvh maximum height, handle, title, explicit close button, scrollable body and fixed action footer within the sheet. The prototype implements close, scrim and Escape dismissal. The handle is visual. Desktop sheets center at 520px wide and hide the handle. Detail pages slide from the right with centered title and Back. Confirm destructive actions in a compact centered dialog. Use semantic controls, focus containment/return and keyboard dismissal.
- **Forms and filters** Preserve the large `Rp` field, inline errors, source/destination selectors, tappable icon grid, native date/time inputs, segmented choices and switches. Transfer selection reveals the destination and keeps the entered fields. Keep drafts during validation and network errors. Filter chips update Activity, can be removed individually, and support clearing the empty state.
- **Charts and progress** Preserve chart header, legend, selected-period readout, muted grid and emphasized selection. Touch/pointer selects a point, and Left/Right selects periods by keyboard. The portfolio donut can focus a slice via chart or legend. Provide readable text equivalents and disable sensitive readouts when masked.
- **Feedback** Keep skeleton/spinner, quiet empty states, tinted status cards, inset alerts, bottom toasts and top banners. Show pending while a real operation runs, then display its confirmed outcome and recovery action if needed. Use the source motion ranges of roughly 150–320ms for controls, page and sheet transitions and honor reduced motion. Show unavailable, stale, permission-denied and offline states with these existing components.

## Production adjustments

The reference's frozen date, seeded balances and histories, `localStorage` financial state, simulated Gmail/push, scripted chat and client arithmetic are fixture behavior. Use production authentication and server contracts, keeping sample values and demo controls out of live finance views. Refer to [architecture](ARCHITECTURE.md#financial-rules), [API contracts](API_CONTRACTS.md) and [security](SECURITY.md).

| Area | Required UI adjustment |
| --- | --- |
| Home and Budget | Keep the hero and allowance card positions. Show investment value, liabilities and explainable health using existing tiles/alerts. Distinguish spendable cash, protected savings and post-reservation headroom. Derive cycle and payday dates from settings. Replace the prototype's budget-only explanation with the approved cash, obligation and cycle rule. Report overspend without a negative spending allowance, and show an unavailable saving rate when income is zero. |
| Activity and onboarding | Expose refund, fee, adjustment and liability scenarios in the existing entry/detail patterns. Show transfer endpoints and separate fees. Keep opening dates and wallet amounts explicit. Show observed balance, expected balance, discrepancy and optional adjustment in reconciliation. Present correction/reversal with confirmation and history. Disable archive with a reason when a wallet has a balance or live posting links. |
| Gmail | Replace mock runs and the hourly clock with real sync state and configurable five-minute default. Describe OAuth as read-only mailbox permission with application-side filtering. Initial providers are BCA and ShopeePay. Replace demo snippets and forced-expense imports with safe provenance, retry/review actions and confirmed classification, deduplication and transfer matching. Keep manual entry available. |
| Payday, bills and purchase checks | Label a proposal or confirmed plan distinctly from recorded movements. Show a separate actual-transfer recording action. Match or record the bill payment once and show principal and interest separately where applicable. Use the product's four results in the same card pattern: Affordable, Consider Carefully, Budget Risk and Not Affordable. Show assumptions and dated obligations and avoid promising future inflows. |
| Goals, investments and projection | Label funded-wallet progress and aggregate goal scope, including whether emergency funds are included. Use the configured product thresholds rather than extra fixture milestones. Show valuation date/freshness and a clear carrying-value fallback. Keep actual and projected values distinct and show the approved contribution timing, effective monthly return, fees, taxes and inflation assumptions in the Projection card. |
| Assistant | Keep Chat and Insights layouts and replace the mock badge with the real response mode when the distinction matters. Use deterministic personal facts and local responses. Optional Gemini explanations use the approved non-personal scenario boundary. Reply links navigate without financial mutations. |
| Auth, privacy, PWA and data rights | Reuse form/sheet styles for owner login, recovery and online/offline states. Only advertise supported security features. Mask data in screens, chart readouts and notifications when privacy applies. Request iOS push from a user tap in the installed Home Screen app and use generic lock-screen content by default. Use authenticated export/deletion flows instead of demo-state export or reset. Show due dates and quiet-hour settings from configured policy. |
