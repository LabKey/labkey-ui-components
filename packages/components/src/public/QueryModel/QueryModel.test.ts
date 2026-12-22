/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { Filter } from '@labkey/api';

import { makeQueryInfo } from '../../internal/test/testHelpers';
import mixturesQueryInfo from '../../test/data/mixtures-getQueryDetails.json';
import { ExtendedMap } from '../ExtendedMap';

import { SchemaQuery } from '../SchemaQuery';
import { QueryInfo } from '../QueryInfo';
import { LoadingState } from '../LoadingState';
import { QuerySort } from '../QuerySort';
import { GRID_CHECKBOX_OPTIONS } from '../../internal/constants';

import { ViewInfo } from '../../internal/ViewInfo';

import { getQueryParams } from '../../internal/util/URL';

import {
    createQueryModelId,
    DEFAULT_MAX_COUNT,
    DEFAULT_MAX_ROWS,
    DEFAULT_OFFSET,
    flattenValuesFromRow,
    locationHasQueryParamSettings,
    QueryConfig,
    QueryModel,
    queryParametersFromSearchParams,
} from './QueryModel';
import { makeTestQueryModel } from './testUtils';

const SCHEMA_QUERY = new SchemaQuery('exp.data', 'mixtures');
let QUERY_INFO: QueryInfo;
const ROWS = {
    '0': {
        RowId: { value: 0 },
        Data: { value: 100 },
    },
    '1': {
        RowId: { value: 1 },
        Data: { values: 200 },
    },
};
const ORDERED_ROWS = ['0', '1'];

beforeAll(() => {
    // Have to instantiate QUERY_INFO here because it relies on initQueryGridState being called first.
    QUERY_INFO = makeQueryInfo(mixturesQueryInfo);
});

