# UI/UX Design Document

## AI-Based DWF Reader — Design System & Visual Specifications

**Version:** 1.0.0  
**Last Updated:** 2026-10-10  

---

## 1. Design Philosophy

The application targets **engineering professionals** who expect precision, clarity, and data density. The design prioritizes:

1. **Dark-first aesthetic** — Reduced eye strain for long CAD review sessions
2. **Information density** — Maximize data display without clutter
3. **Technical credibility** — Professional appearance that inspires trust in the AI/cost outputs
4. **Instant gratification** — Demo mode provides zero-friction first experience

---

## 2. Color Palette

### Primary Palette (Dark Theme)

| Token | Tailwind Class | Hex | Usage |
|---|---|---|---|
| Background | `bg-slate-950` | `#020617` | Main app background |
| Surface | `bg-slate-900` | `#0f172a` | Cards, panels, modals |
| Surface Elevated | `bg-slate-800` | `#1e293b` | Hover states, active tabs |
| Border | `border-slate-700` | `#334155` | Card borders, dividers |
| Text Primary | `text-slate-100` | `#f1f5f9` | Headings, primary text |
| Text Secondary | `text-slate-400` | `#94a3b8` | Descriptions, labels |
| Text Muted | `text-slate-500` | `#64748b` | Timestamps, footnotes |

### Accent Colors

| Token | Tailwind Class | Hex | Usage |
|---|---|---|---|
| Primary Accent | `text-sky-400` / `bg-sky-500` | `#38bdf8` / `#0ea5e9` | CTAs, links, active states |
| Cyan Accent | `text-cyan-400` | `#22d3ee` | 3D viewer highlights, scores |
| Success | `text-emerald-400` | `#34d399` | Positive scores, completed status |
| Warning | `text-amber-400` | `#fbbf24` | Medium severity, caution states |
| Danger | `text-red-400` | `#f87171` | High severity, errors |

### Element Type Colors (3D Viewer)

| Element Type | Hex Color | Visual |
|---|---|---|
| Wall | `#6b7280` (gray-500) | Neutral structural |
| Column | `#ef4444` (red-500) | High visibility structural |
| Beam | `#f97316` (orange-500) | Structural accent |
| Floor | `#3b82f6` (blue-500) | Horizontal plane |
| Door | `#22c55e` (green-500) | Openings |
| Window | `#06b6d4` (cyan-500) | Openings (lighter) |

### Selection Highlight

- **Emissive glow** on selected element: `emissive={selectedColor}`, `emissiveIntensity={0.3}`
- **Property inspector** panel appears on right side showing selected element's metadata

---

## 3. Typography

| Role | Tailwind Utility | Specifications |
|---|---|---|
| App Font | `font-sans` | System font stack: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` |
| Page Heading | `text-3xl font-bold` | 30px, bold |
| Section Heading | `text-xl font-semibold` | 20px, semibold |
| Card Title | `text-lg font-medium` | 18px, medium |
| Body Text | `text-sm` | 14px, regular |
| Label / Caption | `text-xs text-slate-400` | 12px, muted |
| Monospace (values) | `font-mono` | For numerical values, costs, dimensions |
| Text Selection | `selection:bg-sky-500 selection:text-white` | Global selection highlight |

---

## 4. Layout System

### 4.1 — Page Structure

```
┌──────────────────────────────────────────────────────┐
│  Navbar (fixed top, glass effect)                     │
├──────────────────────────────────────────────────────┤
│  Main Content Area                                    │
│  max-w-7xl, mx-auto, px-4 sm:px-6 lg:px-8           │
│                                                       │
│  ┌─────────────────────────────────────────────────┐ │
│  │  Page Content (Landing / Dashboard / Project)    │ │
│  └─────────────────────────────────────────────────┘ │
│                                                       │
├──────────────────────────────────────────────────────┤
│  Footer                                               │
└──────────────────────────────────────────────────────┘
```

### 4.2 — Responsive Breakpoints

| Breakpoint | Width | Usage |
|---|---|---|
| Default | < 640px | Single column, stacked layout |
| `sm:` | ≥ 640px | Minor spacing adjustments |
| `md:` | ≥ 768px | 2-column grids begin |
| `lg:` | ≥ 1024px | Full multi-column layout |
| `xl:` | ≥ 1280px | Max content width (`max-w-7xl`) |

### 4.3 — Grid Patterns

| Pattern | Usage |
|---|---|
| `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4` | Dashboard overview cards |
| `grid grid-cols-1 lg:grid-cols-3 gap-6` | Project detail sections |
| `flex flex-col lg:flex-row gap-6` | 3D viewer + side panel |

---

## 5. Component Design Specifications

### 5.1 — Navbar

- **Position:** Sticky top
- **Background:** `bg-slate-900/80 backdrop-blur-md border-b border-slate-700`
- **Logo:** Text-based with icon. App name in `font-bold text-lg`
- **Navigation:** Tab-style buttons with `hover:bg-slate-800` transition
- **Actions:** "Upload DWF" (primary CTA), "Try Demo" (secondary CTA)

### 5.2 — Cards

```
Standard Card:
  bg-slate-900 border border-slate-700 rounded-xl p-6
  shadow-lg hover:border-slate-600 transition-colors

Stat Card (Dashboard):
  Same as standard + icon left + number prominent (text-2xl font-bold font-mono)
  Sub-label in text-xs text-slate-400
