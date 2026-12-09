/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ComponentProps } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Filter } from '@labkey/api';

import { SchemaQuery } from '../SchemaQuery';
import { QueryInfo } from '../QueryInfo';
import { QueryColumn } from '../QueryColumn';
import { getTestAPIWrapper } from '../../internal/APIWrapper';
import { getQueryTestAPIWrapper } from '../../internal/query/APIWrapper';
import { renderWithAppContext } from '../../internal/test/reactTestLibraryHelpers';
import { LoadingState } from '../LoadingState';

import { makeTestQueryModel } from './testUtils';
import { DEFAULT_MAX_COUNT, QueryModel } from './QueryModel';
import { GridFilterModal, GridFilterModalProps } from './GridFilterModal';

describe('GridFilterModal', () => {
    const DEFAULT_PROPS: GridFilterModalProps = {
        initFilters: [],
        model: makeTestQueryModel(
            new SchemaQuery('schema', 'query', 'view'),
            QueryInfo.fromJsonForTests({ name: 'Query', schema: 'schema', title: 'Query Title' })
        ),
        onApply: jest.fn,
        onCancel: jest.fn,
    };

    test('default props', async () => {
        renderWithAppContext(<GridFilterModal {...DEFAULT_PROPS} />);
        await waitFor(() => expect(document.querySelector('.modal-title')).toHaveTextContent('Filter Query Title'));
        expect(document.querySelectorAll('.alert')).toHaveLength(0);
        expect(document.querySelectorAll('.filter-modal__col_fields')).toHaveLength(1);
        expect(document.querySelectorAll('button')).toHaveLength(3); // 2 in footer + close icon
        expect(screen.getByRole('button', { name: 'Cancel' })).not.toBeDisabled();
        expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
    });

    describe('the grid size and the default tab', () => {
        // Only reachable through the default tab: a large grid opens on Filter
        const FACETED_FIELD = new QueryColumn({
            caption: 'Tube Color',
            facetingBehaviorType: 'AUTOMATIC',
            fieldKey: 'TubeColor',
            fieldKeyPath: 'TubeColor',
            jsonType: 'string',
            name: 'TubeColor',
        });

        const activeTab = (): string =>
            Array.from(document.querySelectorAll<HTMLElement>('li[role="presentation"]')).find(
                item => item.className === 'active'
            )?.textContent;

        const countedModel = (rowCount: number, includeTotalCount = true): QueryModel =>
            DEFAULT_PROPS.model.mutate({
                includeTotalCount,
                maxCount: DEFAULT_MAX_COUNT,
                rowCount,
                totalCountLoadingState: LoadingState.LOADED,
            });

        // Resolved by the caller, so a test can observe the dialog before the server's answer lands
        let releaseSize: () => void;

        const renderModal = async (model: QueryModel, serverSaysLarge = false): Promise<void> => {
            const size = new Promise(resolve => {
                releaseSize = () => resolve({ largeTable: serverSaysLarge });
            });
            const api = getTestAPIWrapper(jest.fn, {
                query: getQueryTestAPIWrapper(jest.fn, {
                    getQuerySize: jest.fn().mockReturnValue(size),
                    selectDistinctRows: jest.fn().mockResolvedValue({ values: [] }),
                }),
            });
            renderWithAppContext(<GridFilterModal {...DEFAULT_PROPS} fields={[FACETED_FIELD]} model={model} />, {
                appContext: { api },
            });
            await userEvent.click(
                Array.from(document.querySelectorAll<HTMLElement>('button.list-group-item')).find(
                    button => button.textContent === 'Tube Color'
                )
            );
        };

        // Which tab to open hinges on the size, so until it is known no tab is chosen at all; picking one and
        // moving it a moment later is what this avoids.
        const settle = async (): Promise<void> => {
            releaseSize();
            await waitFor(() => expect(activeTab()).toBeDefined());
        };

        test('a grid its own row count already shows as large opens on Filter without waiting', async () => {
            await renderModal(countedModel(DEFAULT_MAX_COUNT), false);
            await waitFor(() => expect(activeTab()).toBe('Filter'));
        });

        test('a grid only the server knows is large waits, then opens on Filter', async () => {
            await renderModal(countedModel(20_000), true);
            expect(activeTab()).toBeUndefined();
            await settle();
            await waitFor(() => expect(activeTab()).toBe('Filter'));
        });

        test('a grid the answer reports small opens on the values tab', async () => {
            await renderModal(countedModel(20_000), false);
            expect(activeTab()).toBeUndefined();
            await settle();
            await waitFor(() => expect(activeTab()).toBe('Choose values'));
        });
    });

    describe('initialDraft', () => {
        const FIELDS = [
            new QueryColumn({
                caption: 'Tube Type',
                fieldKey: 'TubeType',
                fieldKeyPath: 'TubeType',
                jsonType: 'string',
                name: 'TubeType',
            }),
            new QueryColumn({
                caption: 'Blood Type',
                fieldKey: 'BloodType',
                fieldKeyPath: 'BloodType',
                jsonType: 'string',
                name: 'BloodType',
            }),
        ];
        const DRAFT = { ops: { BloodType: 'contains', TubeType: 'contains' }, value: 'Sod' };

        const valueInput = (): HTMLInputElement => document.querySelector('input[aria-label="Filter 0 value 1"]');
        const fieldButton = (caption: string): HTMLElement =>
            Array.from(document.querySelectorAll<HTMLElement>('button.list-group-item')).find(
                button => button.textContent === caption
            );
        const tab = (title: string): HTMLElement =>
            Array.from(document.querySelectorAll<HTMLElement>('a[role="tab"]')).find(
                element => element.textContent === title
            );
        const applyButton = (): HTMLElement =>
            Array.from(document.querySelectorAll<HTMLElement>('.modal-footer button')).find(
                button => button.textContent === 'Apply'
            );
        const appliedFilters = (onApply: jest.Mock): string[] => {
            expect(onApply).toHaveBeenCalledTimes(1);
            return onApply.mock.calls[0][0].map(
                (f: Filter.IFilter) => `${f.getColumnName()}~${f.getFilterType().getURLSuffix()}=${f.getValue()}`
            );
        };
        const renderModal = (props: Partial<ComponentProps<typeof GridFilterModal>> = {}): jest.Mock => {
            const onApply = jest.fn();
            renderWithAppContext(
                <GridFilterModal
                    {...DEFAULT_PROPS}
                    fieldKey="TubeType"
                    fields={FIELDS}
                    initialDraft={DRAFT}
                    onApply={onApply}
                    {...props}
                />
            );
            return onApply;
        };

        test('seeds the first field and lists only the given fields', async () => {
            const onApply = renderModal();

            expect(document.querySelectorAll('button.list-group-item')).toHaveLength(2);
            expect(valueInput().value).toBe('Sod');

            await userEvent.click(applyButton());
            expect(appliedFilters(onApply)).toEqual(['TubeType~contains=Sod']);
        });

        test('the unedited draft follows the active field', async () => {
            const onApply = renderModal();

            await userEvent.click(fieldButton('Blood Type'));
            expect(valueInput().value).toBe('Sod');

            await userEvent.click(applyButton());
            expect(appliedFilters(onApply)).toEqual(['BloodType~contains=Sod']);
        });

        test('an edited draft follows the active field', async () => {
            const onApply = renderModal();

            await userEvent.type(valueInput(), 'ium');
            await userEvent.click(fieldButton('Blood Type'));
            expect(valueInput().value).toBe('Sodium');

            await userEvent.click(applyButton());
            expect(appliedFilters(onApply)).toEqual(['BloodType~contains=Sodium']);
        });

        test('a draft taken to Choose values stays on its field', async () => {
            const onApply = renderModal({
                fields: FIELDS.map(field => field.mutate({ facetingBehaviorType: 'ALWAYS_ON' })),
            });

            await userEvent.click(tab('Choose values'));
            await userEvent.click(fieldButton('Blood Type'));

            await userEvent.click(applyButton());
            expect(appliedFilters(onApply)).toEqual(['TubeType~contains=Sod']);
        });

        test("the draft replaces its field's filters until it moves on", async () => {
            const onApply = renderModal({
                initFilters: [Filter.create('TubeType', 'EDTA'), Filter.create('BloodType', 'A+')],
            });
            expect(valueInput().value).toBe('Sod');

            await userEvent.click(fieldButton('Blood Type'));
            expect(valueInput().value).toBe('Sod');

            await userEvent.click(applyButton());
            expect(appliedFilters(onApply)).toEqual(['TubeType~eq=EDTA', 'BloodType~contains=Sod']);
        });
    });
});
