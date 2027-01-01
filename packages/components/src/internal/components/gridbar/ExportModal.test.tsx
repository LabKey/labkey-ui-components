/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { SchemaQuery } from '../../../public/SchemaQuery';
import { QueryModel } from '../../../public/QueryModel/QueryModel';
import { QueryModelMap } from '../../../public/QueryModel/withQueryModels';
import { makeTestActions, makeTestQueryModel } from '../../../public/QueryModel/testUtils';
import { makeQueryInfo } from '../../test/testHelpers';
import mixturesQueryInfo from '../../../test/data/mixtures-getQueryDetails.json';

import { ExportModal } from './ExportModal';

const QUERY_INFO = makeQueryInfo(mixturesQueryInfo);

const makeModel = (id: string, title: string, rowCount?: number): QueryModel =>
    makeTestQueryModel(new SchemaQuery('exp.data', id), QUERY_INFO, {}, [], rowCount, id).mutate({ title });

// A tab the user has never visited: no QueryInfo, no rows, no rowCount.
const makeUnloadedModel = (id: string, title: string): QueryModel =>
    makeTestQueryModel(new SchemaQuery('exp.data', id), undefined, undefined, undefined, undefined, id).mutate({
        title,
    });

describe('ExportModal', () => {
    const ALL = 'allSamples';
    const BIG = 'bigSampleType';

    const renderModal = (queryModels: QueryModelMap, activeModelId: string, props?: Record<string, any>) => {
        const actions = makeTestActions(jest.fn);
        render(
            <ExportModal
                actions={actions}
                activeModelId={activeModelId}
                canExport
                onClose={jest.fn()}
                onExport={jest.fn()}
                queryModels={queryModels}
                tabOrder={Object.keys(queryModels)}
                {...props}
            />
        );
        return actions;
    };

    const checkbox = (modelId: string): HTMLInputElement =>
        document.querySelector(`input[name="${modelId}"]`) as HTMLInputElement;

    const counts = (): string[] => Array.from(document.querySelectorAll('td.pull-right')).map(td => td.textContent);

    const exportButton = (): HTMLButtonElement => screen.getByText('Export').closest('button');

    describe('default selection', () => {
        test('active tab only when nothing is selected', () => {
            renderModal({ [ALL]: makeModel(ALL, 'All Samples', 10), [BIG]: makeModel(BIG, 'Big', 384000) }, BIG);
            expect(checkbox(ALL).checked).toBe(false);
            expect(checkbox(BIG).checked).toBe(true);
        });

        test('every tab with row selections', () => {
            renderModal(
                {
                    [ALL]: makeModel(ALL, 'All Samples', 10).mutate({ selections: new Set(['1', '2']) }),
                    [BIG]: makeModel(BIG, 'Big', 384000).mutate({ selections: new Set(['3']) }),
                },
                BIG
            );
            expect(checkbox(ALL).checked).toBe(true);
            expect(checkbox(BIG).checked).toBe(true);
        });

        test('keeps the active tab checked when another tab has selections', () => {
            renderModal(
                {
                    [ALL]: makeModel(ALL, 'All Samples', 10).mutate({ selections: new Set(['1']) }),
                    [BIG]: makeModel(BIG, 'Big', 384000),
                },
                BIG
            );
            expect(checkbox(ALL).checked).toBe(true);
            expect(checkbox(BIG).checked).toBe(true);
        });

        test('unloaded tab is not checked by default', () => {
            renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeModel(BIG, 'Big', 384000) }, BIG);
            expect(checkbox(ALL).checked).toBe(false);
            expect(checkbox(BIG).checked).toBe(true);
        });

        describe('with preloaded counts', () => {
            // Sample Finder and All Sources know every tab's count up front, so every tab with data is checked.
            test('every tab that has data, visited or not', () => {
                renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeModel(BIG, 'Big', 10) }, BIG, {
                    tabRowCounts: { [ALL]: 7, [BIG]: 10 },
                });
                expect(checkbox(ALL).checked).toBe(true);
                expect(checkbox(BIG).checked).toBe(true);
            });

            test('skips a tab with no data', () => {
                renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeModel(BIG, 'Big', 10) }, BIG, {
                    tabRowCounts: { [ALL]: 0, [BIG]: 10 },
                });
                expect(checkbox(ALL).checked).toBe(false);
                expect(checkbox(BIG).checked).toBe(true);
            });

            test('keeps a tab with selections even when its count is zero', () => {
                renderModal(
                    {
                        [ALL]: makeModel(ALL, 'All Samples', 10).mutate({ selections: new Set(['1']) }),
                        [BIG]: makeModel(BIG, 'Big', 10),
                    },
                    BIG,
                    { tabRowCounts: { [ALL]: 0, [BIG]: 10 } }
                );
                expect(checkbox(ALL).checked).toBe(true);
            });
        });
    });

    describe('counts', () => {
        test('selection count wins over row count', () => {
            renderModal({ [BIG]: makeModel(BIG, 'Big', 384000).mutate({ selections: new Set(['1', '2', '3']) }) }, BIG);
            expect(counts()).toEqual(['3 (selected)']);
        });

        test('row count is formatted with thousands separators', () => {
            renderModal({ [BIG]: makeModel(BIG, 'Big', 384000) }, BIG);
            expect(counts()).toEqual(['384,000']);
        });

        test('capped row count keeps its suffix', () => {
            renderModal({ [BIG]: makeModel(BIG, 'Big', 100000).mutate({ rowCountCapped: true }) }, BIG);
            expect(counts()).toEqual(['100,000+']);
        });

        test('falls back to tabRowCounts for an unloaded tab', () => {
            renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples') }, ALL, {
                tabRowCounts: { [ALL]: 12345 },
            });
            expect(counts()).toEqual(['12,345']);
        });

        test('blank for an unloaded, unchecked tab with no tabRowCounts', () => {
            renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeModel(BIG, 'Big', 10) }, BIG);
            expect(counts()).toEqual(['', '10']);
        });
    });

    describe('unloaded tabs', () => {
        test('checking one loads the model and blocks export until it is loaded', async () => {
            const actions = renderModal(
                { [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeModel(BIG, 'Big', 10) },
                BIG
            );
            expect(exportButton().disabled).toBe(false);

            await userEvent.click(checkbox(ALL));

            expect(actions.loadModel).toHaveBeenCalledWith(ALL, true);
            expect(exportButton().disabled).toBe(true);
        });

        test('requests the total count for a loaded tab that has none', async () => {
            // includeTotalCount models get their rowCount only from loadTotalCount.
            const noCount = makeModel(ALL, 'All Samples').mutate({ includeTotalCount: true });
            const actions = renderModal({ [ALL]: noCount, [BIG]: makeModel(BIG, 'Big', 10) }, BIG);

            await userEvent.click(checkbox(ALL));

            expect(actions.loadTotalCount).toHaveBeenCalledWith(ALL, true);
            expect(actions.loadModel).not.toHaveBeenCalled();
            // The QueryInfo is there, so the export itself is not blocked by the missing count.
            expect(exportButton().disabled).toBe(false);
        });

        test('loads rows for a count when the tab does not include a total count', async () => {
            const noCount = makeModel(ALL, 'All Samples').mutate({ includeTotalCount: false });
            const actions = renderModal({ [ALL]: noCount, [BIG]: makeModel(BIG, 'Big', 10) }, BIG);

            await userEvent.click(checkbox(ALL));

            expect(actions.loadRows).toHaveBeenCalledWith(ALL);
        });

        test('does not request a count for a tab with row selections', async () => {
            const selectedModel = makeModel(ALL, 'All Samples').mutate({
                includeTotalCount: true,
                selections: new Set(['1', '2']),
            });
            const actions = renderModal({ [ALL]: selectedModel, [BIG]: makeModel(BIG, 'Big', 10) }, BIG);

            expect(counts()).toEqual(['2 (selected)', '10']);
            expect(actions.loadTotalCount).not.toHaveBeenCalled();
        });

        test('checking a loaded tab does not reload it', async () => {
            const actions = renderModal(
                { [ALL]: makeModel(ALL, 'All Samples', 10), [BIG]: makeModel(BIG, 'Big', 10) },
                BIG
            );

            await userEvent.click(checkbox(ALL));

            expect(actions.loadModel).not.toHaveBeenCalled();
            expect(exportButton().disabled).toBe(false);
        });
    });
});
