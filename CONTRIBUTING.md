# Contributing to Barfi

Thank you for helping Persian and Pashto speakers learn! You can contribute **lessons**, **translations and reviews**, **code**, or **artwork**. Most help we need is content, and writing a lesson needs no React knowledge, only JSON.

## Quick start

```bash
git clone https://github.com/<you>/barfi.git
cd barfi
npm install
npm run dev            # open the printed URL
npm test               # content checks + app logic
```

Requires Node.js 20 or newer.

## Writing or editing lessons

All course text lives in `content/`. Every lesson exists in **both** Persian (`fa.json`) and Pashto (`ps.json`); the tests fail if one is missing.

```text
content/courses/<course>/course.json              units and the order of their lessons
content/courses/<course>/lessons/<lesson-id>/fa.json
content/courses/<course>/lessons/<lesson-id>/ps.json
content/courses/<course>/units/<unit-id>/fa.json  review + exam for the unit
content/courses/<course>/units/<unit-id>/ps.json
```

`<course>` is `code` (programming, including data structures and algorithms) or `en` (English). In `code/course.json`, `groups` shows the chapters as two big units on the path: programming basics and DSA.

### Add a lesson

1. Copy an existing lesson folder, for example `content/courses/en/lessons/en-hello/`, and rename it (lowercase, hyphens: `en-greetings-2`).
2. Add the id to the right unit in `course.json`.
3. Edit both `fa.json` and `ps.json`:

```jsonc
{
  "title": "سلام و خداحافظ",
  "duration": "۳ تا ۵ دقیقه",
  "lead": "One or two friendly sentences the unit's guide says at the start.",
  "concept": [{ "emoji": "👋", "term": "Hello", "meaning": "سلام" }],
  "sections": [
    { "title": "…", "text": "…", "exampleTitle": "…", "steps": ["step 1", "step 2"] }
    // English lessons use "phrases": [{ "text": "Hello, Ali!", "meaning": "سلام، علی!" }]
  ],
  "challenge": { "type": "mcq", "prompt": "…?", "options": ["a", "b", "c"], "answer": 1 },
  "practice": [
    { "type": "mcq",  "prompt": "…", "options": ["…", "…", "…"], "answer": 0, "success": "Praise", "retry": "A hint" },
    { "type": "tf",   "prompt": "…", "answer": true },
    { "type": "fill", "prompt": "…", "answer": ["accepted answer", "another accepted answer"] }
  ]
}
```

- `answer` for `mcq` is the **index** of the right option, starting at 0.
- `fill` answers ignore case, extra spaces, ZWNJ, and Persian vs. English digits.
- Add `"speak": "English text"` to a question to have it read aloud (English course).
- Children's alphabet only: `{ "type": "trace", "prompt": "…", "letter": "A", "level": 1, "speak": "A", "emoji": "🍎" }`
  has the child draw the letter with a finger (strokes in `src/lib/strokes.ts`); `level` 1 is full help (grey
  letter, numbered start dot, arrows, dotted guide, a demo), 2 a faint outline and the start dot, 3 no help. A section
  with `"letter": { "upper": "A", "lower": "a", "word": "apple", "emoji": "🍎" }` is shown as "meet the letter".
- Keep the **same number of practice questions** in `fa.json` and `ps.json`.

4. Run `npm run check:content`. The error message names the file and the field to fix.

### Style for lesson text

- Short sentences, friendly tone, one idea per screen.
- Afghan examples: places, food, names, and daily life learners recognise.
- Use Persian vocabulary as spoken in Afghanistan (for example کمپیوتر, مکتب, صنف), not Iranian Persian (رایانه, مدرسه, کلاس).
- Pashto text should be checked by a native speaker; mark your PR "needs Pashto review" if you are not one.
- Never copy text from copyrighted books or sites.

### Reviewing translations

Reviews are as valuable as new lessons. Open a lesson's `ps.json` or `fa.json`, fix anything unnatural, and say in the PR what you changed.

## Working on the app

- React 19 + TypeScript + Vite; state in `src/store.ts` (Zustand); interface text in `src/i18n/ui.ts`.
- Keep it offline-first: no runtime requests to external servers or CDNs.
- Run `npm run typecheck`, `npm test` and `npm run build` before opening a PR.
- Bump nothing by hand for caching; the service worker updates itself on each release.

## How to Contribute

### 1. Fork the Repository

Create a fork of the Barfi repository.

### 2. Clone Your Fork

Clone your fork to your local machine.

### 3. Create a Branch

Create a separate branch for your contribution.

Use descriptive branch names such as:

- `fix/issue-description`
- `feat/feature-name`
- `docs/documentation-update`

### 4. Make Your Changes

- Keep changes focused and maintainable.
- Follow the existing code style and project conventions.
- Avoid introducing unnecessary dependencies.
- Update documentation when necessary.
- Add or update tests when applicable.

### 5. Commit Your Changes

Use clear and descriptive commit messages.

Examples:

- `fix: resolve navigation issue`
- `feat: add export functionality`
- `docs: update installation guide`

### 6. Submit a Pull Request

Submit a Pull Request to the original Barfi repository.

Your Pull Request should:

- Clearly explain what you changed.
- Explain why the change is needed.
- Reference related issues, if applicable.
- Include screenshots when they help explain visual changes.
- Ensure existing tests pass, when applicable.

## Reporting Bugs

If you discover a bug, open an issue and include steps to reproduce it, expected behavior, actual behavior, and relevant information.

## Suggesting Features

Feature suggestions are welcome.

Please open an issue describing:

- The problem you want to solve.
- Your proposed solution.
- Why the feature would be useful.

## Documentation Contributions

Documentation improvements are valuable.

You can contribute by correcting errors, improving explanations, adding examples, or making documentation easier to understand.

## Contribution Guidelines

- Be respectful and follow the project's Code of Conduct.
- Do not submit malicious, unauthorized, or harmful code.
- Do not include secrets, credentials, or private information.
- Do not submit changes that violate applicable laws or third-party rights.
- Only contribute material that you have the right to submit.

## License

By submitting a contribution, you acknowledge that your contribution will be distributed under the license applicable to Barfi, as defined by the project maintainers.

Please review the project's LICENSE file before contributing.

## Questions

If you have questions about contributing, open an issue or use the project's available discussion channels.

Thank you for contributing to Barfi!
