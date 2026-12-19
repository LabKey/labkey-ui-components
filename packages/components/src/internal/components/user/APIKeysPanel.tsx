/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced in
 * any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ChangeEvent, FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ActionURL, Filter } from '@labkey/api';

import {
    getApiExpirationMessage,
    isApiKeyGenerationEnabled,
    isSessionKeyGenerationEnabled,
} from '../administration/utils';

import { useServerContext } from '../base/ServerContext';

import { Alert } from '../base/Alert';
import { AppContext, useAppContext } from '../../AppContext';
import { setCopyValue } from '../../events';
import { isApp, isFeatureEnabled } from '../../app/utils';
import { ProductFeature } from '../../app/constants';
import {
    ChangeType,
    InjectedQueryModels,
    QueryConfigMap,
    RequiresModelAndActions,
    withQueryModels,
} from '../../../public/QueryModel/withQueryModels';
import { SCHEMAS } from '../../schemas';
import { GridPanel } from '../../../public/QueryModel/GridPanel';
import { Modal } from '../../Modal';
import { getHelpLink, HelpLink } from '../../util/helpLinks';
import { biologicsIsPrimaryApp } from '../../app/products';
import { ApiKeyRole } from '../security/APIWrapper';
import { QuerySort } from '../../../public/QuerySort';
import { Row } from '../../query/selectRows';

const API_KEYS_QUERY_HREF = ActionURL.buildURL('query', 'executeQuery.view', '/', {
    schemaName: 'core',
    queryName: 'APIKeys',
});
const CUSTOMIZE_SITE_HREF = ActionURL.buildURL('admin', 'customizeSite.view', '/');
const API_KEYS_DOCS_HREF = getHelpLink('apiKey#usage', undefined, true);
const CLIENT_APIS_HREF = getHelpLink('viewApis', undefined, true);

export interface SourceKey {
    description?: string;
    expired?: boolean;
    role?: string;
    rowId: string;
}

interface ButtonsComponentProps extends RequiresModelAndActions {
    canDuplicate: boolean;
    setError: (error?: string) => void;
}

const toSourceKey = (rowId: string, row: Row): SourceKey => ({
    rowId,
    description: row.Description?.value ?? undefined,
    expired: row.Status?.value === 'Expired',
    role: row.RestrictionRole?.value ?? undefined,
});

