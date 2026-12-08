# Teardown — Mechanical Engineering Self-Study

An interactive learning companion for exploring mechanical systems through 3D visualizations, engineering principles, and progressively deeper mathematics.

**Live site:** [teardown-3bhepszc.manus.space](https://teardown-3bhepszc.manus.space)

> The learning interface and lesson content are primarily in Traditional Chinese.

## What’s inside

- **10 chapters and 151 lessons** covering landmark inventions, everyday devices, factory equipment, recreation, transportation, personal and speculative machines, and environmental technologies.
- **Interactive 3D mechanical learning:** explore machine structures, components, and operating principles through visual models and guided explanations.
- **A searchable lesson catalog** for finding a machine or topic across the collection.
- **A progressive engineering curriculum:** six learning levels spanning elementary foundations through doctoral-level study.
- **Math and physics for every lesson:** three topic-specific formulas, explanations, and a worked example with step-by-step reasoning.

## Run locally

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

Vite prints the local development URL when the server starts. To create a production build:

```bash
npm run build
```

To regenerate the model/course profiles from the source specifications:

```bash
npm run build:profiles
```

## Project layout

- `src/` — React application and interactive learning interface.
- `model-specs/` — detailed mechanical model specifications for the 151 lessons.
- `math-courses/` — lesson formulas, examples, and level-specific curriculum content.
- `public/model-specs/` — model profiles served to the browser.
- `scripts/build-model-profiles.mjs` — profile generation and validation script.

## Built with

React, Vite, and Three.js, with Lucide icons.

## License

See [`TEARDOWN-LICENSE`](./TEARDOWN-LICENSE) for the repository’s license terms.
