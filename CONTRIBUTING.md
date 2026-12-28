# Contributing to scribbl

## Set up

Follow [Run it locally](README.md#run-it-locally). All work happens in `scribbl/`; `blog-platform/` is an earlier version and takes no changes.

## Make a change

1. For anything bigger than a small fix, open an issue first so we can agree on the approach.
2. Create a branch from `main`.
3. Add or update a test in `scribbl/tests/` when behaviour changes.
4. Run `npm test` in `scribbl/`. Every test should pass.
5. Open a pull request that says what changed and why. Add a screenshot for visual changes.

## Good to know

- The database code supports both SQLite and Postgres. A schema change goes in both `schema.sql` and `schema.pg.sql`.
- `views/partials/collage-item.ejs` and `renderItem()` in `public/assets/scrapbook.js` draw the same scrapbook pieces. Keep them in step.
- The Content Security Policy blocks inline scripts, so client code goes in `public/assets/`.

## Report a bug

Open an issue with the steps, what you expected and what happened. For a security problem, don't post the details publicly: open an issue that only asks for a private contact.
