/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { getServerContext, LabKey } from '@labkey/api';

const replacedProperties: jest.ReplaceProperty<unknown>[] = [];

/**
 * Replaces the given keys of getServerContext() with jest.replaceProperty until the current test ends, so each key
 * must already exist on the LABKEY global in jest.config.js. Pass a function to build the overrides from the current
 * server context.
 */
export function setTestServerContext(overrides: ((current: LabKey) => Partial<LabKey>) | Partial<LabKey>): void {
    const serverContext = getServerContext();
    let values = overrides;
    if (typeof values === 'function') {
        values = values(serverContext);
    }
    Object.entries(values).forEach(([key, value]) => {
        replacedProperties.push(jest.replaceProperty(serverContext, key as keyof LabKey, value));
    });
}

/** Call from a Jest setup file so a setTestServerContext() in one test doesn't carry into the next. */
export function restoreTestServerContextAfterEach(): void {
    afterEach(() => {
        replacedProperties.splice(0).forEach(replaced => replaced.restore());
    });
}
