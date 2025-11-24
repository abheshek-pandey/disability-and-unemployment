# Disability & Employment Data Pathways – UIC

This repository hosts a static, interactive visualization of the disability and employment data landscape, developed for the University of Illinois Chicago’s Department of Disability and Human Development.

The site is deployed via GitHub Pages and is publicly accessible here:

> Live site: https://abheshek-pandey.github.io/disability-and-unemployment/  
> Interactive dashboard: https://abheshek-pandey.github.io/disability-and-unemployment/dashboard.html

---

## Project overview

The goal of this project is to help students, researchers, and practitioners understand where disability and employment data comes from and how different organizations and data sources relate to each other.

The visualization brings together:

- **Government sources** (e.g., ACS, CPS, ASEC)  
- **Academic centers and institutes**  
- **Foundations and non-profits**  
- **Key legislation and programs**

Each leaf node in the tree represents a specific survey, program, organization, or law and includes structured metadata such as age coverage, employment rate (where available), data years, headquarters, and relevant links.

---

## Site structure

The site consists of two main pages:

1. **Landing page** – `index.html`  
   - High-level description of the project and its context at UIC  
   - Static image of the original flowchart with click-to-zoom overlay  
   - “View interactive visualization” button linking to the dashboard  
   - Placeholder sections for logos and contributors

2. **Interactive dashboard** – `dashboard.html`  
   - D3-based tree visualization of the data  
   - Filters for Source Type, Age, Employment Rate, Data Year, and Headquarters  
   - Color-by options (Source Type, Age, Data Year, HQ) and multiple color palettes  
   - Text size slider for node labels  
   - Zoom and pan controls  
   - Details panel that opens when you click a leaf node  
   - CSV export of the currently filtered view  
   - Light / dark mode toggle  
   - “Overview” link back to the landing page

Static assets:

- `styles.css` – Shared styles for both the landing page and the dashboard  
- `script.js` – D3 visualization, filtering, zooming, dark mode, and CSV export  
- `data.json` – Hierarchical dataset backing the visualization  
- `flowchart.png` – Exported image of the original flowchart diagram (used on the landing page)

---

## How to use the live site

### 1. Start at the landing page

Navigate to:

- `https://abheshek-pandey.github.io/disability-and-unemployment/ `

From here you can:

- Read a short description of the project and its purpose  
- View the static flowchart (click to open it in a full-size overlay)  
- Click **“View interactive visualization”** to load the dashboard

### 2. Explore the interactive dashboard

Navigate directly to:

- `https://abheshek-pandey.github.io/disability-and-unemployment/dashboard.html`

Key interactions:

- **Hover / scan** the tree to see the overall structure of government, academic, foundation, and legislative nodes.
- **Click a leaf node** to open the details panel, which shows:
  - Agency / organization
  - Age coverage
  - Employment rate
  - Data years
  - Headquarters
  - Notes and links (where available)
- **Use the filters** in the left sidebar to narrow the view:
  - Source Type (Government, Foundation, Academic, Non-profit, Legislation, etc.)
  - Age
  - Employment Rate (min / max)
  - Data Year
  - Headquarters
- **Change “Color By” and “Palette”** to switch between different visual encodings:
  - Color by Source Type, Age, Data Year, or HQ
  - Default, color-blind-friendly, or high-contrast palettes
- **Adjust “Text size”** to make node labels larger or smaller.
- **Zoom & pan** using the controls in the bottom-right:
  - Zoom in/out
  - Reset zoom
  - Pan left/right/up/down
- **Export CSV** of the current filtered view using the “Export CSV” button.
- **Toggle dark mode** using the “Dark/Light” button in the header.