describe('QueryModel', () => {
    test('Instantiate Model no SchemaQuery', () => {
        expect(() => {
            new QueryModel({} as QueryConfig);
        }).toThrow('schemaQuery is required to instantiate a QueryModel');
    });

    test('SchemaQuery', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.schemaName).toEqual('exp.data');
        expect(model.queryName).toEqual('mixtures');
        expect(model.viewName).toEqual(undefined);
        // Auto-generated model ids are based off of the SchemaQuery in the QueryConfig
        expect(model.id).toEqual('exp$Pdata.mixtures');
        const schemaQuery = new SchemaQuery('exp.data', 'mixtures', 'someViewName');
        model = new QueryModel({ schemaQuery });
        expect(model.viewName).toEqual('someViewName');
        model = new QueryModel({ id: 'custom', schemaQuery: SCHEMA_QUERY });
        expect(model.id).toEqual('custom');
    });

    test('isLoading', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.isLoading).toEqual(true);
        model = model.mutate({ queryInfoLoadingState: LoadingState.LOADING });
        expect(model.isLoading).toEqual(true);
        model = model.mutate({ queryInfoLoadingState: LoadingState.LOADED });
        expect(model.isLoading).toEqual(true);
        model = model.mutate({ rowsLoadingState: LoadingState.LOADING });
        expect(model.isLoading).toEqual(true);
        model = model.mutate({ rowsLoadingState: LoadingState.LOADED });
        expect(model.isLoading).toEqual(false);
    });

    test('isQueryInfoLoaded', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.isQueryInfoLoaded).toEqual(false);
        model = model.mutate({ queryInfoLoadingState: LoadingState.LOADING });
        expect(model.isQueryInfoLoaded).toEqual(false);
        model = model.mutate({ queryInfoLoadingState: LoadingState.LOADED });
        expect(model.isQueryInfoLoaded).toEqual(true);
        model = model.mutate({ queryInfoError: 'Oh no!' });
        expect(model.isQueryInfoLoaded).toEqual(false);
    });

    test('Pagination', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({
            maxRows: 20,
            offset: 0,
            rowCount: 661,
        });

        model = model.mutate({ rows: {} });
        expect(model.pageCount).toEqual(34);
        expect(model.lastPageOffset).toEqual(660);
        expect(model.currentPage).toEqual(1);
        expect(model.isFirstPage).toEqual(true);
        expect(model.isLastPage).toEqual(false);

        model = model.mutate({ offset: 40 });
        expect(model.currentPage).toEqual(3);
        expect(model.isFirstPage).toEqual(false);
        expect(model.isLastPage).toEqual(false);

        model = model.mutate({ offset: 660 });
        expect(model.isFirstPage).toEqual(false);
        expect(model.isLastPage).toEqual(true);
    });

    test('maxCount', () => {
        // defaults to the cap, and rowCountCapped starts false
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.maxCount).toEqual(DEFAULT_MAX_COUNT);
        expect(model.rowCountCapped).toEqual(false);

        // explicit config values pass through, including 0 to request an exact count
        expect(new QueryModel({ schemaQuery: SCHEMA_QUERY, maxCount: 500 }).maxCount).toEqual(500);
        expect(new QueryModel({ schemaQuery: SCHEMA_QUERY, maxCount: 0 }).maxCount).toEqual(0);
    });

    test('isLastPage with capped rowCount', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({
            maxRows: 20,
            offset: 660,
            rowCount: 661,
            rows: {},
        });
        // on the true last page normally
        expect(model.isLastPage).toEqual(true);
        // a capped rowCount is only a floor, so paging forward stays available
        expect(model.mutate({ rowCountCapped: true }).isLastPage).toEqual(false);
    });

    test('selectedState with capped rowCount', () => {
        // selectedOnPage (2) === rowCount (2) but not every visible row is selected
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({
            rows: { '1': { test: 1 }, '2': { test: 2 }, '3': { test: 3 } },
            orderedRows: ['1', '2', '3'],
            selections: new Set(['1', '2']),
            rowCount: 2,
            maxRows: 20,
            queryInfoLoadingState: LoadingState.LOADED,
            rowsLoadingState: LoadingState.LOADED,
        });
        // an exact rowCount matching the selection count reads as ALL
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.ALL);
        // a capped rowCount is only a floor, so it can't establish ALL: 2 of 3 visible selected is SOME
        expect(model.mutate({ rowCountCapped: true }).selectedState).toBe(GRID_CHECKBOX_OPTIONS.SOME);
    });

    test('paginationData includes rowCountCapped', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({ rowCountCapped: true });
        expect(model.paginationData.rowCountCapped).toEqual(true);
    });

    test('Data', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({
            orderedRows: ORDERED_ROWS,
            rows: ROWS,
        });
        const gridData = model.gridData;
        expect(gridData.length).toEqual(2);
        expect(gridData[0]).toBe(ROWS['0']);
        expect(gridData[1]).toBe(ROWS['1']);
        expect(model.hasData).toEqual(true);
    });

    test('Data getRow', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({
            orderedRows: ORDERED_ROWS,
            rows: ROWS,
        });
        expect(model.getRow().RowId.value).toBe(0);
        expect(model.getRow('0').RowId.value).toBe(0);
        expect(model.getRow('1').RowId.value).toBe(1);
    });

    test('Sorts', () => {
        const sorts = [new QuerySort({ fieldKey: 'RowId', dir: '-' }), new QuerySort({ fieldKey: 'Data', dir: '+' })];
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY, sorts });
        expect(() => model.sortString).toThrow('Cannot construct sort string, no QueryInfo available');
        model = model.mutate({ queryInfo: QUERY_INFO });
        expect(model.sortString).toEqual('-RowId,+Data');
    });

    test('Columns', () => {
        const cols = QUERY_INFO.columns;
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(() => model.columnString).toThrow('Cannot construct column string, no QueryInfo available');
        model = model.mutate({ queryInfo: QUERY_INFO });
        expect(model.columnString).toEqual('RowId,Name,Flag,mixtureTypeId,expirationTime,extraTestColumn');
        model = model.mutate({ requiredColumns: ['Name'] });
        expect(model.columnString).toEqual('RowId,Name,Flag,mixtureTypeId,expirationTime,extraTestColumn');
        expect(model.keyColumns).toEqual([cols.get('rowid')]);
        let expectedDisplayCols = [
            cols.get('name'),
            cols.get('flag'),
            cols.get('mixturetypeid'),
            cols.get('expirationtime'),
            cols.get('extratestcolumn'),
        ];
        expect(model.displayColumns).toEqual(expectedDisplayCols);
        // test that column retrieval is not case-sensitive
        expect(model.getColumn('mixturetypeId')).toStrictEqual(cols.get('mixturetypeid'));
        expect(model.getColumn('mixtureTypeId')).toStrictEqual(cols.get('mixturetypeid'));
        // test that retrieval of lookup columns works
        expect(model.getColumn('CreatedBy')).toStrictEqual(cols.get('createdby'));
        expect(model.getColumn('DataClass')).toStrictEqual(cols.get('dataclass'));
        expect(model.getColumn('DataClass/Name')).toStrictEqual(cols.get('dataclass'));

        // Change view to noExtraColumn which should change our expected columns.
        model = model.mutate({
            schemaQuery: new SchemaQuery('exp.data', 'mixtures', 'noExtraColumn'),
        });
        expectedDisplayCols = [
            cols.get('name'),
            cols.get('flag'),
            cols.get('mixturetypeid'),
            cols.get('expirationtime'),
        ];
        expect(model.displayColumns).toEqual(expectedDisplayCols);
        expect(model.columnString).toEqual('RowId,Name,Flag,mixtureTypeId,expirationTime');

        expect(model.getRequestColumnsString(['nAME'])).toEqual('RowId,Name,Flag,mixtureTypeId,expirationTime');
        expect(model.getRequestColumnsString(['OtherField'])).toEqual(
            'RowId,Name,Flag,mixtureTypeId,expirationTime,OtherField'
        );
        expect(model.getRequestColumnsString(['nAME', 'OtherField'])).toEqual(
            'RowId,Name,Flag,mixtureTypeId,expirationTime,OtherField'
        );
        expect(model.getRequestColumnsString(['OtherField', 'Name'], ['mixtureTypeId'])).toEqual(
            'RowId,Name,Flag,expirationTime,OtherField'
        );
    });

    test('SelectedState', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        // not loaded, no data
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.NONE);

        // loaded, no selections
        model = model.mutate({
            rows: { '1': { test: 1 }, '2': { test: 2 }, '3': { test: 3 } },
            orderedRows: ['1', '3', '2'],
            rowCount: 3,
            maxRows: 20,
            queryInfoLoadingState: LoadingState.LOADED,
            rowsLoadingState: LoadingState.LOADED,
        });
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.NONE);

        // loaded, all selected on page but more data
        model = model.mutate({
            selections: new Set(['1', '2', '3']),
            rowCount: 30,
            maxRows: 3,
        });
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.ALL);

        // some selected on page
        model = model.mutate({
            selections: new Set(['2', '3']),
        });
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.SOME);

        // none selected on page
        model = model.mutate({
            selections: new Set(),
        });
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.NONE);

        // all selected, total rows less than a page
        model = model.mutate({
            selections: new Set(['1', '2', '3']),
            rowCount: 3,
            maxRows: 20,
        });
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.ALL);

        // some selected from total less than a page
        model = model.mutate({
            selections: new Set(['3']),
            rowCount: 3,
            maxRows: 33,
        });
        expect(model.selectedState).toBe(GRID_CHECKBOX_OPTIONS.SOME);
    });

    test('hasSelections', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.hasSelections).toBeFalsy();
        model = model.mutate({ selections: new Set([]) });
        expect(model.hasSelections).toBeFalsy();
        model = model.mutate({ selections: new Set(['1']) });
        expect(model.hasSelections).toBeTruthy();
    });

    test('intSelections', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.intSelections).toBeUndefined();
        model = model.mutate({ selections: new Set([]) });
        expect(model.intSelections).toHaveLength(0);
        // eslint-disable-next-line perfectionist/sort-sets -- the unsorted order is what the test checks
        model = model.mutate({ selections: new Set(['1', '3', '2']) });
        expect(model.intSelections).toHaveLength(3);
        expect(model.intSelections[0]).toBe(1);
        expect(model.intSelections[1]).toBe(3);
        expect(model.intSelections[2]).toBe(2);
    });

    test('getSelectedIds', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY });
        expect(model.getSelectedIds()).toBeUndefined();
        model = model.mutate({ selections: new Set([]) });
        expect(model.getSelectedIds()).toHaveLength(0);
        // eslint-disable-next-line perfectionist/sort-sets -- the unsorted order is what the test checks
        model = model.mutate({ selections: new Set(['1', '3', '2']) });
        expect(model.getSelectedIds()).toHaveLength(3);
        expect(model.getSelectedIds()[0]).toBe('1');
        expect(model.getSelectedIds()[1]).toBe('3');
        expect(model.getSelectedIds()[2]).toBe('2');
        expect(model.getSelectedIds([2, 3])).toHaveLength(1);
        expect(model.getSelectedIds()[0]).toBe('1');
    });

    test('filters', () => {
        const viewName = 'TEST_VIEW';
        const view = ViewInfo.fromJson({
            name: viewName,
            filter: [{ fieldKey: 'c', value: 'testing', op: 'eq' }],
        });
        const queryInfo = new QueryInfo({ views: new ExtendedMap({ [viewName.toLowerCase()]: view }) });
        const sq = new SchemaQuery('exp.data', 'mixtures', viewName);

        const model = makeTestQueryModel(sq, queryInfo).mutate({
            baseFilters: [
                Filter.create('a', null, Filter.Types.ISBLANK),
                Filter.create('replaced', null, Filter.Types.ISBLANK),
            ],
            filterArray: [Filter.create('b', null, Filter.Types.ISBLANK)],
        });

        expect(model.filters).toHaveLength(4);
        expect(model.filters[0].getColumnName()).toBe('a');
        expect(model.filters[1].getColumnName()).toBe('replaced');
        expect(model.filters[2].getColumnName()).toBe('c');
        expect(model.filters[3].getColumnName()).toBe('b');

        expect(model.modelFilters).toHaveLength(3);
        expect(model.modelFilters[0].getColumnName()).toBe('a');
        expect(model.modelFilters[1].getColumnName()).toBe('replaced');
        expect(model.filters[2].getColumnName()).toBe('c');

        expect(model.viewFilters).toHaveLength(1);
        expect(model.viewFilters[0].getColumnName()).toBe('c');

        expect(model.detailFilters).toHaveLength(1);
        expect(model.detailFilters[0].getColumnName()).toBe('replaced');
    });

    test('cancellable', () => {
        let model = new QueryModel({ schemaQuery: SCHEMA_QUERY }).mutate({ queryInfo: QUERY_INFO });
        // Unset, so the request's own default applies
        expect(model.loadRowsConfig.cancellable).toBeUndefined();

        model = new QueryModel({ cancellable: false, schemaQuery: SCHEMA_QUERY }).mutate({ queryInfo: QUERY_INFO });
        expect(model.loadRowsConfig.cancellable).toBe(false);
        expect(model.queryConfig.cancellable).toBe(false);
        expect(model.mutate({ offset: 20 }).loadRowsConfig.cancellable).toBe(false);
    });
});

