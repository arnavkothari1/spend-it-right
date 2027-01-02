---
name: Spend It Right
description: "One decision on an open white sheet: a huge number to count on, everything else quiet around it."
colors:
  ground: "#ffffff"
  fill: "#f5f5f7"
  ink: "#1d1d1f"
  soft: "#6a6a6f"
  line: "#e8e8ed"
  edge: "#86868b"
  blue: "#0a5cd8"
  bad: "#a8321a"
  ground-dark: "#111113"
  fill-dark: "#1c1c1e"
  ink-dark: "#f5f5f7"
  soft-dark: "#a1a1a6"
  line-dark: "#2c2c2e"
  edge-dark: "#6e6e73"
  link-dark: "#6aadff"
  bad-dark: "#ff8f7a"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "6.5rem"
    fontWeight: 650
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "3.4rem"
    fontWeight: 650
    lineHeight: 1.08
    letterSpacing: "-0.02em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 650
    lineHeight: 1.5
    letterSpacing: "-0.02em"
  subtitle:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  detail:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  small:
    fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, Segoe UI, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  sm: "8px"
  field: "22px"
  composer: "28px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "32px"
  section: "48px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.ground}"
    rounded: "{rounded.pill}"
    padding: "0.6rem 1.4rem"
  button-approve:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.ground}"
    rounded: "{rounded.pill}"
    padding: "0.75rem 1.8rem"
  button-quiet:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.6rem 1.4rem"
  chip:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.35rem 0.85rem"
  goal-field:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "1rem 1.3rem"
  composer:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.composer}"
    padding: "7px"
  creator-row:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    padding: "13px 12px"
  creator-row-open:
    backgroundColor: "{colors.fill}"
---

# Design System: Spend It Right

## Overview

**Creative North Star: "The Open Sheet"**

One decision on an open white sheet. The number the manager can count on is set huge and centred, and everything else stays quiet around it: one line of supporting figures, one Approve pill, one budget band, then hairline-separated creator rows. The reply composer floats at the bottom so pushing back is always one step away.

The system is calm and premium, and refuses the tinted card-plus-chat-bar default, grids of dashboard stat tiles and playful, loud styling. Light and dark follow the operating system, and print drops the controls.

**Key Characteristics:**
- White ground, near-black ink, one blue for actions, links and the budget band.
- The device's own system typeface, with tabular numerals.
- Hairline rows instead of boxed cards.
- Pill buttons and one floating rounded composer.
- Flat everywhere except the composer.

## Colors

Achromatic sheet and ink, with a single blue and a brick reserved for warnings. Each light value has a dark counterpart that swaps in by system preference.

### Primary
- **Action Blue** (blue): primary button fill in both schemes; in light it is also the link, focus ring, caret and budget band colour.
- **Night Link Blue** (link-dark): takes over the link, focus, caret and band role in dark, where the button fill stays Action Blue.

### Neutral
- **White Sheet / Night Sheet** (ground): page, field and chip background.
- **Quiet Grey Fill** (fill): composer, quiet buttons, and the hovered, open or targeted creator row.
- **Near-Black Ink** (ink): text, figures and the rule above the approved block.
- **Secondary Grey** (soft): supporting text, row metadata, placeholders, footer.
- **Hairline** (line): 1px dividers, quiet button outline, and the held-back segment of the band.
- **Field Edge** (edge): border of the goal textarea.

### Semantic
- **Caution Brick** (bad): broken limits, errors, and "Check before paying" lines. Always as text with words, never colour alone.

A creator row that a reply is about takes a 9% link-blue tint; text selection takes 25%.

### Named Rules
**The One Blue Rule.** Blue means act, follow or money. It fills primary buttons, colours links, focus and caret, and in steps of itself draws the budget band. It is never decoration.

**The Shade Is Money Rule.** In the budget band a darker step means more money (25% to 100% of the link blue mixed into the ground). Shade never marks a category.

## Typography

**Display and Body Font:** the system sans (-apple-system, BlinkMacSystemFont, system-ui, Segoe UI). It was chosen with the Open Sheet direction; one family carries everything, and hierarchy comes from size, weight and grey.

