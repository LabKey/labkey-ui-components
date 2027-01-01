/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Modal } from '../../Modal';

import { Actions, QueryModelMap } from '../../../public/QueryModel/withQueryModels';
import { CheckboxLK } from '../../Checkbox';
import { QueryModel } from '../../../public/QueryModel/QueryModel';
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
    // The tab being viewed, plus any tab holding selections. Keeps tabOrder, which is the order the sheets export in.
    // Callers that preload every count (Sample Finder, All Sources) instead get every tab that has data, since there
    // the counts are known without visiting the tabs.
    const [selected, setSelected] = useState<Set<string>>(
        () =>
            new Set(
                tabOrder.filter(modelId => {
                    if (queryModels[modelId]?.hasSelections) return true;
                    return tabRowCounts === undefined ? modelId === activeModelId : tabRowCounts[modelId] > 0;
                })
            )
    );

    const closeHandler = useCallback(() => {
        onClose();
    }, [onClose]);

    const exportHandler = useCallback(() => {
        onExport(selected);
    }, [onExport, selected]);

    const onChecked = useCallback(
        evt => {
            const modelId = evt.target.name;
            const draftSelected = new Set(selected);
            if (evt.target.checked) {
                setSelected(draftSelected.add(modelId));
            } else {
                draftSelected.delete(modelId);
                setSelected(draftSelected);
            }
        },
        [selected]
    );

    // Each request fires once per modal; a load that resolves without a count must not re-trigger itself.
    const requested = useRef<Set<string>>(new Set());
    const requestOnce = useCallback((key: string, request: () => void): void => {
        if (requested.current.has(key)) return;
        requested.current.add(key);
        request();
    }, []);

    // A checked tab shows what will be exported, so make sure its QueryInfo and its count are loaded.
    useEffect(() => {
        selected.forEach(modelId => {
            const model = queryModels[modelId];
            if (model === undefined || model.hasLoadErrors || model.hasSelections) return;

            if (!isExportable(model)) {
                requestOnce(`${modelId}|model`, () => actions.loadModel(modelId, true));
            } else if (model.rowCount === undefined && !model.isActivelyLoadingTotalCount) {
                // With includeTotalCount, loadRows leaves rowCount alone and only loadTotalCount sets it.
                requestOnce(`${modelId}|count`, () =>
                    model.includeTotalCount ? actions.loadTotalCount(modelId, true) : actions.loadRows(modelId)
                );
            }
        });
    }, [actions, queryModels, requestOnce, selected]);

    const anySelectedUnloaded = useMemo(
        () => Array.from(selected).some(modelId => !isExportable(queryModels[modelId])),
        [queryModels, selected]
    );

    const renderCount = useCallback(
        (modelId: string): ReactNode => {
            const model = queryModels[modelId];
            // A tab exports only its selected rows when it has any (getQueryModelExportParams sets showRows=SELECTED).
            if (model.hasSelections)
                return (
                    <>
                        {model.selections.size.toLocaleString()} <span className="text-muted">(selected)</span>
                    </>
                );
            if (model.rowCount !== undefined)
                return `${model.rowCount.toLocaleString()}${model.rowCountCapped ? '+' : ''}`;
            if (!model.isActivelyLoadingTotalCount && tabRowCounts?.[modelId] !== undefined)
                return tabRowCounts[modelId].toLocaleString();
            if (
                selected.has(modelId) &&
                !model.hasLoadErrors &&
                (!isExportable(model) || model.isLoading || model.isActivelyLoadingTotalCount)
            )
                return <LoadingSpinner msg="" />;
            return undefined;
        },
        [queryModels, selected, tabRowCounts]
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
                                <td className="pull-right">{renderCount(modelId)}</td>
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
