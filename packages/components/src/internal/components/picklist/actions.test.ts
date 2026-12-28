/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { Filter } from '@labkey/api';

import { selectDistinctRows } from '../../query/api';

import { executeSql } from '../../query/executeSql';
import { selectRows } from '../../query/selectRows';

import { getPicklistCountsBySampleType, getPicklistFromId, getSamplesNotInList } from './actions';

jest.mock('../../query/api', () => ({
    ...jest.requireActual('../../query/api'),
    selectDistinctRows: jest.fn(),
}));

jest.mock('../../query/executeSql', () => ({ executeSql: jest.fn() }));
jest.mock('../../query/selectRows', () => ({
    ...jest.requireActual('../../query/selectRows'),
    selectRows: jest.fn(),
}));

describe('picklist name in SQL', () => {
    const name = 'a/b "c" $S';

    beforeEach(() => {
        (executeSql as jest.Mock).mockReset().mockResolvedValue({ rows: [] });
    });

    test('getPicklistCountsBySampleType', async () => {
        await getPicklistCountsBySampleType(name);
        expect((executeSql as jest.Mock).mock.calls[0][0].sql).toContain('FROM lists."a/b ""c"" $S" p');
    });

    test('getPicklistFromId', async () => {
        (selectRows as jest.Mock).mockResolvedValue({ rows: [{ name: { value: name } }] });
        await getPicklistFromId(1);
        expect((executeSql as jest.Mock).mock.calls[0][0].sql).toContain('FROM "a/b ""c"" $S" p');
    });
});

describe('getSamplesNotInList', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('queries only the ids being added', async () => {
        (selectDistinctRows as jest.Mock).mockResolvedValue({ values: [] });

        await getSamplesNotInList('myList', [1, 2, 3]);

        expect(selectDistinctRows).toHaveBeenCalledTimes(1);
        const options = (selectDistinctRows as jest.Mock).mock.calls[0][0];
        expect(options.column).toBe('SampleID');
        expect(options.queryName).toBe('myList');
        expect(options.schemaName).toBe('lists');
        expect(options.filterArray).toHaveLength(1);
        expect(options.filterArray[0].getColumnName()).toBe('SampleID');
        expect(options.filterArray[0].getFilterType().getURLSuffix()).toBe(Filter.Types.IN.getURLSuffix());
        expect(options.filterArray[0].getValue()).toEqual([1, 2, 3]);
    });

    test('excludes ids already on the picklist', async () => {
        (selectDistinctRows as jest.Mock).mockResolvedValue({ values: [2, 3] });

        expect(await getSamplesNotInList('myList', [1, 2, 3, 4])).toEqual([1, 4]);
    });

    test('keeps every id when the picklist holds none of them', async () => {
        (selectDistinctRows as jest.Mock).mockResolvedValue({ values: [] });

        expect(await getSamplesNotInList('myList', [1, 2])).toEqual([1, 2]);
    });

    test('drops every id when the picklist holds them all', async () => {
        (selectDistinctRows as jest.Mock).mockResolvedValue({ values: [1, 2] });

        expect(await getSamplesNotInList('myList', [1, 2])).toEqual([]);
    });

    // the dedup compares with Set.has, which is type-strict: string ids would make every sample look absent and
    // re-insert rows the list already holds
    test('compares the returned ids as numbers', async () => {
        (selectDistinctRows as jest.Mock).mockResolvedValue({ values: [2] });

        const notInList = await getSamplesNotInList('myList', [1, 2]);
        expect(notInList).toEqual([1]);
        expect(notInList).not.toContain(2);
    });

    test('does not query for an empty id list', async () => {
        expect(await getSamplesNotInList('myList', [])).toEqual([]);
        expect(selectDistinctRows).not.toHaveBeenCalled();
    });
});