// exported for jest testing
export const APIKeysButtonsComponent: FC<ButtonsComponentProps> = props => {
    const { model, actions, canDuplicate, setError } = props;
    const { api } = useAppContext<AppContext>();
    const [showConfirmDelete, setShowConfirmDelete] = useState<boolean>(false);
    const [source, setSource] = useState<SourceKey>();

    const selectedRowId = model.selections?.size === 1 ? Array.from(model.selections)[0] : undefined;

    const onDuplicateClicked = useCallback(async () => {
        // Selections persist across pages, so the selected key may not be among the loaded rows
        let row = model.getRow(selectedRowId);
        if (!row) {
            try {
                const response = await api.query.selectRows({
                    columns: ['RowId', 'Description', 'RestrictionRole', 'Status'],
                    containerPath: model.containerPath,
                    filterArray: [Filter.create('RowId', selectedRowId)],
                    schemaQuery: model.schemaQuery,
                });
                row = response.rows[0];
            } catch (e) {
                console.error('Unable to load the selected api key', e);
            }
        }
        if (row) {
            setError(undefined);
            setSource(toSourceKey(selectedRowId, row));
        } else {
            setError('Unable to load the selected key. Refresh the page and try again.');
        }
    }, [api.query, model, setError, selectedRowId]);
    // A delete refresh empties the grid, which unmounts these buttons and the open modal, so it waits for close
    const sourceDeleted = useRef<boolean>(false);
    const closeDuplicateModal = useCallback(() => {
        setSource(undefined);
        if (sourceDeleted.current) {
            sourceDeleted.current = false;
            actions.onModelChange(model.id, { changeType: ChangeType.delete });
        }
    }, [actions, model.id]);
    const afterDuplicateCreate = useCallback(() => {
        actions.onModelChange(model.id, { changeType: ChangeType.add });
    }, [actions, model.id]);
    const afterSourceDelete = useCallback(() => {
        sourceDeleted.current = true;
    }, []);

    const onDeleteClicked = useCallback(() => setShowConfirmDelete(true), []);
    const closeDeleteModal = useCallback(() => setShowConfirmDelete(false), []);
    const onConfirmDelete = useCallback(async () => {
        try {
            await api.security.deleteApiKeys(model.selections);
            actions.onModelChange(model.id, { changeType: ChangeType.delete });
            closeDeleteModal();
            setError(undefined);
        } catch (e) {
            console.error('Unable to delete selected api keys', e);
            setError(
                'Unable to delete the selected keys. If the problem persists, please contact your system administrator.'
            );
        }
    }, [api.security, model.selections, model.id, actions, closeDeleteModal, setError]);

    const noun = model.selections?.size > 1 ? 'Keys' : 'Key';
    // A fragment, not a btn-group, so the grid's button bar spaces the buttons apart
    return (
        <>
            <button type="button" className="btn btn-default" disabled={!model.hasSelections} onClick={onDeleteClicked}>
                <span className="fa fa-trash" /> Delete
            </button>
            {canDuplicate && (
                <button
                    className="btn btn-default"
                    disabled={!selectedRowId}
                    onClick={onDuplicateClicked}
                    title="Generate a new key with the selected key's description and permission restriction"
                    type="button"
                >
                    <span className="fa fa-clone" /> Duplicate
                </button>
            )}
            {source && (
                <KeyGeneratorModal
                    afterCreate={afterDuplicateCreate}
                    afterDeleteSource={afterSourceDelete}
                    noun="API Key"
                    onClose={closeDuplicateModal}
                    source={source}
                    type="apikey"
                />
            )}
            {showConfirmDelete && (
                <Modal
                    confirmClass="btn-danger"
                    onCancel={closeDeleteModal}
                    onConfirm={onConfirmDelete}
                    confirmText="Yes, Delete"
                    title={`Delete ${model.selections?.size} API ${noun}`}
                >
                    <strong>Deletion cannot be undone.</strong> Do you want to proceed?
                </Modal>
            )}
        </>
    );
};
APIKeysButtonsComponent.displayName = 'APIKeysButtonsComponent';

interface KeyGeneratorProps {
    afterCreate?: () => void;
    noun: string;
    type: 'session' | 'apikey';
}

interface ModalProps extends KeyGeneratorProps {
    afterDeleteSource?: () => void;
    onClose: () => void;
    source?: SourceKey;
}

