# Programming Fundamentals — v0.1.0

A lightweight, bilingual (Dari and Pashto) introduction to programming fundamentals. Built with plain HTML, CSS, and JavaScript for GitHub Pages.

## v0.1.0 scope

- One chapter: Introduction to Programming
- One lesson: What is Programming?
- Short explanation, everyday example, and a small multiple-choice challenge
- Dari and Pashto interface/content
- Local progress and XP using `localStorage`
- Responsive layout and lightweight CSS animations
- No framework, backend, account, or build step

## Run locally

Open `index.html` in a browser. For the most reliable local testing, use a small static server (for example VS Code Live Server).

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Select **Deploy from a branch**.
4. Choose `main` and `/ (root)`, then save.

## Content structure

- `content/fa/` contains Dari chapter metadata.
- `content/ps/` contains Pashto chapter metadata.
- `assets/js/translations.js` contains the current UI and lesson translations.

The first release keeps the lesson renderer intentionally simple. As more lessons are added, content types can be extracted into reusable lesson blocks.

## Progress storage

Progress is saved in the current browser using `localStorage`. It is not synced across browsers or devices and may be lost if browser data is cleared.

## License

See `LICENSE`.
