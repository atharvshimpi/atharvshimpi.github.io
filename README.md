# *Hola Amigos!* Welcome to my Portfolio 👋

[![Deploy to GitHub Pages](https://github.com/atharvshimpi/atharvshimpi.github.io/actions/workflows/deploy.yml/badge.svg)](https://github.com/atharvshimpi/atharvshimpi.github.io/actions/workflows/deploy.yml)
[![Live Site](https://img.shields.io/badge/Live-atharvshimpi.github.io-5BBFBF?style=flat&logo=githubpages&logoColor=white)](https://atharvshimpi.github.io/)
![React 18](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat&logo=vite&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

I'm Atharv Shimpi, a Software Developer at **Aurigo**, Bengaluru, building enterprise SaaS platforms, AI-powered applications, and cloud-native systems. I enjoy solving complex engineering challenges and creating experiences that feel simple for the people who use them.

I graduated from **Birla Institute of Technology and Science, Pilani - Goa Campus** with a B.E. (Hons.) in Computer Science, and I've been hooked on building things ever since—from enterprise dashboards at work to weekend projects like an AI assessment platform and a personal finance tracker.

That moment when you wake up at 3 a.m. with the solution to a bug that's been haunting you all day? I live for moments like that.

> 🌐 Live Portfolio: [atharvshimpi.github.io](https://atharvshimpi.github.io/)
>
> Feel free to reach out—even a simple *Hi* would be great :)

---

## A Bit About Me

- 🛠️ Currently building reporting infrastructure and AI conversational agents at Aurigo using Spring Boot, React, AWS Bedrock, and Claude
- 🚀 Shipped projects across full-stack web (AutoTest AI), computer vision (Form Builder AI), and mobile (Financial Tracker, built in React Native)
- 🏆 1st place winner at Aurigo's company-wide hackathon, plus Spot, Bravo, and Team Awards along the way
- 🎓 AIR 18,780 in JEE Advanced, Top 0.5% in BITSAT, before all the software stuff began
- ☕ Believer in *"First, solve the problem. Then, write the code."*

---

## Site Highlights & Easter Eggs

Built with zero UI frameworks—just React, TypeScript, custom CSS variables, and HiDPI HTML5 Canvas animations:

- **Hash-based SPA routing** (`#about`, `#experience`, `#projects`, `#skills`, `#contact`) with browser history support and dynamic document titles
- **Accessible & responsive UI** with keyboard navigation, ARIA tabpanels/dialogs, `prefers-reduced-motion` support, and a mobile drawer
- **Contact form** backed by Formspree with honeypot spam protection and client-side validation

### Psst — there are easter eggs 👀

- **Navbar triggers** (next to my name):
  - `</>` launches a commit-message typing speed test
  - `⚡` launches the **Laser Slicer** arcade mini-game
- **Anywhere on the site:**
  - Right-click and drag (or long-press + drag on touch devices) to draw with the **Laser Pointer** 😉

---

## Tech Stack & Project Structure

- **Core:** React 18, TypeScript, Vite 6
- **Styling:** Custom CSS ([`src/index.css`](src/index.css))
- **Deployment:** GitHub Actions → GitHub Pages ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))

```text
├── .github/workflows/deploy.yml   # Build & deploy to GitHub Pages on push to main
├── index.html                     # App entry HTML & metadata
└── src/
    ├── components/                # Nav, MobileDrawer, Canvas overlays & easter-egg games
    ├── data/                      # Typed portfolio content (experience, projects, awards, skills, nav)
    ├── hooks/usePageRouter.ts     # Hash-based page router & document title sync
    ├── pages/                     # Home, About, Experience, Projects, Skills, Contact
    ├── types/index.ts             # Shared TypeScript interfaces
    └── utils/laserTrail.ts        # Shared HiDPI canvas & glowing trail helpers
```

---

## Running Locally & Deployment

```bash
git clone https://github.com/atharvshimpi/atharvshimpi.github.io.git
cd atharvshimpi.github.io
npm install
npm run dev
```

Other scripts:
- `npm run build` — Type-check (`tsc -b`) and build production assets to `dist/`
- `npm run preview` — Preview the production build locally

Pushes to `main` automatically trigger [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) to build and publish to GitHub Pages.

---

## Find Me Online

- 📧 [atharvashimpi@gmail.com](mailto:atharvashimpi@gmail.com)
- 💼 [LinkedIn](https://www.linkedin.com/in/atharv-shimpi)
- 🧑‍💻 [GitHub](https://github.com/atharvshimpi)
- 🧩 [LeetCode](https://leetcode.com/u/atharvshimpi/)

---

## License

Licensed under the [MIT License](./LICENSE).
