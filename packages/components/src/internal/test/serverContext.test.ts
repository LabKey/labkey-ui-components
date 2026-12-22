/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { getServerContext } from '@labkey/api';

import { TEST_FOLDER_CONTAINER, TEST_PROJECT_CONTAINER } from '../containerFixtures';

import { setTestServerContext } from './serverContext';

// Each pair of tests relies on jest.setup.ts restoring the server context between them, so order matters.
describe('setTestServerContext', () => {
    const { container, moduleContext } = getServerContext();

    test('replaces existing keys', () => {
        const premium = { api: { moduleNames: ['premium'] } };
        setTestServerContext({ container: TEST_PROJECT_CONTAINER, moduleContext: premium });
        expect(getServerContext().container).toBe(TEST_PROJECT_CONTAINER);
        expect(getServerContext().moduleContext).toBe(premium);
    });

    test('restores existing keys after the test', () => {
        expect(getServerContext().container).toBe(container);
        expect(getServerContext().moduleContext).toBe(moduleContext);
    });

    test('rejects keys missing from the LABKEY global', () => {
        expect(() => setTestServerContext({ vis: {} })).toThrow('Property `vis` does not exist in the provided object');
    });

    test('replaces a key more than once', () => {
        setTestServerContext({ container: TEST_PROJECT_CONTAINER });
        setTestServerContext({ container: TEST_FOLDER_CONTAINER });
        expect(getServerContext().container).toBe(TEST_FOLDER_CONTAINER);
    });

    test('restores the original after repeated overrides', () => {
        expect(getServerContext().container).toBe(container);
    });

    test('builds overrides from the current server context', () => {
        setTestServerContext({ moduleContext: { api: { moduleNames: ['core'] } } });
        setTestServerContext(ctx => ({ moduleContext: { ...ctx.moduleContext, query: {} } }));
        expect(getServerContext().moduleContext).toStrictEqual({ api: { moduleNames: ['core'] }, query: {} });
    });

    test('restores the original after a function override', () => {
        expect(getServerContext().moduleContext).toBe(moduleContext);
    });
});