### Hierarchy
- **Figure** (650, clamp(2.9rem, 13vw, 6.5rem), 1.08, -0.035em): the views to count on. Its lead-in sentence sits above it at 1.15rem, weight 400, Secondary Grey, inside the same heading.
- **Headline** (650, clamp(2.1rem, 5.5vw, 3.4rem), 1.08, -0.02em): start screen and no-plan states. A follow-up question uses clamp(1.5rem, 3.5vw, 2rem) at 1.2.
- **Section title** (650, 1.3rem): h2; h3 is 1.05rem at -0.01em.
- **Sub line** (400, 1.3rem): figures under the headline, with values in ink at 600.
- **Body** (400, 17px, 1.5): running text, measured at 60 to 70ch.
- **Detail and Small** (0.92rem and 0.88rem): replies, notes and row metadata; chips and split lines use 0.86rem, the footer 0.8rem.

Numerals are tabular everywhere. Headings balance and paragraphs wrap pretty.

### Named Rules
**The One Big Number Rule.** Only the figure to count on is set at display size. Every other number sits in running text or a row, told apart by weight 600 and ink.

## Layout

A single centred column (920px max, 20px side padding). The start screen narrows to 640px and sits 11vh down; the composer is at most 760px. The header is a slim bar (52px min) with the name left and the goal and budget right.

The plan's head is centred (figure, sub line, Approve); rows and prose below are left aligned. Each creator row is a three-column grid (flexible name, 11rem views, 9rem cost, right aligned) that bleeds 12px past the column so its hover fill has room. Five or six picks show; the rest fold under one summary.

- **560px and below:** rows become name and cost over views; the header wraps; suggestion chips move above the input.
- **500px height and below:** the composer stops sticking.
- **Print:** forced light; controls and composer hidden; band colours kept.

## Elevation & Depth

Flat. Depth comes from hairlines and the grey fill.

### Shadow Vocabulary
- **Composer float** (`box-shadow: 0 12px 40px #0000001f`): the sticky reply composer only.
- **Quiet outline** (`box-shadow: inset 0 0 0 1px` in Hairline): a border on quiet buttons and chips, not a lift.

### Named Rules
**The Composer Alone Floats Rule.** The one drop shadow belongs to the floating composer, because content scrolls under it. Nothing in the page flow is raised.

## Shapes

Everything pressable is a full pill. The composer is a 28px rounded slab, the goal field 22px, and the budget band a 14px bar with 8px ends and 3px gaps. Rows have no corners or boxes. Disclosure marks are one drawn chevron (1.5px strokes), rotated when open.

## Components

### Buttons
Calm pills, one blue at a time.
- **Primary:** blue fill, white text; hover brightens 10%; disabled at 65% with a progress cursor.
- **Approve:** the same, with more padding.
- **Quiet:** grey fill, ink text, hairline inset; hover darkens 3%.
- **Link:** underlined blue text, 3px offset.
- **Focus (all):** 3px link-blue outline, 2px offset.

### Chips
Suggested replies: white pills with the quiet outline in one scrolling row that fades at its right edge; extras sit behind "More questions".

### Inputs
The goal textarea is white with an Edge border and 22px corners. The reply input is borderless inside the composer, whose border turns blue on focus within.

### Navigation
A header with a hairline underneath; no menu. Skip links appear on focus.

### Creator row
A disclosure row between hairlines: name, followers and topic; views a post with the likely range; cost and post count. Hover, open and targeted states take the grey fill; opening shows the reasons with "Why" and "Drop".

### Budget band
A decorative bar of blue steps sized by money, hidden from assistive technology, followed by a disclosure listing the same split as links. Segment widths ease over 0.5s, off under reduced motion.

### Reply composer
Sticky 12px from the bottom, grey, 28px corners, capped at about 30% of the viewport. Holds the latest exchange (yours right aligned in grey), then input, chips and Send.

### Change note and approved block
Both are unboxed: the note is a text line with an Undo button over a hairline; the approved block opens with a 1px ink rule and holds next steps and a right-aligned table.

## Do's and Don'ts

### Do:
- **Do** separate rows and sections with a 1px hairline and space.
- **Do** keep secondary text in Secondary Grey and the numbers that decide in ink at weight 600.
- **Do** make every button a pill, and give only the main action the blue fill.
- **Do** use the one drawn chevron for everything that opens.
- **Do** define every colour for both light and dark.

### Don't:
- **Don't** box content in cards or lay figures out as grids of stat tiles.
- **Don't** add a second accent or use shade to mean a category.
- **Don't** use playful, loud styling.
- **Don't** add shadows to anything in the page flow.
- **Don't** put a small label above section headings.
