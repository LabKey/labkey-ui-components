/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useCallback, useMemo } from 'react';

import { ActionURL, Filter } from '@labkey/api';

import { AppURL } from '../../url/AppURL';
import { useAppNavigate } from '../../url/useAppNavigate';
import { FIND_SAMPLES_BY_FILTER_KEY } from '../../app/constants';
import { DisableableMenuItem } from '../samples/DisableableMenuItem';
import { formatDateTime } from '../../util/Date';
import { QueryColumn } from '../../../public/QueryColumn';
import { QueryInfo } from '../../../public/QueryInfo';
import { isValidFilterField } from '../search/utils';
import { QueryModel } from '../../../public/QueryModel/QueryModel';
import { EntityFieldFilter } from '../search/models';

import { useAppContext } from '../../AppContext';
import { ResponsiveMenuButton } from '../buttons/ResponsiveMenuButton';

import { caseInsensitive } from '../../util/utils';

import { getPrimaryAppProductId } from '../../app/products';

import { EntityDataType, FilterProps } from './models';
import { JsonType } from '../domainproperties/PropDescType';
import { getSelectedRows } from '../../query/selectRows';

export const SAMPLE_FINDER_SESSION_PREFIX = 'Searched ';

const MAX_SELECTION = 200;
const DISABLED_FIND_DERIVATIVES_MSG =
    'Unable to find derivative samples using search filters or filters on multi-valued lookup fields';

export function getSampleFinderLocalStorageKey(): string {
    return getPrimaryAppProductId() + ActionURL.getContainer() + '-SampleFinder';
}

export function isValidFilterFieldSampleFinder(
    field: QueryColumn,
    queryInfo: QueryInfo,
    exprColumnsWithSubSelect?: string[]
): boolean {
    if (!isValidFilterField(field, queryInfo, exprColumnsWithSubSelect)) return false;

    // also exclude multiValue lookups (MVFKs)
    return !field.multiValue;
}

// exported for unit test coverage
export const getFieldFilter = (model: QueryModel, filter: Filter.IFilter): EntityFieldFilter => {
    const colName = filter.getColumnName();
    const column = model.getColumn(colName);

    return {
        fieldKey: colName,
        fieldCaption: column?.caption ?? colName,
        filter,
        jsonType: column?.isLookup() ? column.displayFieldJsonType : (column?.jsonType ?? 'string'),
    } as EntityFieldFilter;
};

// exported for unit test coverage
export const getSessionSearchFilterProps = async (
    entityDataType: EntityDataType,
    model: QueryModel,
    filters: Filter.IFilter[],
    baseEntityDataType?: EntityDataType,
    baseModel?: QueryModel,
    baseFilter?: Filter.IFilter[],
    titleCol?: QueryColumn
): Promise<FilterProps[]> => {
    const fieldFilters: EntityFieldFilter[] = [];

    // Optionally include baseFilter when passed without a baseModel (i.e. apply to the same schemaQuery as the other filters)
    if (baseFilter && !baseModel) {
        for (const filter of baseFilter) {
            fieldFilters.push(getFieldFilter(model, filter));
        }
    }

    // Always include viewFilters and user defined filters (filterArray)
    for (const filter of filters) {
        fieldFilters.push(getFieldFilter(model, filter));
    }

    // Issue 47087: if model has selections, include those as IN clause
    if (model.hasSelections && model.queryInfo.pkCols?.length === 1 && model.queryInfo.titleColumn) {
        const pkCol = model.queryInfo.getPkCols()[0];
        const titleCol_ = titleCol ?? model.queryInfo.getColumnFromName(model.queryInfo.titleColumn);

        const selectedData = await getSelectedRows({
            columns: [pkCol.fieldKey, titleCol_.fieldKey],
            keyColumn: pkCol.fieldKey,
            parameters: model.queryParameters,
            schemaQuery: model.schemaQuery,
            selections: model.selections,
            sort: pkCol.fieldKey,
            viewName: model.viewName,
        });
        const selectedValues = selectedData.rows.map(row => caseInsensitive(row, titleCol_.name).value);

        fieldFilters.push({
            fieldKey: titleCol_.fieldKey,
            fieldCaption: 'Selection',
            filter: Filter.create(titleCol_.fieldKey, selectedValues, Filter.Types.IN),
            jsonType: titleCol_.jsonType as JsonType,
        });
    }

    const filterProps: FilterProps[] = [];
    if (baseModel && baseFilter) {
        filterProps.push({
            schemaQuery: baseModel.schemaQuery,
            filterArray: baseFilter.map(filter => getFieldFilter(baseModel, filter)),
            entityDataType: baseEntityDataType,
            dataTypeDisplayName: baseModel.title ?? baseModel.queryInfo.title ?? baseModel.queryName,
        });
    }
    filterProps.push({
        schemaQuery: model.schemaQuery,
        filterArray: fieldFilters,
        entityDataType,
        dataTypeDisplayName: model.title ?? model.queryInfo.title ?? model.queryName,
    });

    return filterProps;
};