```

### 5.3 — Buttons

| Variant | Classes | Usage |
|---|---|---|
| Primary | `bg-sky-500 hover:bg-sky-600 text-white px-4 py-2 rounded-lg font-medium transition-colors` | Main CTAs |
| Secondary | `bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 px-4 py-2 rounded-lg` | Secondary actions |
| Ghost | `hover:bg-slate-800 text-slate-300 px-3 py-2 rounded-lg` | Navbar tabs, toggles |
| Danger | `bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 px-4 py-2 rounded-lg` | Delete actions |

### 5.4 — Modals

```
Overlay: fixed inset-0 bg-black/60 backdrop-blur-sm z-50
Modal:   bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl
         max-w-2xl mx-auto mt-20 p-6
Header:  flex justify-between items-center mb-4
Close:   X icon button, hover:bg-slate-800 rounded-full p-1
```

### 5.5 — Score Display (AI Analysis)

```
Overall Score Circle:
  - Large circular gauge (text-5xl font-bold font-mono)
  - Color-coded: ≥ 80 = emerald, 60–79 = amber, < 60 = red
  - Label: "Design Health Score"

Sub-Scores:
  - 4 horizontal bars with score labels
  - Space | Material | Consistency | Cost
  - Each shows score/100 with color-coded fill bar
```

### 5.6 — Severity Badges (Recommendations)

| Severity | Badge Style |
|---|---|
| High | `bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded text-xs font-medium` |
| Medium | `bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded text-xs font-medium` |
| Low | `bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded text-xs font-medium` |

### 5.7 — 3D Viewer Canvas

```
Container: bg-black rounded-xl overflow-hidden border border-slate-700
Canvas:    Full-width, aspect-ratio ~16:10 (h-[500px] lg:h-[600px])
Controls:  Overlay toolbar at top-right for camera presets
           Category toggles as pill buttons below canvas
Background: Gradient from #1a1a2e to #0f0f23 (deep space blue-black)
Grid:      Subtle ground plane grid for spatial reference
```

### 5.8 — Chat Drawer (AI Assistant)

```
Position:  Fixed right side, slide-in from right
Width:     w-96 (384px)
Height:    Full viewport height
Background: bg-slate-900 border-l border-slate-700
Messages:  Chat bubble style
  - User: bg-sky-500/20 text-right rounded-lg p-3
  - AI:   bg-slate-800 text-left rounded-lg p-3
Input:     Sticky bottom with send button
```

### 5.9 — Timeline (Gantt-style)

```
Each phase: Horizontal bar with width proportional to duration
  - Color-coded per phase (blues, teals, slates)
  - Critical path phases have pulsing border animation
  - Hover tooltip shows tasks, crew, and inspection gates
Summary bar: Total days, months, peak crew size as stat cards above
```

---

## 6. Icons

| Context | Icon (Lucide) |
|---|---|
| Upload | `Upload`, `FileUp` |
| 3D View | `Box`, `Cuboid` |
| Analysis | `Brain`, `Activity` |
| Cost | `IndianRupee`, `Calculator` |
| Timeline | `Clock`, `CalendarDays` |
| Chat | `MessageSquare`, `Bot` |
| Report / PDF | `FileText`, `Download` |
| Settings | `Settings`, `Sliders` |
| Navigation | `ChevronLeft`, `ChevronRight`, `Menu` |
| Status | `CheckCircle`, `AlertTriangle`, `XCircle` |
| Delete | `Trash2` |
| Demo | `Sparkles`, `Play` |

---

## 7. Animations & Transitions

| Element | Animation |
|---|---|
| Page transitions | None (instant tab switch for speed) |
| Modal open/close | `transition-opacity duration-200` on overlay; `transition-transform duration-300` on modal |
| Button hover | `transition-colors duration-150` |
| Card hover | `transition-colors duration-200` on border |
| Chat drawer | `transition-transform duration-300 ease-in-out` slide from right |
| 3D selection | Emissive glow fade-in (Three.js material transition) |
| Score counters | CSS `counter` animation or JS number tween on mount |
| Timeline bars | Width animation from 0 to target on mount |

---

## 8. Accessibility Considerations

| Concern | Implementation |
|---|---|
| Color contrast | All text meets WCAG 2.1 AA (4.5:1 ratio) against dark backgrounds |
| Focus states | Keyboard-focusable buttons with `focus:ring-2 focus:ring-sky-500 focus:outline-none` |
| ARIA labels | Modals use `role="dialog"` with `aria-labelledby` headers |
| Alt text | All icons have `aria-label` or `aria-hidden="true"` with adjacent text |
| Keyboard navigation | Tab key navigates major interactive elements; Escape closes modals |

---

## 9. Landing Page Layout

```
┌────────────────────────────────────────────────────┐
│  Hero Section                                       │
│  - Gradient text headline                          │
│  - Subtitle with product tagline                    │
│  - Two CTAs: "Upload DWF File" + "Try Demo Project" │
│  - Animated background (subtle gradient shift)      │
├────────────────────────────────────────────────────┤
│  Feature Cards Grid (3 cols on lg)                  │
│  ┌──────┐ ┌──────┐ ┌──────┐                       │
│  │ 3D   │ │ AI   │ │ Cost │                       │
│  │Viewer│ │Audit │ │Est.  │                       │
│  └──────┘ └──────┘ └──────┘                       │
│  ┌──────┐ ┌──────┐ ┌──────┐                       │
│  │Chat  │ │Report│ │Demo  │                       │
│  │Asst. │ │ PDF  │ │Mode  │                       │
│  └──────┘ └──────┘ └──────┘                       │
├────────────────────────────────────────────────────┤
│  Tech Stack Section                                 │
│  - Icon badges for React, FastAPI, Three.js, etc.  │
├────────────────────────────────────────────────────┤
│  Team Section                                       │
│  - Avatar cards with name and role                  │
└────────────────────────────────────────────────────┘
```
