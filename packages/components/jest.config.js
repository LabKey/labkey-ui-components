/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
// Run all tests with timezone set to UTC
// https://stackoverflow.com/a/56482581
process.env.TZ = 'UTC';

const CONTEXT_PATH = '/labkey';
const CONTAINER_PATH = '/DefaultTestContainer';

let tsJestOptions;
if (process.env.JEST_TYPE_CHECK === 'false') {
    tsJestOptions = { tsconfig: 'node_modules/@labkey/build/configs/tsconfig.test.json' };
} else {
    const ROOT_DIR = __dirname.replace(/\\/g, '/');
    tsJestOptions = {
        tsconfig: 'tsconfig.json',
        diagnostics: { exclude: [`${ROOT_DIR}/src/test/jest.polyfills.ts`, '**/__mocks__/**'] },
    };
}

module.exports = {
    globals: {
        LABKEY: {
            contextPath: CONTEXT_PATH,
            devMode: false,
            container: {
                id: 'e28ed3a3-4d74-103b-9678-6554da263543',
                path: CONTAINER_PATH,
                parentId: '01b94403-4179-1039-a799-ea54f212702c',
                parentPath: '/ParentTestContainer',
                formats: {
                    dateFormat: "yyyy-MM-dd",
                    dateTimeFormat: "yyyy-MM-dd HH:mm",
                    timeFormat: "HH:mm"
                }
            },
            project: {
                rootId: 'ROOTID'
            },
            user: {
                id: 1004
            },
            helpLinkPrefix: 'https://www.labkey.org/Documentation/wiki-page.view?name=',
            moduleContext: {
                study: {
                    subject: {
                        nounPlural: 'Participants',
                        tableName: 'Participant',
                        nounSingular: 'Participant',
                        columnName: 'ParticipantId'
                    },
                    timepointType: 'VISIT'
                },
                // Makes tests appear to be running within an SM app
                samplemanagement: {},
                core : { primaryApplicationId: "SampleManager", productKey: "sampleManagerStarter" }
            }
        },
    },
    moduleFileExtensions: ['ts', 'tsx', 'js'],
    roots: ['<rootDir>'],
    setupFiles: [
        './src/test/jest.polyfills.ts'
    ],
    setupFilesAfterEnv: [
        './src/test/jest.setup.ts'
    ],
    testEnvironment: 'jsdom',
    // ActionURL parses the controller, action, and container from this path.
    testEnvironmentOptions: { url: `http://localhost${CONTEXT_PATH}${CONTAINER_PATH}/samplemanager-app.view` },
    testPathIgnorePatterns: [
        '/node_modules/'
    ],
    testRegex: '(\\.(test))\\.(ts|tsx)$',
    testResultsProcessor: 'jest-teamcity-reporter',
    transform: {
        '^.+\\.tsx?$': [
            'ts-jest',
            tsJestOptions,
        ],
    },
};
