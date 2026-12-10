/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { List } from 'immutable';
import { getServerContext, Query } from '@labkey/api';

import { TEST_FOLDER_CONTAINER, TEST_PROJECT_CONTAINER } from '../containerFixtures';

import {
    EXPERIMENTAL_PRODUCT_ALL_FOLDER_LOOKUPS,
    EXPERIMENTAL_PRODUCT_FOLDER_DATA_LISTING_SCOPED,
} from '../app/constants';

import { ModuleContext } from '../components/base/ServerContext';
import { SchemaQuery } from '../../public/SchemaQuery';

import {
    getContainerFilter,
    getContainerFilterForFolder,
    getContainerFilterForLookups,
    getQueryDetails,
    includesLookupColumns,
    invalidateFullQueryDetailsCache,
    invalidateQueryDetailsCache,
    isSelectRowMetadataRequired,
    Renderers,
    splitRowsByContainer,
} from './api';

jest.mock('@labkey/api', () => {
    const actual = jest.requireActual('@labkey/api');
    return { ...actual, Query: { ...actual.Query, getQueryDetails: jest.fn() } };
});

describe('api', () => {
    describe('applyDetailRenderer', () => {
        test('various types', () => {
            expect(
                Renderers.applyDetailRenderer({}, { multiValue: false, type: 'text', friendlyType: 'text' }, {})
            ).toBeUndefined();
            expect(
                Renderers.applyDetailRenderer({}, { multiValue: true, type: 'text', friendlyType: 'text' }, {})
            ).toBe('MultiValueDetailRenderer');
            expect(Renderers.applyDetailRenderer({}, { type: 'file', friendlyType: 'text' }, {})).toBe(
                'FileColumnRenderer'
            );
            expect(Renderers.applyDetailRenderer({}, { type: 'text', friendlyType: 'file' }, {})).toBe(
                'FileColumnRenderer'
            );
            expect(
                Renderers.applyDetailRenderer({}, { type: 'text', friendlyType: 'text', lookup: {} }, {})
            ).toBeUndefined();
            expect(
                Renderers.applyDetailRenderer(
                    {},
                    { type: 'text', friendlyType: 'text', lookup: { schemaName: 'core', queryName: 'test' } },
                    {}
                )
            ).toBeUndefined();
            expect(
                Renderers.applyDetailRenderer(
                    {},
                    { type: 'text', friendlyType: 'text', lookup: { schemaName: 'core', queryName: 'users' } },
                    {}
                )
            ).toBe('UserDetailsRenderer');
            expect(
                Renderers.applyDetailRenderer(
                    {},
                    { type: 'text', friendlyType: 'text', lookup: { schemaName: 'core', queryName: 'siteusers' } },
                    {}
                )
            ).toBe('UserDetailsRenderer');
        });
    });

    describe('container filter utilities', () => {
        const topFolderPath = TEST_PROJECT_CONTAINER.path;
        const subFolderPath = TEST_FOLDER_CONTAINER.path;

        interface ModuleContextOptions {
            allFolderLookups?: boolean;
            folderDataScoped?: boolean;
            isProductFoldersEnabled?: boolean;
        }

        function moduleContext(options?: ModuleContextOptions): ModuleContext {
            return {
                query: {
                    [EXPERIMENTAL_PRODUCT_ALL_FOLDER_LOOKUPS]: options?.allFolderLookups ?? false,
                    [EXPERIMENTAL_PRODUCT_FOLDER_DATA_LISTING_SCOPED]: options?.folderDataScoped ?? false,
                    isProductFoldersEnabled: options?.isProductFoldersEnabled ?? true,
                },
            };
        }

        test('getContainerFilter', () => {
            expect(
                getContainerFilter(topFolderPath, moduleContext({ isProductFoldersEnabled: false }))
            ).toBeUndefined();
            expect(getContainerFilter(topFolderPath, moduleContext())).toEqual(
                Query.ContainerFilter.currentAndSubfoldersPlusShared
            );
            expect(getContainerFilter(subFolderPath, moduleContext())).toEqual(
                Query.ContainerFilter.currentPlusProjectAndShared
            );
            expect(getContainerFilter(topFolderPath, moduleContext({ allFolderLookups: true }))).toEqual(
                Query.ContainerFilter.allInProjectPlusShared
            );
            expect(getContainerFilter(subFolderPath, moduleContext({ allFolderLookups: true }))).toEqual(
                Query.ContainerFilter.allInProjectPlusShared
            );
        });

        test('getContainerFilterForFolder', () => {
            expect(
                getContainerFilterForFolder(topFolderPath, moduleContext({ isProductFoldersEnabled: false }))
            ).toBeUndefined();
            expect(getContainerFilterForFolder(topFolderPath, moduleContext())).toEqual(
                Query.ContainerFilter.currentAndSubfoldersPlusShared
            );
            expect(getContainerFilterForFolder(subFolderPath, moduleContext())).toEqual(
                Query.ContainerFilter.currentPlusProjectAndShared
            );
            expect(
                getContainerFilterForFolder(
                    topFolderPath,
                    moduleContext({ allFolderLookups: true, folderDataScoped: true })
                )
            ).toEqual(Query.ContainerFilter.allInProjectPlusShared);
            expect(getContainerFilterForFolder(topFolderPath, moduleContext({ folderDataScoped: true }))).toEqual(
                Query.ContainerFilter.currentAndSubfoldersPlusShared
            );
            expect(getContainerFilterForFolder(subFolderPath, moduleContext({ folderDataScoped: true }))).toEqual(
                Query.ContainerFilter.current
            );
        });

        test('getContainerFilterForLookups', () => {
            expect(getContainerFilterForLookups(moduleContext({ isProductFoldersEnabled: false }))).toBeUndefined();
            expect(getContainerFilterForLookups(moduleContext())).toEqual(
                Query.ContainerFilter.currentPlusProjectAndShared
            );
            expect(getContainerFilterForLookups(moduleContext({ allFolderLookups: true }))).toEqual(
                Query.ContainerFilter.allInProjectPlusShared
            );
        });
    });

    test('splitRowsByContainer', () => {
        const rows = [{ container: 'a' }, { container: 'b' }, { container: 'a' }, { container: 'b' }];
        expect(splitRowsByContainer(rows, 'container')).toStrictEqual({
            a: [{ container: 'a' }, { container: 'a' }],
            b: [{ container: 'b' }, { container: 'b' }],
        });
        expect(splitRowsByContainer(rows, 'bogus')).toStrictEqual({
            undefined: [{ container: 'a' }, { container: 'b' }, { container: 'a' }, { container: 'b' }],
        });

        const rows2 = [{ container: undefined }, { container: 'b' }, { container: 'a' }, { container: 'b' }];
        expect(splitRowsByContainer(rows2, 'container')).toStrictEqual({
            undefined: [{ container: undefined }],
            a: [{ container: 'a' }],
            b: [{ container: 'b' }, { container: 'b' }],
        });
    });

    test('includesLookupColumns', () => {
        expect(includesLookupColumns(undefined)).toBe(false);
        expect(includesLookupColumns(null)).toBe(false);
        expect(includesLookupColumns('')).toBe(false);
        expect(includesLookupColumns('/')).toBe(true);
        expect(includesLookupColumns('a')).toBe(false);
        expect(includesLookupColumns('a, b')).toBe(false);
        expect(includesLookupColumns('a/')).toBe(true);
        expect(includesLookupColumns('a/b')).toBe(true);
        expect(includesLookupColumns(['a'])).toBe(false);
        expect(includesLookupColumns(['a', 'b'])).toBe(false);
        expect(includesLookupColumns(['a/b'])).toBe(true);
    });

    test('isSelectRowMetadataRequired', () => {
        // Should default to true -- same as selectRows itself does
        expect(isSelectRowMetadataRequired()).toBe(true);
        expect(isSelectRowMetadataRequired(null)).toBe(true);

        // Should respect explicitly set includeMetadata parameter
        expect(isSelectRowMetadataRequired(true, 'RowId')).toBe(true);
        expect(isSelectRowMetadataRequired(false, 'RowId')).toBe(false);

        expect(isSelectRowMetadataRequired(undefined, '')).toBe(true);
        expect(isSelectRowMetadataRequired(undefined, 'RowId')).toBe(false);
        expect(isSelectRowMetadataRequired(undefined, 'RowId, Name')).toBe(false);
        expect(isSelectRowMetadataRequired(undefined, 'RowId, Name, Some/Lookup')).toBe(true);

        expect(isSelectRowMetadataRequired(undefined, [])).toBe(true);
        expect(isSelectRowMetadataRequired(undefined, ['RowId'])).toBe(false);
        expect(isSelectRowMetadataRequired(undefined, ['RowId', 'Name'])).toBe(false);
        expect(isSelectRowMetadataRequired(undefined, ['RowId', 'Name', 'Some/Lookup'])).toBe(true);
    });

    describe('getQueryDetails cache', () => {
        const schemaQuery = new SchemaQuery('samples', 'Blood');
        const queryDetailsSpy = jest.mocked(Query.getQueryDetails);

        beforeEach(() => {
            invalidateFullQueryDetailsCache();
            queryDetailsSpy.mockClear();
        });

        afterAll(() => {
            invalidateFullQueryDetailsCache();
        });

        test('current container shares the no-path request', () => {
            getQueryDetails({ schemaQuery });
            getQueryDetails({ schemaQuery, containerPath: getServerContext().container.path });
            getQueryDetails({ schemaQuery, containerPath: 'defaulttestcontainer/' });
            getQueryDetails({ schemaQuery, containerPath: getServerContext().container.id });
            expect(queryDetailsSpy).toHaveBeenCalledTimes(1);
        });

        test('other containers get their own request', () => {
            getQueryDetails({ schemaQuery });
            getQueryDetails({ schemaQuery, containerPath: '/Other Project' });
            getQueryDetails({ schemaQuery, containerPath: 'other project/' });
            getQueryDetails({ schemaQuery, containerPath: '/' });
            expect(queryDetailsSpy).toHaveBeenCalledTimes(3);
        });

        test('invalidating the query clears every container', () => {
            getQueryDetails({ schemaQuery, containerPath: getServerContext().container.path });
            getQueryDetails({ schemaQuery, containerPath: '/Other Project' });
            invalidateQueryDetailsCache(schemaQuery);
            getQueryDetails({ schemaQuery });
            getQueryDetails({ schemaQuery, containerPath: '/Other Project' });
            expect(queryDetailsSpy).toHaveBeenCalledTimes(4);
        });
    });
});
