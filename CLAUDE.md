# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Personal portfolio site for Atharv Shimpi, deployed to GitHub Pages at `atharvshimpi.github.io`. Single-page React app (Vite + TypeScript, using hash-based routing via `usePageRouter`).

## Commands

- `npm run dev` — start Vite dev server
- `npm run build` — type-check (`tsc -b`) then build to `dist/`
- `npm run preview` — preview the production build locally

Deployments happen automatically on push to `main` via `.github/workflows/deploy.yml` (GitHub Actions Pages workflow).

There is no test suite and no lint script configured.

## Architecture

**Single-page, multi-"page" app.** All "pages" (`Home`, `About`, `Experience`, `Projects`, `Skills`, `Contact`) are mounted in `src/App.tsx`; only the active one is visible, controlled by `usePageRouter` (`src/hooks/usePageRouter.ts`), which syncs `currentPage` with URL hashes (`#about`, `#experience`, etc.) and updates `document.title`. Shared nav items live in `src/data/navigation.ts`.

**Content/component split.** Page components under `src/pages/` render structure; the actual copy (experience entries, project descriptions, skills, awards) lives as typed data arrays in `src/data/*.ts`, shaped by interfaces in `src/types/index.ts`. When updating content (a new job, project, or award), edit the data files, not the page components. The `Projects` page (`src/pages/Projects/`) is itself tabbed (`ProjectsTab`, `RecognitionTab`, `AwardsTab`) under `Projects.tsx`.

**Overlay components in `App.tsx`** are independent of the page routing and toggled by local `useState` flags:
- `CodeBackground` — decorative animated background, paused while `LaserSlicerGame` is open or the tab is hidden.
- `LaserPointer` — right-click-drag (or long-press on touch) cursor trail effect using shared helpers in `src/utils/laserTrail.ts`; explicitly disabled while the slicer game is open (`!slicerOpen && <LaserPointer />`).
- `MobileDrawer` — mobile nav, shares `NAV_ITEMS` from `src/data/navigation.ts`.
- `TypingGameModal` and `LaserSlicerGame` — easter-egg games triggered from small icon buttons next to the logo in `Nav` (`</>` and `⚡`).

**Styling** is plain CSS in `src/index.css` (no CSS modules/Tailwind/styled-components) using CSS custom properties for the teal/navy dark theme.
