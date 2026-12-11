---
name: LUCY PORTFOLIO®
description: Multidisciplinary creative portfolio of Shao Shiuan (Lucy) Wang — tactile dark studio atmosphere with frosted-glass 3D intro and dual-theme editorial precision.
colors:
  obsidian-void: "#080B12"
  dark-paper: "#090B10"
  dark-panel: "#11151D"
  dark-line: "#303643"
  dark-ink: "#FFFFFF"
  dark-muted: "#A5AAB4"
  studio-blue: "#263D68"
  studio-blue-bright: "#6E93DB"
  electric-blue: "#398BFF"
  soft-blue-highlight: "#8FC5FF"
  intro-secondary: "#AAB4C8"
  frosted-smoky-glass: "#7C92B2"
  light-paper: "#F5F0E8"
  light-panel: "#FFFFFF"
  light-ink: "#171717"
  light-muted: "#5F5A54"
  light-line: "#DED8CE"
  burgundy-accent: "#81243A"
  burgundy-bright: "#A34A5E"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "clamp(2.8rem, 8.2vw, 5.8rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "clamp(2rem, 4.5vw, 3.6rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Space Grotesk, sans-serif"
    fontSize: "clamp(0.95rem, 1.1vw, 1.08rem)"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "DM Mono, monospace"
    fontSize: "0.74rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.14em"
rounded:
  sm: "4px"
  md: "12px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "16px"
  md: "24px"
  lg: "44px"
  section: "clamp(64px, 9vw, 120px)"
components:
  button-primary:
    backgroundColor: "{colors.electric-blue}"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.pill}"
    padding: "13px 24px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.dark-ink}"
    rounded: "{rounded.pill}"
    padding: "9px 16px"
  theme-switcher-pill:
    backgroundColor: "{colors.dark-panel}"
    textColor: "{colors.dark-muted}"
    rounded: "{rounded.pill}"
    padding: "3px"
---

# Design System: LUCY PORTFOLIO®

## Overview

**Creative North Star: "The Tactile Creative Studio Box"**

LUCY PORTFOLIO® pairs editorial restraint with tactile 3D craft. The experience opens inside a quiet obsidian studio where a smoky frosted-glass cube beaded with condensation unfolds along physical hinges, releasing fine-line creative artifacts before a translucent sheet of vellum crumples and irons flat into the living portfolio. Across the main site, generous breathing room, crisp hairline rules, and intentional dual-theme polarity (midnight blue in dark mode, warm archival cream with burgundy in light mode) keep the work itself as the hero.

Visual references draw from contemporary dark-mode creative studios (restrained single-accent discipline, fluid `clamp()` display typography, and weighted `expo.out` motion curves) while rejecting cartoon illustration styles, emojis, excessive neon glow, and scroll-trapping autoplay intros.

**Key Characteristics:**
- Tactile physicality: hinged frosted-glass cube with micro-grain and glossy condensation droplets, plus real 3D vertex-deformed vellum paper.
- Disciplined contrast: obsidian dark surfaces (`#080B12` / `#090B10`) paired with crisp white ink (`#FFFFFF`) and electric-blue (`#398BFF` / `#8FC5FF`) focus cues.
- Unified fine-line craft: bespoke 1.6px vector line art for Photography, Video Production, Graphic Design, and Travel — zero mixed icon libraries or emoji.
- Reversible, user-controlled motion: scroll-scrubbed via GSAP ScrollTrigger with instant Skip Intro, `sessionStorage` single-session playback, and full `prefers-reduced-motion` support.

## Colors

A dual-theme editorial system anchored by deep studio obsidian and cool blue in dark mode, warm cream and burgundy in light mode, and an electric-blue highlight register reserved for the interactive 3D opening sequence.

### Primary
- **Electric Blue** (`#398BFF`): Primary interactive accent inside the 3D opening experience — edge reflections, progress fill, SVG trajectory accents, and primary reveal CTA.
- **Studio Deep Blue** (`#263D68`): Dark-mode site accent for active theme controls, buttons, and structural focus states.
- **Studio Bright Blue** (`#6E93DB`): Dark-mode italic display emphasis (`<em>`), section number rules, and creator stat callouts.
- **Burgundy Accent** (`#81243A`) & **Bright Burgundy** (`#A34A5E`): Light-mode accent equivalents for hover/focus states, active pills, and UI borders.

