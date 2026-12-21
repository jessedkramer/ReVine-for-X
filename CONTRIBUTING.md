# Contributing to ReVine for X

Thanks for helping out! ReVine is a small project, so keep it simple.

## Reporting a bug

X changes its website often, and that can break ReVine. When you open an
[issue](https://github.com/jessedkramer/ReVine-for-X/issues), please include:

- your browser and its version,
- the ReVine version (shown on your extensions page),
- what you did, what you expected, and what happened instead,
- a screenshot or short screen recording if you can.

## Working on the code

1. Fork and clone the repository.
2. Load the `x-swipe` folder as an unpacked extension (see the README).
3. Make your change, then click the reload icon on the extensions page and refresh x.com.

There is no build step: the extension is plain JavaScript and CSS.

Guidelines:

- **Work with X's page, not against it.** ReVine restyles and extends X's own video
  viewer. Prefer finding elements by stable attributes (icons, `aria-label`, roles)
  over long class chains, so a change still works in every language.
- **No network requests, no tracking, no new permissions.** That is a promise in the README.
- **Keep the look calm.** White, black and X's own colours; no X blue in the feed.
- **Comments and UI text in English.**
- Internal class names and storage keys use the prefix `xloops-` (from an early
  project name). Keep using it so existing settings keep working.

## Pull requests

- Keep each pull request to one change, and describe what it does and how you tested it.
- Add a line to `CHANGELOG.md` under "Unreleased".
- If you change the extension, bump `version` in `x-swipe/manifest.json` only when preparing a release.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
