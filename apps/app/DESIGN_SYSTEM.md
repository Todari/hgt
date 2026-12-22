# HGT design system

HGT introduces one person at a time through shared interests. Start with the
school check, explain what gets shared and show one next action. The layout
follows the Forcletter iOS conventions for typography, spacing, cards and
navigation. The coral mark and the Korean copy belong to HGT.

## Shared assets

- [brand.css](../../packages/ui/src/brand.css) supplies the local Plus Jakarta
  Sans and SUIT variable fonts and the background wash for the app and landing
  page. Both apps serve the font licenses under `/fonts/OFL.txt`.
- [brand.tsx](../../packages/ui/src/brand.tsx) contains the chat-and-heart mark
  and support address. Use the H icon for the app launcher and favicon.
- [panda.config.ts](panda.config.ts) defines the app tokens. Run
  `pnpm --filter app prepare` after editing tokens. Use `/design-system` to
  inspect controls. Leave the generated `styled-system` directory alone.

| Role | App token | Color |
| --- | --- | --- |
| Brand, selected switch and progress | `primary.500` | `#FF4F3F` |
| Primary action and outgoing messages with white text | `primary.600` | `#D93629` |
| Accent text and focus | `primary.700` | `#B9261C` |
| Secondary controls | `primary.50` | `#FFF0EC` |
| Headings | `ink.950` | `#0F172A` |
| Secondary text | `ink.500` | `#56657A` |
| Paper, card | `surface.paper`, `surface.card` | `#FFF8F5`, `#FFFFFF` |

## Screen patterns

- Use the coral, pink and apricot wash behind white content cards with a
  20 px radius, 16 px padding and a soft shadow. Translucent surfaces are for
  floating navigation, sheets and the chat composer. Use a solid fill for
  forms, message bubbles and selected chips.
- Keep the reading column at most 480 px wide. Use 16 px screen gutters,
  12 px gaps, a 48 px primary button with 12 px corners and at least 44 px for
  icon targets. Inputs use 16 px text to avoid iOS zoom.
- Use [ScreenHeader](src/components/ui/ScreenHeader.tsx) for a centered title
  and independent side controls. [AppShell](src/components/shell/AppShell.tsx)
  reserves room for navigation on home, conversations and settings.
  [WizardChrome](src/components/onboarding/WizardChrome.tsx) shows the current
  step and keeps the next action within reach.
- Keep the profile photo-free. Show self keywords grouped by category.
  Distinguish shared interests with a heart and a label. Keep ideal keywords
  private. Separate an unfinished profile, a paused account, a pending round
  and a completed round without a match.
- Use Korean labels with `word-break: keep-all`. Describe what a button does.
  Give the cause and a recovery action on error. Keep sensitive consent
  optional and explain how withdrawing it changes the profile.

## Mobile checks

`body` owns safe-area padding. Use `--hgt-page-height` for full-height screens.
Inset fixed controls on both sides. The native iOS tab bar can appear on the
right. Keep the chat header, input and sheet inside the usable width.
Use the web tab bar on Android and in browsers. Honor reduced motion and
preserve visible focus, keyboard navigation and accessible names.

Verify 320 px and 390 px web layouts, a large phone, a folded and unfolded
screen, Android light surfaces with dark system settings, and a physical
keyboard transition. Check [CAPACITOR.md](CAPACITOR.md) for native details.