### Secondary
- **Soft Blue Highlight** (`#8FC5FF`): Specular rim reflections on the frosted glass cube, secondary SVG stroke details, tooltips, and role eyebrows inside the intro.
- **Frosted Smoky Glass** (`#7C92B2`): Base diffuse tint for the translucent frosted cube panels and smoky vellum paper sheet.

### Neutral
- **Obsidian Void** (`#080B12`): Intro stage background, dissolving seamlessly into **Dark Paper** (`#090B10`) on the main portfolio.
- **Dark Panel** (`#11151D`) & **Dark Line** (`#303643`): Elevated dark sections (`experience`, `content-band`) and 1px architectural dividers.
- **Pure Ink** (`#FFFFFF`) & **Intro Secondary / Muted** (`#AAB4C8` / `#A5AAB4`): High-contrast primary copy and cool-tinted metadata.
- **Warm Archival Paper** (`#F5F0E8`), **Light Panel** (`#FFFFFF`), **Light Ink** (`#171717`), **Light Muted** (`#5F5A54`), **Light Line** (`#DED8CE`): Light-mode surfaces and typography.

### Named Rules
**The Light-Overlay Rule.** Never place dark opaque curtains or heavy burgundy washes over portfolio thumbnails. Dark mode uses a delicate deep-blue tint (14%–26% opacity); light mode uses a faint warm-white veil, clearing to `filter: none` on hover or keyboard focus.

**The Accent Restraint Rule.** Electric blue (`#398BFF`) and soft blue (`#8FC5FF`) serve as directional cues, specular edges, and active feedback — never large neon floods.

## Typography

**Display Font:** Plus Jakarta Sans (self-hosted via `@fontsource/plus-jakarta-sans`, weights 400–800)
**Body Font:** Space Grotesk (self-hosted via `@fontsource/space-grotesk`, weights 400–700)
**Label/Mono Font:** DM Mono (self-hosted via `@fontsource/dm-mono`, weights 400–500)

**Character:** Geometric confidence with architectural clarity — tightly tracked extra-bold display headlines balanced by airy, readable body copy and crisp tabular monospaced telemetry.

### Hierarchy
- **Display** (800, `clamp(2.8rem, 8.2vw, 5.8rem)`, line-height `0.98`, tracking `-0.04em`): Opening reveal (`LUCY WANG.`) and hero headline.
- **Headline** (700, `clamp(2rem, 4.5vw, 3.6rem)`, line-height `1.05`, tracking `-0.03em`): Major portfolio section headings with italic accent emphasis.
- **Body** (400, `clamp(0.95rem, 1.1vw, 1.08rem)`, line-height `1.6`): Introductory narrative and project summaries (measure capped at 46–70ch).
- **Label / Mono** (500, `0.72rem–0.76rem`, uppercase, tracking `0.14em–0.28em`, `tabular-nums`): Scroll cue (`SCROLL TO UNFOLD`), phase telemetry, discipline tooltips, and dates.

### Named Rules
**The Tabular Telemetry Rule.** Any animated counter (`9K+`, `7M+`) or scroll percentage readout (`00%–100%`) must use `font-variant-numeric: tabular-nums` so numerals never jitter horizontally while updating.

## Layout

The main portfolio runs on a fluid centered container with generous section rhythm (`clamp(64px, 9vw, 120px)`) and a sticky translucent top navigation bar that hides on downward scroll past `72px` and reveals immediately on upward scroll or scroll stop.

The interactive opening stage uses a native scroll track (`620vh` desktop, `520vh` mobile) paired with a pinned `100svh` sticky/ScrollTrigger viewport (`overflow: hidden`) so scrolling feels equivalent to ~8–10 seconds of natural pacing without hijacking native scroll physics.

## Elevation & Depth