describe('createQueryModelId', () => {
    test('with/without special characters in schema/query', () => {
        expect(createQueryModelId(new SchemaQuery('samples', 'Blood'))).toBe('samples.Blood');
        expect(createQueryModelId(new SchemaQuery('exp.data', 'participant'))).toBe('exp$Pdata.participant');
        expect(createQueryModelId(new SchemaQuery('samples', 'Blood Plasma'))).toBe('samples.Blood Plasma');
        expect(createQueryModelId(new SchemaQuery('samples', 'Blood/Plasma'))).toBe('samples.Blood$SPlasma');
        expect(createQueryModelId(new SchemaQuery('exp.data', 'Blood/Plasma'))).toBe('exp$Pdata.Blood$SPlasma');
    });
});

describe('flattenValuesFromRow', () => {
    test('missing params', () => {
        expect(JSON.stringify(flattenValuesFromRow(undefined, undefined))).toBe('{}');
        expect(JSON.stringify(flattenValuesFromRow({ test: { value: 123 } }, undefined))).toBe('{}');
        expect(JSON.stringify(flattenValuesFromRow(undefined, ['test']))).toBe('{}');
    });

    test('with values', () => {
        const data = {
            test1: { value: 123, displayValue: 'TEST123' },
            test2: { value: 456 },
            test3: { value: null },
            test4: undefined,
        };

        expect(flattenValuesFromRow(data, Object.keys(data))).toEqual({
            test1: 123,
            test2: 456,
            test3: null,
        });
        expect(flattenValuesFromRow(data, Object.keys(data)).test1).toBe(123);
        expect(flattenValuesFromRow(data, Object.keys(data)).test2).toBe(456);
        expect(flattenValuesFromRow(data, Object.keys(data)).test3).toBe(null);
        expect(flattenValuesFromRow(data, Object.keys(data)).test4).toBeUndefined();
        expect(flattenValuesFromRow(data, Object.keys(data)).test0).toBeUndefined();
    });

    test('with values and colFieldKeyMap', () => {
        const data = {
            'test/1': { value: 123, displayValue: 'TEST123' },
            test$2: { value: 456 },
            'test.3': { value: 789 },
            test4: { value: 101 },
        };

        expect(flattenValuesFromRow(data, Object.keys(data))).toEqual({
            'test/1': 123,
            test$2: 456,
            'test.3': 789,
            test4: 101,
        });

        const colFieldKeyMap = {
            'test/1': 'test$S1',
            test$2: 'test$D2',
            'test.3': 'test$P3',
            test4: 'test4',
        };

        expect(flattenValuesFromRow(data, Object.keys(data), colFieldKeyMap)).toEqual({
            test$S1: 123,
            test$D2: 456,
            test$P3: 789,
            test4: 101,
        });

        const colFieldKeyMapPartial = {
            'test/1': 'test$S1',
            test4: null,
        };

        expect(flattenValuesFromRow(data, Object.keys(data), colFieldKeyMapPartial)).toEqual({
            test$S1: 123,
            test$2: 456,
            'test.3': 789,
            test4: 101,
        });
    });
});

