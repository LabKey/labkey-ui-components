/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useCallback, useEffect, useState } from 'react';

import { Modal } from '../../Modal';
import { Alert } from '../base/Alert';
import { resolveErrorMessage } from '../../util/messaging';

import { QueryEditorAPIWrapper } from './APIWrapper';

interface DeleteQueryModalProps {
    api: QueryEditorAPIWrapper;
    containerPath?: string;
    onCancel: () => void;
    onDeleted: () => void;
    queryName: string;
    schemaName: string;
}

export const DeleteQueryModal: FC<DeleteQueryModalProps> = memo(props => {
    const { api, containerPath, onCancel, onDeleted, queryName, schemaName } = props;
    const [dependents, setDependents] = useState<string[]>(undefined);
    const [error, setError] = useState<string>(undefined);
    const [deleting, setDeleting] = useState(false);

    // Loading what depends on the query must not block the modal: the question is answerable without it, and a
    // failure here should not stop a delete the user is entitled to make.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const loaded = await api.getQueryDependents({ containerPath, queryName, schemaName });
                if (!cancelled) setDependents(loaded);
            } catch (e) {
                if (!cancelled) setDependents([]);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [api, containerPath, queryName, schemaName]);

    const onConfirm = useCallback(async () => {
        setDeleting(true);
        setError(undefined);
        try {
            await api.deleteQuery({ containerPath, queryName, schemaName });
            onDeleted();
        } catch (e) {
            setError(resolveErrorMessage(e) ?? 'The query could not be deleted.');
            setDeleting(false);
        }
    }, [api, containerPath, onDeleted, queryName, schemaName]);

    return (
        <Modal
            cancelText="Cancel"
            confirmClass="btn-danger"
            confirmingText="Deleting..."
            confirmText="Yes, Delete"
            isConfirming={deleting}
            onCancel={onCancel}
            onConfirm={onConfirm}
            title="Delete Query"
        >
            <Alert>{error}</Alert>
            <p>Are you sure you want to delete the query &apos;{queryName}&apos;?</p>
            {/* No loading state: this lookup is advisory, and a spinner that resolves to nothing flickers. The
                list appears only if there is something to warn about. */}
            {dependents?.length > 0 && (
                <>
                    <p>The following depend upon this query:</p>
                    <ul className="query-editor__dependents">
                        {dependents.map(dependent => (
                            <li key={dependent}>{dependent}</li>
                        ))}
                    </ul>
                </>
            )}
        </Modal>
    );
});

DeleteQueryModal.displayName = 'DeleteQueryModal';
