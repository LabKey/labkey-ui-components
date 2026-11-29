#!/usr/bin/env node
/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const [mode, ...eslintArgs] = process.argv.slice(2);
if (mode !== 'local' && mode !== 'branch') {
    console.error('Usage: labkey-lint-diff <local|branch> [eslint options and paths]');
    process.exit(2);
}

// Also keep auto-fixable problems anywhere in a changed file, so --fix cleans up files you touch.
const env = { ESLINT_PLUGIN_DIFF_INCLUDE_FIXES: 'true', ...process.env, LABKEY_LINT_DIFF: mode };
if (mode === 'branch' && !env.ESLINT_PLUGIN_DIFF_COMMIT) {
    try {
        env.ESLINT_PLUGIN_DIFF_COMMIT = execFileSync('git', ['merge-base', 'origin/develop', 'HEAD'], {
            encoding: 'utf8',
        }).trim();
    } catch {
        console.error('No merge-base with origin/develop; set ESLINT_PLUGIN_DIFF_COMMIT to the base commit.');
        process.exit(2);
    }
}

// eslint-plugin-diff fully lints anything git doesn't track, including gitignored build output like resources/web/gen.
const ignoreArgs = execFileSync('git', ['ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'], {
    encoding: 'utf8',
})
    .split('\0')
    .filter(Boolean)
    .flatMap(path => ['--ignore-pattern', path]);

// eslint's package exports hide bin/eslint.js, but expose package.json, which names it.
const require = createRequire(import.meta.url);
const eslintPackageJson = require.resolve('eslint/package.json');
const eslintBin = join(dirname(eslintPackageJson), require(eslintPackageJson).bin.eslint);

const { status } = spawnSync(process.execPath, [eslintBin, ...ignoreArgs, ...eslintArgs], { env, stdio: 'inherit' });
process.exit(status ?? 1);
