/*
 * Copyright (c) 2025-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { execFileSync } from 'node:child_process';
import diff from 'eslint-plugin-diff';
import importPlugin from 'eslint-plugin-import';
import perfectionist from 'eslint-plugin-perfectionist';
import pluginReact from 'eslint-plugin-react';
import pluginReactHooks from 'eslint-plugin-react-hooks';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import typeScriptESLint from 'typescript-eslint';

// Opt-in, or editors and plain `eslint` would silently hide problems on unchanged lines.
const lintDiff = process.env.LABKEY_LINT_DIFF;
if (lintDiff === 'branch' && !process.env.ESLINT_PLUGIN_DIFF_COMMIT) {
    process.env.ESLINT_PLUGIN_DIFF_COMMIT = execFileSync('git', ['merge-base', 'origin/develop', 'HEAD'], {
        encoding: 'utf8',
    }).trim();
}

export default defineConfig([
    globalIgnores([
        '**/dist/**',
        '**/__mocks__/**',
        '**/node_modules/**',
        '**/*.config.js',
        '**/*.d.ts',
        '**/*.mjs',
        '**/*.spec.ts',
        '**/*.spec.tsx',
    ]),
    typeScriptESLint.configs.recommended,
    typeScriptESLint.configs.stylistic,
    pluginReact.configs.flat.recommended,
    pluginReactHooks.configs.flat['recommended-latest'],
    {
        settings: {
            react: {
                // Avoids "Warning: React version not specified in eslint-plugin-react settings"
                // Note, specifying "detect" results in linting errors. Specifying version explicitly.
                version: '18.3',
            },
        },
    },
    perfectionist.configs['recommended-natural'],
    prettierRecommended,
    {
        files: ['src/**/*.{ts,tsx}'],
        extends: [importPlugin.flatConfigs.recommended, importPlugin.flatConfigs.typescript],
        languageOptions: { globals: globals.browser },
        rules: {
            '@typescript-eslint/array-type': 'warn',
            '@typescript-eslint/consistent-generic-constructors': 'warn',
            '@typescript-eslint/consistent-indexed-object-style': 'warn',
            '@typescript-eslint/consistent-type-definitions': 'off',
            '@typescript-eslint/no-empty-function': 'warn',
            '@typescript-eslint/no-empty-object-type': 'warn',
            '@typescript-eslint/no-explicit-any': 'warn',
            '@typescript-eslint/no-inferrable-types': 'warn',
            '@typescript-eslint/no-unused-vars': 'warn',
            '@typescript-eslint/prefer-for-of': 'warn',
            'import/no-cycle': 'warn',
            'no-var': 'warn',
            'perfectionist/sort-array-includes': 'off',
            'perfectionist/sort-classes': 'off',
            'perfectionist/sort-enums': 'warn',
            'perfectionist/sort-exports': 'warn',
            'perfectionist/sort-heritage-clauses': 'warn',
            'perfectionist/sort-imports': 'off',
            'perfectionist/sort-interfaces': 'warn',
            'perfectionist/sort-intersection-types': 'warn',
            'perfectionist/sort-jsx-props': 'warn',
            'perfectionist/sort-modules': 'off',
            'perfectionist/sort-named-exports': 'warn',
            'perfectionist/sort-named-imports': 'warn',
            'perfectionist/sort-objects': 'off',
            'perfectionist/sort-sets': 'warn',
            'perfectionist/sort-switch-case': 'warn',
            'perfectionist/sort-union-types': 'warn',
            'perfectionist/sort-variable-declarations': 'warn',
            'prefer-const': 'warn',
            'prettier/prettier': ['warn', {
                // https://prettier.io/docs/options.html
                arrowParens: 'avoid',
                bracketSpacing: true,
                endOfLine: 'auto',
                insertPragma: false,
                jsxBracketSameLine: false,
                jsxSingleQuote: false,
                printWidth: 120,
                proseWrap: 'never',
                quoteProps: 'as-needed',
                semi: true,
                singleQuote: true,
                tabWidth: 4,
                trailingComma: 'es5',
                useTabs: false,
            }],
            'react/display-name': 'warn',
            'react/no-unescaped-entities': 'off',
            'react/prop-types': 'off',
            'react-hooks/set-state-in-effect': 'off',
        },
    },
    lintDiff ? diff.configs['flat/diff'] : [],
]);
