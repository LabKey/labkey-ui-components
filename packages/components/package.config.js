/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
const { merge } = require('rspack-merge');
const baseConfig = require('./node_modules/@labkey/build/configs/package.config');

module.exports = merge(baseConfig, {
    entry: {
        components: './src/index.ts',
    },
    output: {
        filename: '[name].js',
    },
    // CodeEditor's languages share @codemirror/language with the app, so they must resolve from its node_modules too.
    externals: [
        '@codemirror/lang-json',
        '@codemirror/legacy-modes/mode/clike',
        '@codemirror/legacy-modes/mode/groovy',
        '@codemirror/legacy-modes/mode/javascript',
        '@codemirror/legacy-modes/mode/perl',
        '@codemirror/legacy-modes/mode/r',
        '@codemirror/legacy-modes/mode/xml',
    ],
});
