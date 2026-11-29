# @labkey/eslint-config

This package contains a shareable ESLint configuration with TypeScript, React, and Prettier support.

## Installation

```sh
# Using npm
npm install @labkey/eslint-config --save-dev
```

## Usage

The configuration is provided as an ESLint [flat config](https://eslint.org/docs/latest/use/configure/configuration-files).
Re-export it from your project's `eslint.config.mjs`:

```js
export { default } from '@labkey/eslint-config';
```

## Linting only changed code

`labkey-lint-diff` runs ESLint on changed files but reports only problems on changed lines, plus auto-fixable problems anywhere in those files so `--fix` cleans up files you touch (via [eslint-plugin-diff](https://github.com/paleite/eslint-plugin-diff)). Arguments after the mode are passed to ESLint.

```sh
npx labkey-lint-diff local          # uncommitted changes, staged or not, compared to HEAD
npx labkey-lint-diff branch --fix   # everything since the branch forked from origin/develop, including uncommitted changes
npx labkey-lint-diff local src/internal/components/domainproperties
```

- Set `ESLINT_PLUGIN_DIFF_COMMIT` to use a different base for `branch` (e.g. a release branch).
- Set `ESLINT_PLUGIN_DIFF_INCLUDE_FIXES=false` to limit reporting and `--fix` to changed lines only.