Depth is conveyed through **physical light, translucency, and surface roughness** rather than heavy drop shadows:
- **3D Frosted Water-Droplet Glass**: `MeshPhysicalMaterial` (`transmission: 0.44`, `ior: 1.44`, `thickness: 0.65`) driven by paired procedural PBR maps — matte frosted micro-grain (`roughness ~0.72`) contrasting against glossy hemispherical condensation droplets (`roughness ~0.04`, curved normals, `clearcoat: 0.92`) lit by a procedural studio softbox `PMREMGenerator` environment.
- **3D Translucent Vellum Paper**: Subdivided `PlaneGeometry` (`68×68` desktop, `34×34` mobile) with `flatShading: true`, procedural fibrous bump/roughness texture, and real-time multi-plane crease vertex deformation.
- **UI Glass**: Subtle `backdrop-filter: blur(10px–12px)` reserved strictly for floating topbar controls (`Skip Intro`, sticky header backdrop).

### Named Rules
**The Physical Hinge Rule.** The opening cube must never explode into detached floating panels. Its bottom face stays fixed while the top lid hinges off the back panel's top edge and all four side flaps rotate outward around their bottom hinge edges.

## Shapes

- **Architectural Edges**: Sharp, clean panel edges on the 3D glass cube and project thumbnails (`4px` or `0px` crisp framing) with delicate `1px` hairline borders.
- **Interactive Pills**: Full pill radius (`999px`) for theme switchers, Skip/Replay controls, discipline tooltips, and primary reveal CTAs.
- **Fine-Line Vector Geometry**: All 14 custom creative discipline SVG illustrations share a strict `1.6px` stroke width, rounded caps/joins, white primary strokes, and selective `#398BFF` / `#8FC5FF` highlights.

## Components

### Buttons & Controls
- **Shape:** Full pill (`999px`).
- **Primary CTA:** Electric blue fill (`#398BFF`), white ink (`#FFFFFF`), `13px 24px` padding; lightens to `#529AFF` on hover/focus.
- **Ghost / Skip Control:** Transparent obsidian glass (`rgba(8, 11, 18, 0.64)` + `blur(10px)`), `1px solid rgba(143, 197, 255, 0.3)` border, monospaced uppercase label; shifts border to `#398BFF` and text to `#8FC5FF` on hover/focus.

### Interactive SVG Line-Art Items
- **Behavior:** Emerge radially from the open cube in three scroll-synchronized waves (Photography `40–55%`, Video Production `55–70%`, Graphic Design & Travel `70–80%`), then gather back into the center (`80–85%`).
- **Hover Discipline:** Outer hit-target button remains stationary while the inner `.intro-art-svg` scales (`1.13x`) with a soft electric-blue drop shadow and reveals a pill tooltip above.

### Motion Principles (Referenced Standards)
- **Easing:** Confident exponential deceleration (`cubic-bezier(0.16, 1, 0.3, 1)` / GSAP `power3.out` & `expo.out`) for entrances and interactive feedback; zero accidental bounce/elastic curves.
- **Timing:** Micro-interactions `150–240ms`; overlay/state transitions `300–500ms`; scroll-scrubbed 3D choreography synced via GSAP `ScrollTrigger` (`scrub: 0.6`) so scrolling up seamlessly reverses every stage.
- **Accessibility:** Full `prefers-reduced-motion` path disables idle float, mouse parallax, and blinking indicators, snaps scrub transitions cleanly, and keeps `Skip Intro` immediately accessible via keyboard.

## Do's and Don'ts

### Do:
- **Do** preserve the existing Astro + React portfolio structure, dual light/dark theme tokens, and all portfolio content when integrating the opening experience.
- **Do** drive the 3D cube, hinged flaps, SVG line art, and crumpled paper transition strictly from user scroll progress (reversible in both directions).
- **Do** verify every visual and motion change in a real browser across desktop (`1440×900`) and mobile (`390×844`) viewports before declaring it complete.
- **Do** blur personal contact details on any business card portfolio visuals per repository privacy rules.

### Don't:
- **Don't** trap visitors in a timer-based autoplay intro or hijack normal page scrolling.
- **Don't** replace custom fine-line SVG illustrations with emojis, cartoon icons, or mixed third-party icon libraries.
- **Don't** use detached exploded cube panels or a simple flat-image scale animation for the crumpled paper transition.
- **Don't** hardcode white text (`#FFFFFF`) on light-mode surfaces where contrast would fail.
