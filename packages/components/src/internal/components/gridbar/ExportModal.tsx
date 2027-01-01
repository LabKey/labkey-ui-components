/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Modal } from '../../Modal';

import { Actions, QueryModelMap } from '../../../public/QueryModel/withQueryModels';
import { CheckboxLK } from '../../Checkbox';
import { QueryModel } from '../../../public/QueryModel/QueryModel';
import { LoadingState } from '../../../public/LoadingState';
import { LoadingSpinner } from '../base/LoadingSpinner';

interface ExportModalProperties {
    actions: Actions;
    activeModelId: string;
    canExport: boolean;
    onClose: () => void;
    onExport: (tabs: Set<string>) => Promise<void>;
    queryModels: QueryModelMap;
    tabOrder: string[];
    tabRowCounts?: Record<string, number>;
    title?: string;
}
const DEFAULT_TITLE = 'Select the Tabs to Export';

// Export params are built from the QueryInfo, so a model without one cannot be exported yet.
const isExportable = (model: QueryModel): boolean => model?.queryInfo !== undefined;

export const ExportModal: FC<ExportModalProperties> = memo(props => {
    const {
        actions,
        activeModelId,
        queryModels,
        tabOrder,
        onClose,
        onExport,
        canExport,
        tabRowCounts,
        title = DEFAULT_TITLE,
    } = props;

    // The count a tab will show. A preloaded map can omit an entry, and a loaded model is fresher than the map.
    const knownCount = useCallback(
        (modelId: string): number => queryModels[modelId]?.rowCount ?? tabRowCounts?.[modelId],
        [queryModels, tabRowCounts]
    );

    // The tab being viewed, plus any tab holding selections. Callers that preload every count (Sample Finder, All
    // Sources) instead get every tab that has data, since there the counts are known without visiting the tabs.
    const isCheckedByDefault = useCallback(
        (modelId: string): boolean => {
            if (queryModels[modelId]?.hasSelections) return true;
            if (tabRowCounts === undefined) return modelId === activeModelId;
            // The preloaded count first here, unlike the display: it does not change, so a tab cannot uncheck itself.
            return (tabRowCounts[modelId] ?? queryModels[modelId]?.rowCount ?? 0) > 0;
        },
        [activeModelId, queryModels, tabRowCounts]
    );

    // Only the user's own checkbox choices are state: the rest follows the default, which tracks counts as they load.
    const [checked, setChecked] = useState<Record<string, boolean>>({});
    const selected = useMemo(
        // Keeps tabOrder, which is the order the sheets export in.
        () => new Set(tabOrder.filter(modelId => checked[modelId] ?? isCheckedByDefault(modelId))),
        [checked, isCheckedByDefault, tabOrder]
    );

    const closeHandler = useCallback(() => {
        onClose();
    }, [onClose]);

    const exportHandler = useCallback(() => {
        onExport(selected);
    }, [onExport, selected]);

    const onChecked = useCallback(evt => {
        const { checked: isChecked, name } = evt.target;
        setChecked(current => ({ ...current, [name]: isChecked }));
    }, []);

    // The count request has no state of its own to gate on, so remember that it was made.
    const counted = useRef<Set<string>>(new Set());

    // A checked tab shows what will be exported, so make sure its QueryInfo and its count are loaded.
    useEffect(() => {
        selected.forEach(modelId => {
            const model = queryModels[modelId];
            if (model === undefined || model.hasLoadErrors) return;

            // The export needs the QueryInfo. Firing only from INITIALIZED is what keeps this to one request.
            if (model.queryInfoLoadingState === LoadingState.INITIALIZED) actions.loadModel(modelId, true);
            if (model.queryInfoLoadingState !== LoadingState.LOADED) return;

            // The count is display-only, and a tab with selections shows how many rather than how many rows.
            if (model.hasSelections || knownCount(modelId) !== undefined) return;
            if (counted.current.has(modelId)) return;
            counted.current.add(modelId);
            // With includeTotalCount, loadRows leaves rowCount alone and only loadTotalCount sets it.
            if (model.includeTotalCount) actions.loadTotalCount(modelId, true);
            else actions.loadRows(modelId);
        });
    }, [actions, knownCount, queryModels, selected]);

    // An errored tab cannot be exported and exportTabs skips it, so it must not hold the whole export hostage.
    const anySelectedUnloaded = useMemo(
        () =>
            Array.from(selected).some(modelId => {
                const model = queryModels[modelId];
                return model !== undefined && !model.hasLoadErrors && !isExportable(model);
            }),
        [queryModels, selected]
    );

    const renderCount = useCallback(
        (modelId: string): ReactNode => {
            const model = queryModels[modelId];
            if (model === undefined) return undefined;
            if (model.hasLoadErrors) return <span className="text-danger">Could not load</span>;
            // A tab exports only its selected rows when it has any (getQueryModelExportParams sets showRows=SELECTED).
            if (model.hasSelections)
                return (
                    <>
                        {model.selections.size.toLocaleString()} <span className="text-muted">(selected)</span>
                    </>
                );
            const count = knownCount(modelId);
            if (count !== undefined) return `${count.toLocaleString()}${model.rowCountCapped ? '+' : ''}`;
            // A checked tab is always being loaded by the effect above, so the wait is bounded.
            if (selected.has(modelId)) return <LoadingSpinner msg={<span className="sr-only">Loading count</span>} />;
            return undefined;
        },
        [knownCount, queryModels, selected]
    );

    if (queryModels == null) return null;

    return (
        <Modal
            canConfirm={canExport && selected.size > 0 && !anySelectedUnloaded}
            confirmText="Export"
            onCancel={closeHandler}
            onConfirm={exportHandler}
            title={title}
        >
            <table className="export-modal-body">
                <tbody>
                    <tr>
                        <th></th>
                        <th className="pull-right">Count</th>
                        <th className="view-name">View</th>
                    </tr>
                    {tabOrder.map(modelId => {
                        const model = queryModels[modelId];

                        return (
                            <tr key={modelId}>
                                <td>
                                    <CheckboxLK checked={selected.has(modelId)} name={modelId} onChange={onChecked}>
                                        {model.title}
                                    </CheckboxLK>
                                </td>
                                <td aria-live="polite" className="pull-right">
                                    {renderCount(modelId)}
                                </td>
                                <td className="view-name">
                                    {!model.viewName || model.viewName.startsWith('~~') ? 'Default' : model.viewName}{' '}
                                    {model.currentView?.session && <span className="text-muted">(edited)</span>}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </Modal>
    );
});
ExportModal.displayName = 'ExportModal';