describe('locationHasQueryParamSettings', () => {
    test('no queryParams', () => {
        expect(locationHasQueryParamSettings('test', undefined)).toBe(false);
        expect(locationHasQueryParamSettings('test', new URLSearchParams())).toBe(false);
    });

    test('with matching queryParams', () => {
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.selectedReportIds': '1' }))).toBe(
            true
        );
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.selectedReportIds': '1;2' }))).toBe(
            true
        );
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.view': '1' }))).toBe(true);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.q': '1' }))).toBe(true);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.sort': '1' }))).toBe(true);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.p': '1' }))).toBe(true);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.pageSize': '1' }))).toBe(true);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.col~eq=': '1' }))).toBe(true);
    });

    test('with mismatched prefix', () => {
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.selectedReportIds': '1' }))).toBe(
            false
        );
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.view': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.q': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.sort': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.p': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.pageSize': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('bogus', new URLSearchParams({ 'test.col~eq=': '1' }))).toBe(false);
    });

    test('with mismatched queryParams', () => {
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.reportid': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.reportIdd': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.selectedreportids': '1' }))).toBe(
            false
        );
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.selectedReportIdss': '1' }))).toBe(
            false
        );
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.bogus': '1' }))).toBe(false);
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.col~eq': '1' }))).toBe(true);
    });

    test('query parameters are not settings', () => {
        expect(locationHasQueryParamSettings('test', new URLSearchParams({ 'test.param.Foo': '1' }))).toBe(false);
    });
});

