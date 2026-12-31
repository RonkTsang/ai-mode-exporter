# Settings UI

Share the same settings content hierarchy inside both containers, while tailoring navigation and framing chrome to each container's size. Measurements assume a 16px root font.

## Shared content

| Element | Chakra styling | Purpose |
| --- | --- | --- |
| Section title | md heading | Identify the task |
| Field labels and explanations | sm, muted color for explanations | Explain each control and its scope |
| Text entry | muted surface, lg radius, visible inset focus ring | Show editable areas without nested borders |
| Footer | xs text, top divider | Separate reset and save errors from editing |

Use 24px between sections, 12px between a section introduction and its controls, and 8px between a field label and its input. Align section titles, labels, and fields on one left edge.

Apply horizontal padding inside the scrollable settings body and footer via `--settings-gutter` so keyboard focus rings on switches and checkboxes are not clipped and scrollbars sit against the container edge.

Keep export actions visible as a separate group shared by both text positions. Show examples only as placeholders. Check the shared layout with both fields open, keyboard focus, and long translations.

## Container chrome

### Conversation dialog

- Header: sm semibold title in a 48px navigation row with Back, Close, and a bottom divider.
- Gutter: `--settings-gutter` of `1rem` on narrow viewports and `2rem` from `md` up.
- Sizing: `35rem` minimum height capped by the available viewport; full-screen on narrow viewports.
- Continuity: Settings inherits the current export height until the user returns. At heights up to `24rem`, allow the entire dialog to scroll so both navigation and footer actions remain reachable.

### Toolbar popup

- Width and height: `22rem` wide with a `600px` max height; export actions stack in a single column.
- Header: compact row with Back and title only (no Close button and no bottom divider), keeping visual continuity with the main popup card.
- Gutter and spacing: `--settings-gutter` of `1rem`, with `pb="0"` on the outer popup container while settings are open so the footer divider spans edge-to-edge and owns the bottom spacing.