// exported for jest testing
export const KeyGeneratorModal: FC<ModalProps> = props => {
    const { type, afterCreate, afterDeleteSource, noun, onClose, source } = props;
    const [description, setDescription] = useState<string>(source?.description);
    const [role, setRole] = useState<string>(source?.role);
    const [roles, setRoles] = useState<ApiKeyRole[]>([]);
    const [rolesLoaded, setRolesLoaded] = useState<boolean>(false);
    const [roleChanged, setRoleChanged] = useState<boolean>(false);
    const { api } = useAppContext<AppContext>();
    const [error, setError] = useState<boolean>(false);
    const [deleteError, setDeleteError] = useState<boolean>(false);
    // An expired key can't authenticate anything, so replacing it is the likely intent
    const [deleteSource, setDeleteSource] = useState<boolean>(!!source?.expired);
    const [sourceDeleted, setSourceDeleted] = useState<boolean>(false);
    const [keyValue, setKeyValue] = useState<string>(undefined);

    // The original key's restriction may no longer be offered; never fall back to "No Restrictions" silently
    const sourceRole = source?.role;
    const roleUnavailable = !!sourceRole && rolesLoaded && !roles.some(r => r.uniqueName === sourceRole);
    const awaitingRole = !!sourceRole && !roleChanged && (!rolesLoaded || roleUnavailable);
    // With no roles loaded there is no select to choose from, so the user can only close and retry
    const rolesMissing = !!sourceRole && rolesLoaded && roles.length === 0;
    const showRoleUnavailable = roleUnavailable && !roleChanged;

    const onGenerateKey = useCallback(async () => {
        try {
            const key = await api.security.createApiKey(type, description, role);
            setKeyValue(key);
            afterCreate?.();
        } catch (e) {
            setError(true);
            return;
        }
        // Only after the new key exists, so a failed generate never costs the user the old one
        if (source && deleteSource) {
            try {
                await api.security.deleteApiKeys(new Set([source.rowId]));
                setSourceDeleted(true);
                afterDeleteSource?.();
            } catch (e) {
                console.error(e);
                setDeleteError(true);
            }
        }
    }, [api.security, type, afterCreate, afterDeleteSource, deleteSource, description, role, source]);

    useEffect(() => {
        (async () => {
            if (type === 'session') {
                await onGenerateKey();
            }
        })();
    }, [type, onGenerateKey]);

    useEffect(() => {
        if (type !== 'apikey') return;
        (async () => {
            try {
                setRoles(await api.security.getApiKeyRoles());
            } catch (e) {
                console.error(e);
            }
            setRolesLoaded(true);
        })();
    }, [api.security, type]);

    const onCopyKey = useCallback(() => {
        const handleCopy = (event: ClipboardEvent): void => {
            setCopyValue(event, keyValue);
            event.preventDefault();
            document.removeEventListener('copy', handleCopy, true);
        };
        document.addEventListener('copy', handleCopy, true);
        document.execCommand('copy');
    }, [keyValue]);

    const changeDescription = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setDescription(event.target.value);
    }, []);

    const changeRole = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
        setRole(event.target.value || undefined);
        setRoleChanged(true);
    }, []);

    const toggleDeleteSource = useCallback((event: ChangeEvent<HTMLInputElement>) => {
        setDeleteSource(event.target.checked);
    }, []);

    return (
        <Modal
            cancelText={keyValue ? 'Done' : undefined}
            canConfirm={!keyValue && !awaitingRole}
            confirmText={type === 'apikey' ? 'Generate ' + noun : undefined}
            onCancel={onClose}
            onConfirm={!keyValue && type === 'apikey' ? onGenerateKey : undefined}
            title={source ? 'Duplicate ' + noun : noun}
        >
            {type === 'apikey' && !keyValue && (
                <div>
                    <label htmlFor="keyDescription">Description</label>
                    <input
                        className="form-control api-key__input"
                        id="keyDescription"
                        type="text"
                        onChange={changeDescription}
                        autoFocus
                        placeholder="Enter description of key usage (optional)"
                        value={description ?? ''}
                    />
                    {rolesMissing && (
                        <Alert bsStyle="warning" className="margin-top api-key__roles-missing">
                            Permission restrictions could not be loaded, so the new key can't keep the original key's
                            restriction. Close this dialog and try again.
                        </Alert>
                    )}
                    {roles.length > 0 && (
                        <div className="top-padding">
                            <label htmlFor="keyRole">Restrict Permissions</label>
                            {showRoleUnavailable && (
                                <Alert bsStyle="warning" className="api-key__role-unavailable" id="keyRoleUnavailable">
                                    The original key's permission restriction is no longer available. Choose a
                                    restriction for the new key.
                                </Alert>
                            )}
                            <select
                                aria-describedby={showRoleUnavailable ? 'keyRoleUnavailable' : undefined}
                                aria-invalid={showRoleUnavailable || undefined}
                                className="form-control"
                                id="keyRole"
                                onChange={changeRole}
                                value={awaitingRole ? '__select' : (role ?? '')}
                            >
                                {awaitingRole && (
                                    <option disabled value="__select">
                                        Select a restriction
                                    </option>
                                )}
                                <option value="">No Restrictions</option>
                                {roles.map(r => (
                                    <option key={r.uniqueName} value={r.uniqueName}>
                                        {r.displayName}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    {source && (
                        <div className="top-padding checkbox">
                            <label>
                                <input
                                    checked={deleteSource}
                                    name="deleteSource"
                                    onChange={toggleDeleteSource}
                                    type="checkbox"
                                />
                                {source.expired
                                    ? 'Delete the expired key after generating the new one.'
                                    : 'Delete the original key after generating the new one. Scripts and agents still using it will stop working.'}
                            </label>
                        </div>
                    )}
                </div>
            )}
            {!!keyValue && (
                <>
                    <div className="api-key__description">{description}</div>
                    <div className="top-padding form-group">
                        <input
                            aria-label={type + ' value'}
                            className="form-control api-key__display"
                            disabled
                            name={type + '_token'}
                            type="text"
                            value={keyValue}
                        />
                        <button
                            className="btn btn-default api-key__button"
                            title="Copy to clipboard"
                            name={'copy_' + type + '_token'}
                            onClick={onCopyKey}
                            disabled={!keyValue}
                            type="button"
                        >
                            <i className="fa fa-clipboard"></i>
                        </button>
                    </div>
                    <div id="copy_advice">
                        Copy this key value and save it for use in authenticating to the server. This key value will not
                        be shown again.
                    </div>
                    {sourceDeleted && <div className="top-padding">The original key was deleted.</div>}
                </>
            )}
            {deleteError && (
                <Alert className="margin-top">
                    There was a problem deleting the original key. Your new key was created; you can delete the original
                    key from the list.
                </Alert>
            )}
            {error && (
                <Alert className="margin-top">
                    There was a problem generating your API key. If the problem persists, please contact your system
                    administrator.
                </Alert>
            )}
        </Modal>
    );
};
KeyGeneratorModal.displayName = 'KeyGeneratorModal';

// exported for jest testing
export const KeyGenerator: FC<KeyGeneratorProps> = props => {
    const { afterCreate, type, noun } = props;
    const [showModal, setShowModal] = useState<boolean>(false);

    const openModal = useCallback(() => {
        setShowModal(true);
    }, []);

    const closeModal = useCallback(() => {
        setShowModal(false);
    }, []);

    return (
        <div className="top-padding">
            <div className="top-padding form-group">
                <button
                    className="btn btn-success api-key__button"
                    onClick={openModal}
                    disabled={showModal}
                    type="button"
                >
                    Generate {noun}
                </button>
            </div>
            {showModal && <KeyGeneratorModal afterCreate={afterCreate} noun={noun} type={type} onClose={closeModal} />}
        </div>
    );
};
KeyGenerator.displayName = 'KeyGenerator';

const SessionKeysSection: FC = memo(() => (
    <div className="session-keys-section">
        <div className="user-section-header top-padding bottom-padding">Session Keys</div>
        <p>
            A session key is tied to your current browser session, which means all API calls execute in your current
            context (e.g., your user, your authorizations, etc.). It also means the key will no longer represent a
            logged in user when the session expires, e.g., when you sign out via the browser or the server automatically
            times out your session. Since they expire quickly, session keys are most appropriate for deployments with
            regulatory compliance requirements.
        </p>
        <KeyGenerator type="session" noun="Session Key" />
    </div>
));
SessionKeysSection.displayName = 'SessionKeysSection';

interface APIKeysGridProps {
    includeSessionKeys?: boolean;
}

const APIKeysPanelGrid: FC<APIKeysGridProps & InjectedQueryModels> = props => {
    const { actions, includeSessionKeys, queryModels } = props;
    const { model } = queryModels;
    const { moduleContext } = useServerContext();
    const [error, setError] = useState<string>();
    const apiEnabled = isApiKeyGenerationEnabled(moduleContext);
    const sessionEnabled = isSessionKeyGenerationEnabled(moduleContext);

    const onApiKeyCreate = useCallback(() => {
        actions.onModelChange(model.id, { changeType: ChangeType.add });
    }, [actions, model.id]);

    const buttonsProps = useMemo(() => ({ canDuplicate: apiEnabled, setError }), [apiEnabled]);

    return (
        <div className="api-keys-panel__grid">
            <GridPanel
                actions={actions}
                model={model}
                asPanel={false}
                showSearchInput={false}
                showFiltersButton={false}
                showExport={false}
                showChartMenu={false}
                showViewMenu={false}
                allowViewCustomization={false}
                buttonsComponentProps={buttonsProps}
                ButtonsComponent={APIKeysButtonsComponent}
                emptyText="You currently do not have any API keys."
            />
            <Alert>{error}</Alert>

            {apiEnabled && <KeyGenerator type="apikey" afterCreate={onApiKeyCreate} noun="API Key" />}

            {sessionEnabled && includeSessionKeys && <SessionKeysSection />}
        </div>
    );
};
APIKeysPanelGrid.displayName = 'APIKeysPanelGrid';

const APIKeysPanelWithQueryModels = withQueryModels(APIKeysPanelGrid);

export const APIKeysPanel: FC<APIKeysGridProps> = props => {
    const { includeSessionKeys } = props;
    const { homeContainer, impersonatingUser, moduleContext, user } = useServerContext();
    const isImpersonating = !!impersonatingUser;
    const apiEnabled = isApiKeyGenerationEnabled(moduleContext);
    const sessionEnabled = isSessionKeyGenerationEnabled(moduleContext);
    const configs: QueryConfigMap = useMemo(
        () => ({
            model: {
                id: 'model',
                title: 'Current API Keys',
                schemaQuery: SCHEMAS.CORE_TABLES.USER_API_KEYS,
                includeTotalCount: true,
                containerPath: homeContainer,
                // Active before Expired, then creation order
                sorts: [new QuerySort({ fieldKey: 'Status' }), new QuerySort({ fieldKey: 'RowId' })],
            },
        }),
        [homeContainer]
    );

    // We are meant to not show this panel for LKSM Starter, but show it in LKS and LKSM Prof+
    if (isApp() && !isFeatureEnabled(ProductFeature.ApiKeys, moduleContext)) return null;

    const disabledMessage = !apiEnabled ? 'API key generation is currently not enabled on this server.' : undefined;
    let impersonatingMessage: string;

    if ((apiEnabled || sessionEnabled) && isImpersonating) {
        let noun;

        if (apiEnabled && sessionEnabled && includeSessionKeys) noun = 'API and session key';
        else if (apiEnabled) noun = 'API key';
        else if (sessionEnabled && includeSessionKeys) noun = 'Session key';

        // Noun will be undefined if we are in an app, and only session keys are enabled
        if (noun) impersonatingMessage = `${noun} generation is not available while impersonating.`;
    }

    const renderHelpLink = isApp();

    return (
        <div className="api-keys-panel panel panel-content panel-default">
            <div className="panel-heading">API Keys</div>
            <div className="panel-body">
                <p>
                    API keys are used to authorize desktop AI agents using LabKey's MCP and client code using one of the{' '}
                    <a href={CLIENT_APIS_HREF}>LabKey Client APIs</a>. API keys are appropriate for authenticating ad
                    hoc interactions within statistical tools (e.g., R, RStudio, SAS) or programming languages (e.g.,
                    Java, Python), as well as authenticating API use from automated scripts. A valid API key provides
                    access to your data and actions, so it should be kept secret. We recommend restricting API keys to a
                    specific security role at creation time, imposing appropriate limits on AI agents and scripts.
                </p>

                {apiEnabled && (
                    <p id="config-msg">
                        API keys are currently configured to{' '}
                        <span className="api-key__expiration-config">{getApiExpirationMessage(moduleContext)}</span>.{' '}
                        {renderHelpLink && (
                            <HelpLink topic="myAccount#apikey" useDefaultUrl={biologicsIsPrimaryApp(moduleContext)}>
                                More info
                            </HelpLink>
                        )}
                        {!renderHelpLink && <a href={API_KEYS_DOCS_HREF}>More info</a>}
                    </p>
                )}

                {user.isSystemAdmin && (
                    <Alert bsStyle="info" id="admin-msg">
                        As a site administrator, you can configure API keys on the{' '}
                        <a href={CUSTOMIZE_SITE_HREF}>Site Settings page</a>. You can manage API keys generated on the
                        server via <a href={API_KEYS_QUERY_HREF}>this query</a>.
                    </Alert>
                )}

                <Alert bsStyle="warning" id="impersonating-msg">
                    {impersonatingMessage}
                </Alert>

                <Alert bsStyle="warning" id="config-msg">
                    {disabledMessage}
                </Alert>

                {!impersonatingUser && <APIKeysPanelWithQueryModels autoLoad queryConfigs={configs} {...props} />}
            </div>
        </div>
    );
};
APIKeysPanel.displayName = 'APIKeysPanel';