describe('queryParametersFromSearchParams', () => {
    test('no parameters', () => {
        expect(queryParametersFromSearchParams('query', undefined)).toBeUndefined();
        expect(queryParametersFromSearchParams('query', new URLSearchParams())).toBeUndefined();
        expect(
            queryParametersFromSearchParams('query', new URLSearchParams({ 'query.sort': 'Name', 'query.param.': '1' }))
        ).toBeUndefined();
    });

    test('with parameters', () => {
        const searchParams = new URLSearchParams({
            'query.param.Foo': '1',
            'query.param.Bar Baz': 'a;b',
            'other.param.Foo': '2',
            'query.Name~eq': 'x',
        });
        expect(queryParametersFromSearchParams('query', searchParams)).toEqual({ Foo: '1', 'Bar Baz': 'a;b' });
        expect(queryParametersFromSearchParams('other', searchParams)).toEqual({ Foo: '2' });
    });

    test('prefix is case-insensitive', () => {
        const searchParams = new URLSearchParams({ 'Query.Param.Foo': '1', 'QUERY.PARAM.bar': '2' });
        expect(queryParametersFromSearchParams('query', searchParams)).toEqual({ Foo: '1', bar: '2' });
    });

    test('parameters are not filters', () => {
        const searchParams = new URLSearchParams({ 'query.param.Foo': '1' });
        expect(Filter.getFiltersFromParameters(getQueryParams(searchParams), 'query')).toEqual([]);
    });
});

