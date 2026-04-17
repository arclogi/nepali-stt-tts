# ArcLogi Gunj Design System

## Theme

Gunj uses an IBM Carbon-inspired enterprise AI console theme. The product is a Nepali ASR/TTS and MLOps platform, so the interface should feel precise, operational, trustworthy, and data-ready rather than decorative or playful.

The visual language is flat, structured, and token-driven:

- White and gray surfaces create hierarchy through background layering.
- A single blue accent drives links, primary actions, focus states, and active navigation.
- Dark gray console surfaces are reserved for logs, telemetry, runtime output, and security states.
- Buttons, inputs, cards, and tiles are mostly rectangular with `0px` radius.
- Shadows are avoided on cards and tiles; overlapping elements like menus and dialogs may use a restrained shadow.
- Spacing follows an 8px rhythm.

## Color Tokens

Use Carbon-style token names in CSS. The active product accent is IBM Blue 60.

| Token | Value | Use |
| --- | --- | --- |
| `--cds-background` | `#ffffff` | Main page background |
| `--cds-layer-01` | `#f4f4f4` | Cards, tiles, form fields, alternate sections |
| `--cds-layer-02` | `#e0e0e0` | Nested surfaces, dividers, secondary panels |
| `--cds-layer-hover` | `#e8e8e8` | Hover state on gray surfaces |
| `--cds-text-primary` | `#161616` | Headings and primary text |
| `--cds-text-secondary` | `#525252` | Body/supporting text |
| `--cds-text-placeholder` | `#6f6f6f` | Placeholder and muted labels |
| `--cds-border-subtle` | `#e0e0e0` | Card/section dividers |
| `--cds-border-strong` | `#c6c6c6` | Input and table boundaries |
| `--cds-button-primary` | `#0f62fe` | Primary CTA |
| `--cds-button-primary-hover` | `#0353e9` | Primary CTA hover |
| `--cds-button-primary-active` | `#002d9c` | Primary CTA active |
| `--cds-link-primary` | `#0f62fe` | Links and active state |
| `--cds-focus` | `#0f62fe` | Focus outline |
| `--cds-support-error` | `#da1e28` | Error/destructive states |
| `--cds-support-success` | `#24a148` | Success/active states |
| `--cds-support-warning` | `#f1c21b` | Warning states |
| `--cds-dark` | `#161616` | Masthead, console backgrounds |
| `--cds-dark-layer-01` | `#262626` | Dark panels |
| `--cds-dark-layer-02` | `#393939` | Dark nested panels |

## Typography

Primary font: `IBM Plex Sans`, falling back to `Helvetica Neue`, `Arial`, and system sans-serif.

Monospace font: `IBM Plex Mono`, falling back to `Menlo`, `Courier`, and system monospace.

Use three weights:

- `300` for display headings at `42px+`.
- `400` for body text.
- `600` for UI emphasis and labels.

Avoid `700+` weights for the core UI. Display text should not use negative tracking. Small labels and metadata may use light positive tracking.

## Components

### Buttons

Primary buttons:

- Background: `--cds-button-primary`
- Hover: `--cds-button-primary-hover`
- Text: white
- Height: `48px`
- Radius: `0`
- Padding: `14px 63px 14px 15px` when using a trailing icon

Secondary buttons use `#393939` with white text. Ghost buttons are transparent blue text with a gray hover background.

### Cards And Tiles

Cards are flat tiles:

- Background: `--cds-layer-01`
- Radius: `0`
- Border: none or `1px solid --cds-border-subtle`
- Shadow: none
- Padding: `16px`, `24px`, or `32px`

Clickable tiles shift from `--cds-layer-01` to `--cds-layer-hover` on hover.

### Inputs

Inputs use the Carbon field style:

- Background: `--cds-layer-01`
- Radius: `0`
- No full outline by default
- Bottom border: `2px solid transparent`
- Focus bottom border: `2px solid --cds-focus`
- Height: `40px` compact, `48px` default

### Navigation

Navigation is a dark masthead:

- Background: `--cds-dark`
- Height: `48px` minimum
- Links: gray text, white on hover/active
- Active link: blue or white bottom indicator

### Operational Zones

Use dark surfaces for:

- System logs
- Training telemetry
- Audio runtime output
- Restricted/security states

Do not turn the whole product into a dark app. Gunj is light-first with purposeful dark operational zones.

## Layout

- Use an 8px grid.
- Use full-width white and gray bands instead of floating card sections.
- Keep pages dense and scannable, especially admin and MLOps views.
- Prefer 16px and 32px gutters.
- Mobile stacks to one column with 16px page padding.

## Do

- Use `--cds-*` tokens for semantic color.
- Keep one primary accent color.
- Use gray layering for depth.
- Use rectangular controls.
- Keep labels, tables, forms, logs, and metrics compact.
- Reserve motion for subtle state changes.

## Don't

- Do not use gradient backgrounds for sections.
- Do not use decorative glowing orbs.
- Do not use heavy shadows on cards.
- Do not use rounded card containers as the default.
- Do not use multiple competing accent hues for core UI.
- Do not use bold/black font weights for the main system.