function filterToJson(filter: Filter.IFilter): string {
    if (!filter) return;
    return encodeURIComponent(filter.getURLParameterName()) + '=' + encodeURIComponent(filter.getURLParameterValue());
}

export function getSearchFilterObj(filterProp: FilterProps): any {
    const filterPropObj = { ...filterProp };
    delete filterPropObj['entityDataType'];
    // don't persist the entire entitydatatype
    if (filterProp.entityDataType)
        filterPropObj['sampleFinderCardType'] = filterProp.entityDataType.sampleFinderCardType;

    const filterArrayObjs = [];
    if (filterPropObj.filterArray) {
        [...filterPropObj.filterArray].forEach(field => {
            filterArrayObjs.push({
                fieldKey: field.fieldKey,
                fieldCaption: field.fieldCaption,
                filter: filterToJson(field.filter),
                jsonType: field.jsonType,
            });
        });
        filterPropObj.filterArray = filterArrayObjs;
    }

    return filterPropObj;
}

export function getSearchFilterObjs(filterProps: FilterProps[]): any[] {
    const filterPropsObj = [];

    filterProps.forEach(filterProp => {
        filterPropsObj.push(getSearchFilterObj(filterProp));
    });

    return filterPropsObj;
}

export function searchFiltersToJson(
    filterProps: FilterProps[],
    filterChangeCounter: number,
    time?: Date,
    timezone?: string
): string {
    return JSON.stringify({
        filters: getSearchFilterObjs(filterProps),
        filterChangeCounter,
        filterTimestamp: SAMPLE_FINDER_SESSION_PREFIX + formatDateTime(time ?? new Date(), timezone),
    });
}

interface Props {
    asSubMenu?: boolean;
    baseEntityDataType?: EntityDataType;
    baseFilter?: Filter.IFilter[];
    baseModel?: QueryModel;
    entityDataType: EntityDataType;
    metricFeatureArea?: string;
    model: QueryModel;
    titleCol?: QueryColumn;
}

export const FindDerivativesMenuItem: FC<Props> = memo(props => {
    const { baseEntityDataType, baseModel, baseFilter, model, entityDataType, metricFeatureArea, titleCol } = props;
    const { api } = useAppContext();
    const { navigate } = useAppNavigate();

    const viewAndUserFilters = useMemo(
        () => (!model.queryInfo ? [] : [].concat(model.viewFilters).concat(model.filterArray)),
        [model]
    );
    const invalidFilterNames = useMemo(
        () =>
            viewAndUserFilters
                .map(filter => {
                    const colName = filter.getColumnName();
                    const column = model.getColumn(colName);
                    if (!column) {
                        return colName === '*' ? 'Search Filter' : 'Unknown Field';
                    }

                    return !isValidFilterFieldSampleFinder(column, model.queryInfo) ? column.caption : undefined;
                })
                .filter(caption => caption !== undefined)
                .join(', '),
        [model, viewAndUserFilters]
    );

    const onClick = useCallback(async () => {
        const currentTimestamp = new Date();
        const sessionViewName = SAMPLE_FINDER_SESSION_PREFIX + formatDateTime(currentTimestamp);
        const filterProps = await getSessionSearchFilterProps(
            entityDataType,
            model,
            viewAndUserFilters,
            baseEntityDataType,
            baseModel,
            baseFilter,
            titleCol
        );

        sessionStorage.setItem(getSampleFinderLocalStorageKey(), searchFiltersToJson(filterProps, 0, currentTimestamp));
        api.query.incrementClientSideMetricCount(metricFeatureArea, 'sampleFinderFindDerivatives');

        navigate(AppURL.create('search', FIND_SAMPLES_BY_FILTER_KEY).addParam('view', sessionViewName));
    }, [
        api.query,
        baseEntityDataType,
        baseFilter,
        baseModel,
        entityDataType,
        metricFeatureArea,
        model,
        navigate,
        titleCol,
        viewAndUserFilters,
    ]);

    if (!model.queryInfo) return null;

    const validSelection = !model.selections?.size || model.selections.size <= MAX_SELECTION;
    const disabled = model.rowCount === 0 || !validSelection || invalidFilterNames !== '';
    let disabledMessage = DISABLED_FIND_DERIVATIVES_MSG + ' (' + invalidFilterNames + ').';
    if (!validSelection) disabledMessage = 'At most ' + MAX_SELECTION + ' can be selected.';
    if (model.rowCount === 0) disabledMessage = 'No samples available in the current grid view.';

    return (
        <DisableableMenuItem disabled={disabled} disabledMessage={disabledMessage} onClick={onClick} placement="right">
            Find Derivatives in Sample Finder
        </DisableableMenuItem>
    );
});
FindDerivativesMenuItem.displayName = 'FindDerivativesMenuItem';

export const FindDerivativesButton: FC<Props> = memo(props => {
    return (
        <ResponsiveMenuButton asSubMenu={props.asSubMenu} className="sample-reports-menu" text="Reports">
            <FindDerivativesMenuItem {...props} />
        </ResponsiveMenuButton>
    );
});
FindDerivativesButton.displayName = 'FindDerivativesButton';