describe('urlQueryParams', () => {
    test('query parameters', () => {
        expect(new QueryModel({ schemaQuery: SCHEMA_QUERY }).urlQueryParams).toEqual({});

        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY, urlPrefix: 'test' }).mutate({
            queryParameters: { Foo: 1, Bar: true, Baz: 'text', Empty: null, Missing: undefined },
        });
        expect(model.urlQueryParams).toEqual({
            'test.param.Foo': '1',
            'test.param.Bar': 'true',
            'test.param.Baz': 'text',
        });
    });

    test('pageSize is bound relative to the configured page size', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY, maxRows: 40, urlPrefix: 'test' });
        expect(model.urlQueryParams).toEqual({});
        expect(model.mutate({ maxRows: DEFAULT_MAX_ROWS }).urlQueryParams).toEqual({
            'test.pageSize': DEFAULT_MAX_ROWS.toString(),
        });

        const defaultModel = new QueryModel({ schemaQuery: SCHEMA_QUERY, urlPrefix: 'test' });
        expect(defaultModel.urlQueryParams).toEqual({});
        expect(defaultModel.mutate({ maxRows: 40 }).urlQueryParams).toEqual({ 'test.pageSize': '40' });
    });

    test('a model spread into a config keeps its page size on the URL', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY, urlPrefix: 'test' }).mutate({ maxRows: 40 });
        // withQueryModels builds each model this way, e.g. when a nested grid registers its caller's model
        const copy = new QueryModel({ id: 'copy', ...model });
        expect(copy.defaultMaxRows).toEqual(DEFAULT_MAX_ROWS);
        expect(copy.urlQueryParams).toEqual(model.urlQueryParams);
    });

    test('config query parameters are not bound', () => {
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY, queryParameters: { Foo: 1 }, urlPrefix: 'test' });
        expect(model.bindURLQueryParameters).toBe(false);
        expect(model.urlQueryParams).toEqual({});
    });
});

