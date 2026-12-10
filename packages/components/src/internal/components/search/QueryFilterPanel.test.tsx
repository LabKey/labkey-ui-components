/*
 * Copyright (c) 2025-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Filter } from '@labkey/api';

import { ExtendedMap } from '../../../public/ExtendedMap';
import { QueryInfo } from '../../../public/QueryInfo';
import { getTestAPIWrapper } from '../../APIWrapper';
import { getQueryTestAPIWrapper } from '../../query/APIWrapper';
import { renderWithAppContext } from '../../test/reactTestLibraryHelpers';
import { AssayResultDataType, SamplePropertyDataType } from '../entities/constants';
import { QueryColumn } from '../../../public/QueryColumn';
import { QueryFilterPanel, QueryFilterPanelProps } from './QueryFilterPanel';
import { EntityFieldFilter } from './models';
import { EntityDataType } from '../entities/models';

import sampleSetAllFieldTypesQueryInfo from '../../../test/data/sampleSetAllFieldTypes-getQueryDetails.json';

describe('QueryFilterPanel', () => {
    const DEFAULT_PROPS: QueryFilterPanelProps = {
        filters: {},
        queryInfo: QueryInfo.fromJsonForTests(sampleSetAllFieldTypesQueryInfo, true),
        onFilterUpdate: jest.fn,
    };

    const TestAllowAllEntityType = { ...SamplePropertyDataType, supportAllValueInQuery: true } as EntityDataType;
    const stringFieldFilter = (field: QueryColumn) => field.jsonType === 'string';

    function validate(fieldItems: number, showFilterExpression = false, showChooseValues = false): void {
        expect(document.querySelectorAll('.filter-modal__col_fields')).toHaveLength(1);
        expect(document.querySelectorAll('.filter-modal__col_filter_exp')).toHaveLength(1);
        // ChoicesListItem renders as button.list-group-item
        expect(document.querySelectorAll('button.list-group-item')).toHaveLength(fieldItems);

        const tabs = document.querySelectorAll('li[role="presentation"]');
        if (showFilterExpression) {
            expect((tabs[0] as HTMLElement).className).toBe('active');
        }
        if (showChooseValues) {
            expect((tabs[1] as HTMLElement).className).toBe('active');
        }
    }

    test('default props', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} />);
        validate(10);
        expect(document.querySelectorAll('.filter-modal__container')).toHaveLength(0);
    });

    test('skipDefaultViewCheck', async () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} skipDefaultViewCheck />);
        await waitFor(() => expect(document.querySelectorAll('button.list-group-item')).toHaveLength(28));
        validate(28);
    });

    test('asRow', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} asRow />);
        validate(10);
        expect(document.querySelectorAll('.field-modal__container')).toHaveLength(1);
    });

    test('no queryName emptyMsg', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} emptyMsg="Select a query" queryInfo={undefined} />);
        validate(0);
        expect(document.querySelectorAll('.field-modal__empty-msg')).toHaveLength(1);
        expect(document.querySelector('.field-modal__empty-msg')!).toHaveTextContent('Select a query');
    });

    test('fullWidth', async () => {
        const { rerender } = renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} />);
        validate(10);
        expect(document.querySelector('.col-sm-3')).not.toBeNull();
        expect(document.querySelector('.col-sm-6')).not.toBeNull();
        rerender(<QueryFilterPanel {...DEFAULT_PROPS} fullWidth />);
        await waitFor(() => expect(document.querySelector('.col-sm-4')).not.toBeNull());
        expect(document.querySelector('.col-sm-8')).not.toBeNull();
    });

    test('viewName', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} viewName="testview" />);
        validate(2);
    });

    test('validFilterField', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} validFilterField={stringFieldFilter} />);
        validate(6);
    });

    test('one field not filterable', () => {
        const { queryInfo } = DEFAULT_PROPS;
        const col = queryInfo.getDisplayColumns().find(stringFieldFilter).mutate({ filterable: false });
        const columns = new ExtendedMap<string, QueryColumn>(queryInfo.columns).set(col.fieldKey.toLowerCase(), col);

        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                queryInfo={queryInfo.mutate({ columns })}
                validFilterField={stringFieldFilter}
            />
        );
        validate(5);
    });

    test('with text activeField', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" />);
        validate(10, false, true);
        const active = document.querySelector('.list-group-item.active');
        expect(active).toHaveTextContent('Text');
        expect(document.querySelectorAll('.field-modal__col-sub-title')[0]).toHaveTextContent('Find values for Text');
        expect(document.querySelectorAll('.field-modal__empty-msg')).toHaveLength(0);
        expect(document.querySelectorAll('a[role="tab"]')).toHaveLength(2);
        expect(document.querySelectorAll('.field-modal__field_dot')).toHaveLength(0);
    });

    test('with non-text activeField', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Integer" />);
        validate(10, true, false);
        const active = document.querySelector('.list-group-item.active');
        expect(active).toHaveTextContent('Integer');
        expect(document.querySelector('.field-modal__col-sub-title')!).toHaveTextContent('Find values for Integer');
        expect(document.querySelectorAll('.field-modal__empty-msg')).toHaveLength(0);
        expect(document.querySelectorAll('a[role="tab"]')).toHaveLength(1);
    });

    test('text activeField with non-equal filter', () => {
        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                fieldKey="Text"
                filters={{
                    [DEFAULT_PROPS.queryInfo.name.toLowerCase()]: [
                        {
                            fieldKey: 'Text',
                            filter: Filter.create('Text', 'a', Filter.Types.GREATER_THAN),
                        } as EntityFieldFilter,
                    ],
                }}
            />
        );
        validate(10, true, false);
        const active = document.querySelector('.list-group-item.active');
        expect(active).toHaveTextContent('Text');
        expect(document.querySelectorAll('.field-modal__col-sub-title')[0]).toHaveTextContent('Find values for Text');
        expect(document.querySelectorAll('.field-modal__empty-msg')).toHaveLength(0);
        expect(document.querySelectorAll('a[role="tab"]')).toHaveLength(2);
        expect(document.querySelectorAll('.field-modal__field_dot')).toHaveLength(1);
    });

    test('hasNoValueInQuery checkbox, not checked', () => {
        const hasNotInQueryFilterLabel = 'Sample Without assay data';
        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                emptyMsg="Select a query"
                entityDataType={AssayResultDataType}
                hasNotInQueryFilterLabel={hasNotInQueryFilterLabel}
            />
        );
        validate(10);
        expect(document.querySelector('.filter-modal__fields-col-nodata-msg')!).toHaveTextContent(
            hasNotInQueryFilterLabel
        );
        expect(document.querySelectorAll('.field-modal__col-content-disabled')).toHaveLength(0);
    });

    test('hasNoValueInQuery checkbox, checked', () => {
        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                emptyMsg="Select a query"
                entityDataType={AssayResultDataType}
                hasNotInQueryFilter
            />
        );
        validate(10);
        expect(document.querySelector('.filter-modal__fields-col-nodata-msg')!).toHaveTextContent(
            'Without data from this type'
        );
        expect(document.querySelectorAll('.field-modal__col-content-disabled')).toHaveLength(1);
    });

    test('hasNoValueInQuery checkbox, checked, has active field and filters', () => {
        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                emptyMsg="Select a query"
                entityDataType={AssayResultDataType}
                fieldKey="Text"
                filters={{
                    [DEFAULT_PROPS.queryInfo.name.toLowerCase()]: [
                        {
                            fieldKey: 'Text',
                            filter: Filter.create('Text', 'a', Filter.Types.GREATER_THAN),
                        } as EntityFieldFilter,
                    ],
                }}
                hasNotInQueryFilter
            />
        );
        expect(document.querySelector('.filter-modal__fields-col-nodata-msg')!).toHaveTextContent(
            'Without data from this type'
        );
        expect(document.querySelectorAll('.field-modal__col-content-disabled')).toHaveLength(2);
    });

    test('supportAllValueInQuery checkbox, not checked', () => {
        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                allInQueryFilterLabel="All Samples"
                emptyMsg="Select a query"
                entityDataType={TestAllowAllEntityType}
            />
        );
        validate(10);
        expect(document.querySelector('.filter-modal__fields-col-any-msg')!).toHaveTextContent('All Samples');
        expect(document.querySelector('input[name="field-value-allvalues-check"]')).not.toBeChecked();
        expect(document.querySelectorAll('.field-modal__col-content-disabled')).toHaveLength(0);
    });

    test('supportAllValueInQuery checkbox, checked', () => {
        renderWithAppContext(
            <QueryFilterPanel
                {...DEFAULT_PROPS}
                emptyMsg="Select a query"
                entityDataType={TestAllowAllEntityType}
                hasAllValuesInQuery
            />
        );
        validate(10);
        expect(document.querySelector('.filter-modal__fields-col-any-msg')!).toHaveTextContent('All data');
        expect(document.querySelector('input[name="field-value-allvalues-check"]')).toBeChecked();
        expect(document.querySelectorAll('.field-modal__col-content-disabled')).toHaveLength(0);
    });

    test('preferFilterTabFieldKey opens the Filter tab for a facet-able field', () => {
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" preferFilterTabFieldKey="Text" />);
        validate(10, true, false);
    });

    describe('the default tab and the grid size', () => {
        test('a small grid opens on Choose values', () => {
            renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" />);
            validate(10, false, true);
        });

        test('a large grid opens on Filter', () => {
            renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" isLargeDataset />);
            validate(10, true, false);
        });

        test('a decided tab survives the size going unknown again, so the tabs never unmount', () => {
            const { rerender } = renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" />);
            validate(10, false, true);

            rerender(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" sizeLoading />);
            validate(10, false, true);
        });

        // Picking a tab and moving it once the answer lands is what this avoids
        test('neither tab is chosen until the size is known', () => {
            const { rerender } = renderWithAppContext(
                <QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" sizeLoading />
            );
            expect(document.querySelectorAll('li[role="presentation"]')).toHaveLength(0);

            rerender(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" isLargeDataset />);
            validate(10, true, false);
        });
    });

    test('does not query distinct values until the Choose values tab is active', async () => {
        const selectDistinctRows = jest.fn().mockResolvedValue({ values: ['a', 'b'] });
        const api = getTestAPIWrapper(jest.fn, { query: getQueryTestAPIWrapper(jest.fn, { selectDistinctRows }) });

        // preferFilterTabFieldKey opens a facet-able field on the Filter tab, so both tabs exist but Choose values is inactive
        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" preferFilterTabFieldKey="Text" />, {
            appContext: { api },
        });
        validate(10, true, false);
        expect(selectDistinctRows).not.toHaveBeenCalled();

        await userEvent.click(document.querySelectorAll('a[role="tab"]')[1]);
        await waitFor(() => expect(selectDistinctRows).toHaveBeenCalledTimes(1));
    });

    test('keeps the values mounted across a tab switch, so going back does not query again', async () => {
        const selectDistinctRows = jest.fn().mockResolvedValue({ values: ['a', 'b'] });
        const api = getTestAPIWrapper(jest.fn, { query: getQueryTestAPIWrapper(jest.fn, { selectDistinctRows }) });

        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" preferFilterTabFieldKey="Text" />, {
            appContext: { api },
        });
        const tab = (index: number): Element => document.querySelectorAll('a[role="tab"]')[index];

        await userEvent.click(tab(1));
        await waitFor(() => expect(selectDistinctRows).toHaveBeenCalledTimes(1));

        // The values and the typed term survive the round trip only if the selector was never unmounted
        await userEvent.click(tab(0));
        await userEvent.click(tab(1));

        expect(selectDistinctRows).toHaveBeenCalledTimes(1);
    });

    test('forgets a field once it is left, so returning does not query behind a hidden tab', async () => {
        const selectDistinctRows = jest.fn().mockResolvedValue({ values: ['a', 'b'] });
        const api = getTestAPIWrapper(jest.fn, { query: getQueryTestAPIWrapper(jest.fn, { selectDistinctRows }) });
        const field = (caption: string): HTMLElement =>
            Array.from(document.querySelectorAll<HTMLElement>('button.list-group-item')).find(
                button => button.textContent === caption
            );

        renderWithAppContext(<QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" preferFilterTabFieldKey="Text" />, {
            appContext: { api },
        });

        await userEvent.click(document.querySelectorAll('a[role="tab"]')[1]);
        await waitFor(() => expect(selectDistinctRows).toHaveBeenCalledTimes(1));

        // Text reopens on Filter, so its value list must stay unmounted rather than query from the hidden pane
        await userEvent.click(field('Integer'));
        await userEvent.click(field('Text'));

        expect(selectDistinctRows).toHaveBeenCalledTimes(1);
    });

    test('clicking a field reports it via onActiveFieldChange', async () => {
        const onActiveFieldChange = jest.fn();
        renderWithAppContext(
            <QueryFilterPanel {...DEFAULT_PROPS} fieldKey="Text" onActiveFieldChange={onActiveFieldChange} />
        );
        expect(onActiveFieldChange).not.toHaveBeenCalled();

        const integerField = Array.from(document.querySelectorAll<HTMLElement>('button.list-group-item')).find(
            button => button.textContent === 'Integer'
        );
        await userEvent.click(integerField);
        expect(onActiveFieldChange).toHaveBeenCalledTimes(1);
        const column: QueryColumn = onActiveFieldChange.mock.calls[0][0];
        expect(column).toBeInstanceOf(QueryColumn);
        expect(column.caption).toBe('Integer');
    });
});
