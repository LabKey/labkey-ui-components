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

## Linting only changed lines

Set `LABKEY_LINT_DIFF` to limit reported problems to changed lines (via [eslint-plugin-diff](https://github.com/paleite/eslint-plugin-diff)):

- `local`: uncommitted changes, staged or not, compared to `HEAD`.
- `branch`: everything since the branch forked from `origin/develop`, including uncommitted changes. Set `ESLINT_PLUGIN_DIFF_COMMIT` to use a different base (e.g. a release branch).

```json
"lint-precommit": "cross-env LABKEY_LINT_DIFF=local eslint",
"lint-branch": "cross-env LABKEY_LINT_DIFF=branch eslint"
```

`eslint --fix` in this mode only fixes changed lines; set `ESLINT_PLUGIN_DIFF_INCLUDE_FIXES=true` to fix whole changed files.