describe('attributesForURLQueryParams', () => {
    test('without useExistingValues', () => {
        const defaultExpected = {
            filterArray: [],
            maxRows: 10,
            offset: DEFAULT_OFFSET,
            schemaQuery: SCHEMA_QUERY,
            selectedReportIds: [],
            sorts: [],
        };
        const model = new QueryModel({
            schemaQuery: SCHEMA_QUERY,
            maxRows: 10,
            offset: 60, // equivalent to page 6 with 10 max rows
        });
        let searchParams = new URLSearchParams({});

        // Empty search params should result in all default values, with the model's configured page size
        let values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual(defaultExpected);

        // Page without pageSize should set offset correctly
        searchParams = new URLSearchParams({
            'query.p': '3',
        });
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            ...defaultExpected,
            offset: 20,
        });

        // Issue 52143: Grid paging parameter in URL is not always respected
        // Setting page and pageSize should set offset correctly
        searchParams = new URLSearchParams({
            'query.p': '3',
            'query.pageSize': '100',
        });
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            ...defaultExpected,
            maxRows: 100,
            offset: 200,
        });

        // reportId should be honored
        searchParams = new URLSearchParams({
            'query.selectedReportIds': 'db:99',
        });
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            ...defaultExpected,
            selectedReportIds: ['db:99'],
        });

        // custom views should alter schemaQuery
        searchParams = new URLSearchParams({
            'query.view': 'custom view',
        });
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            ...defaultExpected,
            schemaQuery: new SchemaQuery(SCHEMA_QUERY.schemaName, SCHEMA_QUERY.queryName, 'custom view'),
        });

        // Sorts should be honored
        searchParams = new URLSearchParams({
            'query.sort': '-testCol,otherCol',
        });
        const expectedSorts = [
            new QuerySort({ dir: '-', fieldKey: 'testCol' }),
            new QuerySort({ fieldKey: 'otherCol' }),
        ];
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            ...defaultExpected,
            sorts: expectedSorts,
        });

        // Filters should be honored
        searchParams = new URLSearchParams({
            'query.testCol~eq=': '1',
            'query.otherCol~neq=': '1',
        });
        const expectedFilters = Filter.getFiltersFromParameters(getQueryParams(searchParams), 'query');
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            ...defaultExpected,
            filterArray: expectedFilters,
        });

        // Everything should be honored at the same time
        searchParams = new URLSearchParams({
            'query.testCol~eq=': '1',
            'query.otherCol~neq=': '1',
            'query.p': '3',
            'query.pageSize': '100',
            'query.selectedReportIds': 'db:99;db:100',
            'query.sort': '-testCol,otherCol',
            'query.view': 'custom view',
        });
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({
            filterArray: expectedFilters,
            maxRows: 100,
            offset: 200,
            schemaQuery: new SchemaQuery(SCHEMA_QUERY.schemaName, SCHEMA_QUERY.queryName, 'custom view'),
            selectedReportIds: ['db:99', 'db:100'],
            sorts: expectedSorts,
        });

        // Parameters should be honored
        searchParams = new URLSearchParams({ 'query.param.Foo': '1', 'query.param.Bar': 'b' });
        values = model.attributesForURLQueryParams(searchParams);
        expect(values).toEqual({ ...defaultExpected, queryParameters: { Foo: '1', Bar: 'b' } });

        // Unlike other settings, the model's parameters are kept when the URL has none
        const paramModel = model.mutate({ queryParameters: { Foo: 1 } });
        values = paramModel.attributesForURLQueryParams(new URLSearchParams({ 'query.sort': 'Name' }));
        expect(values.queryParameters).toEqual({ Foo: 1 });

        // Parameters supplied by the config are not overridden by the URL
        const configParamModel = new QueryModel({ schemaQuery: SCHEMA_QUERY, queryParameters: { Foo: 1 } });
        values = configParamModel.attributesForURLQueryParams(searchParams);
        expect(values.queryParameters).toEqual({ Foo: 1 });
    });

    test('with useExistingValues', () => {
        const defaultExpected = {
            filterArray: [Filter.create('existingCol', 25)],
            maxRows: 10,
            offset: 60,
            schemaQuery: new SchemaQuery(SCHEMA_QUERY.schemaName, SCHEMA_QUERY.queryName, 'existing custom view'),
            selectedReportIds: ['db:900'],
            sorts: [new QuerySort({ dir: '-', fieldKey: 'existingCol' })],
        };
        const model = new QueryModel({ ...defaultExpected }).mutate({ selectedReportIds: ['db:900'] });
        let searchParams = new URLSearchParams({});

        let values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual(defaultExpected);

        // Page without pageSize should set offset correctly
        searchParams = new URLSearchParams({
            'query.p': '3',
        });
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            offset: 20,
        });

        // Issue 52143: Grid paging parameter in URL is not always respected
        // Setting page and pageSize should set offset correctly
        searchParams = new URLSearchParams({
            'query.p': '3',
            'query.pageSize': '100',
        });
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            maxRows: 100,
            offset: 200,
        });

        // reportId should be honored
        searchParams = new URLSearchParams({
            'query.selectedReportIds': 'db:99',
        });
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            selectedReportIds: ['db:99'],
        });
        searchParams = new URLSearchParams({
            'query.selectedReportIds': 'db:99;db:100',
        });
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            selectedReportIds: ['db:99', 'db:100'],
        });

        // custom views should alter schemaQuery
        searchParams = new URLSearchParams({
            'query.view': 'custom view',
        });
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            schemaQuery: new SchemaQuery(SCHEMA_QUERY.schemaName, SCHEMA_QUERY.queryName, 'custom view'),
        });

        // Sorts should be honored
        searchParams = new URLSearchParams({
            'query.sort': '-testCol,otherCol',
        });
        const expectedSorts = [
            new QuerySort({ dir: '-', fieldKey: 'testCol' }),
            new QuerySort({ fieldKey: 'otherCol' }),
        ];
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            sorts: expectedSorts,
        });

        // Filters should be honored
        searchParams = new URLSearchParams({
            'query.testCol~eq=': '1',
            'query.otherCol~neq=': '1',
        });
        const expectedFilters = Filter.getFiltersFromParameters(getQueryParams(searchParams), 'query');
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            ...defaultExpected,
            filterArray: expectedFilters,
        });

        // Everything should be honored at the same time
        searchParams = new URLSearchParams({
            'query.testCol~eq=': '1',
            'query.otherCol~neq=': '1',
            'query.p': '3',
            'query.pageSize': '100',
            'query.selectedReportIds': 'db:99',
            'query.sort': '-testCol,otherCol',
            'query.view': 'custom view',
        });
        values = model.attributesForURLQueryParams(searchParams, true);
        expect(values).toEqual({
            filterArray: expectedFilters,
            maxRows: 100,
            offset: 200,
            schemaQuery: new SchemaQuery(SCHEMA_QUERY.schemaName, SCHEMA_QUERY.queryName, 'custom view'),
            selectedReportIds: ['db:99'],
            sorts: expectedSorts,
        });

        // URL parameters replace the model's parameters wholesale
        const paramModel = model.mutate({ queryParameters: { Foo: 1, Bar: 2 } });
        searchParams = new URLSearchParams({ 'query.param.Foo': '3' });
        values = paramModel.attributesForURLQueryParams(searchParams, true);
        expect(values.queryParameters).toEqual({ Foo: '3' });

        // The model's parameters are kept when the URL has none
        values = paramModel.attributesForURLQueryParams(new URLSearchParams(), true);
        expect(values.queryParameters).toEqual({ Foo: 1, Bar: 2 });
    });

    test('pageSize missing from the URL after the page size changed', () => {
        // Configured with 10 rows, then the user picked 250
        const model = new QueryModel({ schemaQuery: SCHEMA_QUERY, maxRows: 10 }).mutate({ maxRows: 250 });
        const page3 = new URLSearchParams({ 'query.p': '3' });

        // Without useExistingValues the URL is the whole state, so the configured page size applies
        expect(model.attributesForURLQueryParams(new URLSearchParams())).toMatchObject({ maxRows: 10 });
        expect(model.attributesForURLQueryParams(page3)).toMatchObject({ maxRows: 10, offset: 20 });

        // With useExistingValues the current page size is kept
        expect(model.attributesForURLQueryParams(new URLSearchParams(), true)).toMatchObject({ maxRows: 250 });
        expect(model.attributesForURLQueryParams(page3, true)).toMatchObject({ maxRows: 250, offset: 500 });

        // A URL pageSize wins either way
        const pageSize = new URLSearchParams({ 'query.p': '3', 'query.pageSize': '40' });
        expect(model.attributesForURLQueryParams(pageSize)).toMatchObject({ maxRows: 40, offset: 80 });
        expect(model.attributesForURLQueryParams(pageSize, true)).toMatchObject({ maxRows: 40, offset: 80 });
    });
});
