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

    test('checks the active tab when nothing is selected', () => {
        renderModal({ [ALL]: makeModel(ALL, 'All Samples', 10), [BIG]: makeModel(BIG, 'Big', 384000) }, BIG);
        expect(checkbox(ALL).checked).toBe(false);
        expect(checkbox(BIG).checked).toBe(true);
    });

    test('checks the active tab and every tab with row selections', () => {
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

    test('checks every tab that has data when the counts are preloaded', () => {
        // Sample Finder and All Sources know every tab's count up front, visited or not.
        renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeUnloadedModel(BIG, 'Big') }, BIG, {
            tabRowCounts: { [ALL]: 7, [BIG]: 0 },
        });
        expect(checkbox(ALL).checked).toBe(true);
        expect(checkbox(BIG).checked).toBe(false);
    });

    test('counts the selection, not the rows, when a tab has selections', () => {
        renderModal({ [BIG]: makeModel(BIG, 'Big', 384000).mutate({ selections: new Set(['1', '2', '3']) }) }, BIG);
        expect(counts()).toEqual(['3 (selected)']);
    });

    test('formats row counts, keeping the suffix on a capped count', () => {
        renderModal(
            {
                [ALL]: makeModel(ALL, 'All Samples', 384000),
                [BIG]: makeModel(BIG, 'Big', 100000).mutate({ rowCountCapped: true }),
            },
            ALL
        );
        expect(counts()).toEqual(['384,000', '100,000+']);
    });

    test('falls back to tabRowCounts for an unloaded tab', () => {
        renderModal({ [ALL]: makeUnloadedModel(ALL, 'All Samples') }, ALL, { tabRowCounts: { [ALL]: 12345 } });
        expect(counts()).toEqual(['12,345']);
    });

    test('loads an unloaded tab when it is checked, blocking export until it arrives', async () => {
        const actions = renderModal(
            { [ALL]: makeUnloadedModel(ALL, 'All Samples'), [BIG]: makeModel(BIG, 'Big', 10) },
            BIG
        );
        expect(counts()).toEqual(['', '10']);
        expect(exportButton().disabled).toBe(false);

        await userEvent.click(checkbox(ALL));

        expect(actions.loadModel).toHaveBeenCalledWith(ALL, true);
        expect(exportButton().disabled).toBe(true);
    });

    test('does not request a count the caller already supplied', async () => {
        const noCount = makeUnloadedModel(ALL, 'All Samples');
        const actions = renderModal({ [ALL]: noCount, [BIG]: makeUnloadedModel(BIG, 'Big') }, BIG, {
            tabRowCounts: { [ALL]: 7, [BIG]: 3 },
        });

        expect(counts()).toEqual(['7', '3']);
        expect(actions.loadTotalCount).not.toHaveBeenCalled();
        expect(actions.loadRows).not.toHaveBeenCalled();
    });

    test('an errored tab shows the error and does not block the export', () => {
        const errored = makeUnloadedModel(ALL, 'All Samples').mutate({ queryInfoError: 'nope' });
        const actions = renderModal({ [ALL]: errored, [BIG]: makeModel(BIG, 'Big', 10) }, BIG, {
            tabRowCounts: { [ALL]: 7, [BIG]: 10 },
        });

        expect(checkbox(ALL).checked).toBe(true);
        expect(counts()[0]).toEqual('Could not load');
        expect(actions.loadModel).not.toHaveBeenCalled();
        expect(exportButton().disabled).toBe(false);
    });

    test('requests the total count for a checked tab that has none', async () => {
        // An includeTotalCount model gets its rowCount only from loadTotalCount, never from loadModel.
        const noCount = makeModel(ALL, 'All Samples').mutate({ includeTotalCount: true });
        const actions = renderModal({ [ALL]: noCount, [BIG]: makeModel(BIG, 'Big', 10) }, BIG);

        await userEvent.click(checkbox(ALL));

        expect(actions.loadTotalCount).toHaveBeenCalledWith(ALL, true);
        // The QueryInfo is there, so a missing count does not block the export.
        expect(exportButton().disabled).toBe(false);
    });
});
