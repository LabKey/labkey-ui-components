/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';

import { waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';

import { renderWithAppContext } from '../../test/reactTestLibraryHelpers';

import { TEST_USER_APP_ADMIN, TEST_USER_EDITOR, TEST_USER_SITE_ADMIN } from '../../userFixtures';
import { TEST_PROJECT_CONTAINER } from '../../containerFixtures';
import { ServerContext } from '../base/ServerContext';
import {
    TEST_LKS_STARTER_MODULE_CONTEXT,
    TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
    TEST_LKSM_STARTER_MODULE_CONTEXT,
} from '../../productFixtures';

import { createMockGetQueryDetails, createMockSelectRowsDeprecatedResponse } from '../../../test/MockUtils';
import { LABKEY_VIS } from '../../constants';
import { makeTestActions, makeTestQueryModel } from '../../../public/QueryModel/testUtils';
import { ChangeType } from '../../../public/QueryModel/withQueryModels';
import { SchemaQuery } from '../../../public/SchemaQuery';

import { APIKeysButtonsComponent, APIKeysPanel, KeyGenerator, KeyGeneratorModal } from './APIKeysPanel';

LABKEY_VIS = {
    GenericChartHelper: {
        TRENDLINE_OPTIONS: {},
    },
};

jest.mock('../../query/api', () => ({
    ...jest.requireActual('../../query/api'),
    getQueryDetails: () => createMockGetQueryDetails(),
    selectRowsDeprecated: () => createMockSelectRowsDeprecatedResponse(),
}));

beforeAll(() => {
    global.console.error = jest.fn();
});

describe('KeyGenerator', () => {
    test('text display', () => {
        const { container } = renderWithAppContext(
            <KeyGenerator type="apikey" afterCreate={jest.fn()} noun="Goodwill" />
        );
        const buttons = container.querySelectorAll('button');
        expect(buttons).toHaveLength(1);
        expect(buttons.item(0).textContent).toBe('Generate Goodwill');
    });
});

function generateButton(): HTMLButtonElement {
    return document.querySelector('.modal-footer .btn-success');
}

function findDeleteCheckbox(): Promise<HTMLInputElement> {
    return waitFor(() => {
        const el = document.querySelector<HTMLInputElement>('input[name="deleteSource"]');
        expect(el).not.toBeNull();
        return el;
    });
}

describe('KeyGeneratorModal', () => {
    test('sessionKey', async () => {
        const keyValue = 'session_key';
        const apiKeyFn = jest.fn().mockResolvedValue(keyValue);
        renderWithAppContext(
            <KeyGeneratorModal type="session" afterCreate={jest.fn()} noun="Session" onClose={jest.fn()} />,
            {
                appContext: {
                    api: {
                        security: {
                            createApiKey: apiKeyFn,
                        },
                    },
                },
            }
        );
        await waitFor(() => {
            expect(document.querySelector('input[name="session_token"]').getAttribute('value')).toBe(keyValue);
        });
        expect(apiKeyFn).toHaveBeenCalledTimes(1);
    });

    test('apiKey shows description', async () => {
        const apiKeyFn = jest.fn();
        renderWithAppContext(
            <KeyGeneratorModal type="apikey" afterCreate={jest.fn()} noun="Session" onClose={jest.fn()} />,
            {
                appContext: {
                    api: {
                        security: {
                            createApiKey: apiKeyFn,
                            getApiKeyRoles: jest.fn().mockResolvedValue([]),
                        },
                    },
                },
            }
        );
        await waitFor(() => {
            expect(document.querySelector('#keyDescription')).not.toBeNull();
        });
        expect(apiKeyFn).not.toHaveBeenCalled();
    });

    const ROLES = [
        { uniqueName: 'org.labkey.api.security.roles.ReaderRole', displayName: 'Reader' },
        { uniqueName: 'org.labkey.api.security.roles.EditorRole', displayName: 'Editor' },
    ];

    function renderDuplicate(source, security, props = {}) {
        return renderWithAppContext(
            <KeyGeneratorModal noun="API Key" onClose={jest.fn()} source={source} type="apikey" {...props} />,
            { appContext: { api: { security: { getApiKeyRoles: jest.fn().mockResolvedValue(ROLES), ...security } } } }
        );
    }

    test('duplicate prefills description and restriction', async () => {
        const createApiKey = jest.fn().mockResolvedValue('new_key');
        renderDuplicate({ rowId: '7', description: 'nightly ETL', role: ROLES[0].uniqueName }, { createApiKey });

        await waitFor(() => expect(document.querySelector('#keyRole')).not.toBeNull());
        expect(document.querySelector('.modal-title').textContent).toBe('Duplicate API Key');
        expect(document.querySelector<HTMLInputElement>('#keyDescription').value).toBe('nightly ETL');
        expect(document.querySelector<HTMLSelectElement>('#keyRole').value).toBe(ROLES[0].uniqueName);

        await userEvent.click(generateButton());
        expect(createApiKey).toHaveBeenCalledWith('apikey', 'nightly ETL', ROLES[0].uniqueName);
    });

    test('duplicate requires a new choice when the old restriction is unavailable', async () => {
        const createApiKey = jest.fn().mockResolvedValue('new_key');
        renderDuplicate({ rowId: '7', role: 'org.labkey.RetiredRole' }, { createApiKey });

        await waitFor(() => expect(document.querySelector('.api-key__role-unavailable')).not.toBeNull());
        expect(generateButton()).toBeDisabled();
        const select = document.querySelector('#keyRole');
        expect(select.getAttribute('aria-describedby')).toBe('keyRoleUnavailable');
        expect(select.getAttribute('aria-invalid')).toBe('true');

        await userEvent.selectOptions(select, ROLES[1].uniqueName);
        expect(generateButton()).toBeEnabled();
        expect(select.hasAttribute('aria-describedby')).toBe(false);
        await userEvent.click(generateButton());
        expect(createApiKey).toHaveBeenCalledWith('apikey', undefined, ROLES[1].uniqueName);
    });

    function keyDisplayed(): Promise<void> {
        return waitFor(() => expect(document.querySelector('input[name="apikey_token"]')).not.toBeNull());
    }

    test.each([
        [false, 0],
        [true, 1],
    ])('duplicate deletes the original key only when asked (checked: %s)', async (checked, deletes) => {
        const deleteApiKeys = jest.fn().mockResolvedValue({});
        const afterDeleteSource = jest.fn();
        renderDuplicate(
            { rowId: '7' },
            { createApiKey: jest.fn().mockResolvedValue('new_key'), deleteApiKeys },
            { afterDeleteSource }
        );

        await waitFor(() => expect(generateButton()).toBeEnabled());
        const checkbox = await findDeleteCheckbox();
        expect(checkbox.checked).toBe(false);
        if (checked) await userEvent.click(checkbox);
        expect(deleteApiKeys).not.toHaveBeenCalled();

        await userEvent.click(generateButton());
        await keyDisplayed();
        await waitFor(() => expect(afterDeleteSource).toHaveBeenCalledTimes(deletes));
        expect(deleteApiKeys).toHaveBeenCalledTimes(deletes);
        if (deletes) expect(deleteApiKeys).toHaveBeenCalledWith(new Set(['7']));
        expect(document.body.textContent.includes('The original key was deleted.')).toBe(checked);
        expect(document.querySelector('input[name="deleteSource"]')).toBeNull();
    });

    test.each([
        [true, true, 'Delete the expired key'],
        [false, false, 'Scripts and agents still using it will stop working'],
        [undefined, false, 'Scripts and agents still using it will stop working'],
    ])('delete option defaults to checked only for an expired key (%s)', async (expired, checked, label) => {
        renderDuplicate({ rowId: '7', expired }, { createApiKey: jest.fn() });

        const checkbox = await findDeleteCheckbox();
        expect(checkbox.checked).toBe(checked);
        expect(checkbox.closest('label').textContent).toContain(label);
    });

    test('a failed generate keeps the original key', async () => {
        const deleteApiKeys = jest.fn().mockResolvedValue({});
        renderDuplicate(
            { rowId: '7', expired: true },
            { createApiKey: jest.fn().mockRejectedValue('fail'), deleteApiKeys }
        );

        await waitFor(() => expect(generateButton()).toBeEnabled());
        await userEvent.click(generateButton());
        await waitFor(() => expect(document.querySelector('.alert-danger')?.textContent).toContain('generating'));
        expect(deleteApiKeys).not.toHaveBeenCalled();
    });

    test('a failed delete still shows the new key and explains how to delete the original', async () => {
        const afterDeleteSource = jest.fn();
        renderDuplicate(
            { rowId: '7', expired: true },
            {
                createApiKey: jest.fn().mockResolvedValue('new_key'),
                deleteApiKeys: jest.fn().mockRejectedValue('fail'),
            },
            { afterDeleteSource }
        );

        await waitFor(() => expect(generateButton()).toBeEnabled());
        await userEvent.click(generateButton());
        await keyDisplayed();
        await waitFor(() =>
            expect(document.querySelector('.alert-danger')?.textContent).toContain('deleting the original key')
        );
        expect(document.body.textContent).not.toContain('The original key was deleted.');
        expect(afterDeleteSource).not.toHaveBeenCalled();
    });

    test('duplicate explains why it cannot keep the restriction when roles fail to load', async () => {
        renderDuplicate(
            { rowId: '7', role: ROLES[0].uniqueName },
            { getApiKeyRoles: jest.fn().mockRejectedValue('fail') }
        );

        await waitFor(() => expect(document.querySelector('.api-key__roles-missing')).not.toBeNull());
        expect(document.querySelector('#keyRole')).toBeNull();
        expect(generateButton()).toBeDisabled();
    });
});

describe('APIKeysButtonsComponent', () => {
    const ROW_ROLE = 'org.labkey.api.security.roles.ReaderRole';
    const rows = {
        '7': { RowId: { value: 7 }, Description: { value: 'nightly ETL' }, RestrictionRole: { value: ROW_ROLE } },
        '8': {
            RowId: { value: 8 },
            Description: { value: 'other' },
            RestrictionRole: { value: null },
            Status: { value: 'Expired' },
        },
    };

    function renderButtons(selections: string[], selectRows = jest.fn(), setError = jest.fn(), security = {}) {
        const model = makeTestQueryModel(new SchemaQuery('core', 'UserAPIKeys'), undefined, rows, ['7', '8'], 2).mutate(
            { containerPath: '/home', selections: new Set(selections) }
        );
        const actions = makeTestActions(jest.fn);
        const getApiKeyRoles = jest.fn().mockResolvedValue([{ uniqueName: ROW_ROLE, displayName: 'Reader' }]);
        renderWithAppContext(
            <APIKeysButtonsComponent actions={actions} canDuplicate model={model} setError={setError} />,
            { appContext: { api: { query: { selectRows }, security: { getApiKeyRoles, ...security } } } }
        );
        return actions;
    }

    function duplicateButton(): HTMLButtonElement {
        return Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Duplicate'));
    }

    test.each([[[]], [['7', '8']]])('Duplicate is disabled unless exactly one key is selected (%j)', selections => {
        renderButtons(selections);
        expect(duplicateButton()).toBeDisabled();
    });

    test('Duplicate opens the modal with the selected key prefilled', async () => {
        renderButtons(['7']);
        expect(duplicateButton()).toBeEnabled();

        await userEvent.click(duplicateButton());
        await waitFor(() => expect(document.querySelector<HTMLSelectElement>('#keyRole')?.value).toBe(ROW_ROLE));
        expect(document.querySelector('.modal-title').textContent).toBe('Duplicate API Key');
        expect(document.querySelector<HTMLInputElement>('#keyDescription').value).toBe('nightly ETL');
    });

    test('Duplicate loads a selected key that is on another page', async () => {
        const selectRows = jest.fn().mockResolvedValue({
            rows: [{ RowId: { value: 9 }, Description: { value: 'page two' }, RestrictionRole: { value: ROW_ROLE } }],
        });
        renderButtons(['9'], selectRows);
        expect(duplicateButton()).toBeEnabled();

        await userEvent.click(duplicateButton());
        await waitFor(() => expect(document.querySelector<HTMLSelectElement>('#keyRole')?.value).toBe(ROW_ROLE));
        expect(document.querySelector<HTMLInputElement>('#keyDescription').value).toBe('page two');
        expect(selectRows).toHaveBeenCalledTimes(1);
        const { columns, containerPath, filterArray } = selectRows.mock.calls[0][0];
        expect(columns).toEqual(expect.arrayContaining(['RowId', 'Description', 'RestrictionRole', 'Status']));
        expect(containerPath).toBe('/home');
        expect(filterArray).toHaveLength(1);
        expect(filterArray[0].getColumnName()).toBe('RowId');
        expect(filterArray[0].getValue()).toBe('9');
    });

    test.each([
        ['7', false],
        ['8', true],
    ])('Duplicate of key %s checks the delete option only when the key is expired', async (rowId, checked) => {
        renderButtons([rowId]);

        await userEvent.click(duplicateButton());
        expect((await findDeleteCheckbox()).checked).toBe(checked);
    });

    test('Duplicate reports an error when the selected key cannot be loaded', async () => {
        const setError = jest.fn();
        renderButtons(['9'], jest.fn().mockRejectedValue('fail'), setError);

        await userEvent.click(duplicateButton());
        await waitFor(() => expect(setError).toHaveBeenCalledWith(expect.stringContaining('Unable to load')));
        expect(document.querySelector('.modal-title')).toBeNull();
    });

    test('Duplicate refreshes the grid for the new key at once and for the deleted original on close', async () => {
        const actions = renderButtons(['7'], jest.fn(), jest.fn(), {
            createApiKey: jest.fn().mockResolvedValue('new_key'),
            deleteApiKeys: jest.fn().mockResolvedValue({}),
        });

        await userEvent.click(duplicateButton());
        await waitFor(() => expect(generateButton()).toBeEnabled());
        await userEvent.click(await findDeleteCheckbox());
        await userEvent.click(generateButton());

        await waitFor(() => expect(document.body.textContent).toContain('The original key was deleted.'));
        expect(actions.onModelChange).toHaveBeenCalledTimes(1);
        expect(actions.onModelChange).toHaveBeenCalledWith('model', { changeType: ChangeType.add });

        await userEvent.click(document.querySelector('.modal-footer .btn-default'));
        expect(actions.onModelChange).toHaveBeenCalledTimes(2);
        expect(actions.onModelChange).toHaveBeenLastCalledWith('model', { changeType: ChangeType.delete });
        expect(document.querySelector('.modal-title')).toBeNull();
    });
});

describe('APIKeysPanel', () => {
    beforeEach(() => {
        window.history.pushState({}, 'Test Title', '/');
    });

    function defaultServerContext(overrides?: Partial<ServerContext>): Partial<ServerContext> {
        return {
            container: TEST_PROJECT_CONTAINER,
            user: TEST_USER_EDITOR,
            ...overrides,
        };
    }

    function waitForGrid(): Promise<void> {
        return waitFor(() => expect(document.querySelector('.fa-trash')).toBeInTheDocument());
    }

    function waitForPanel(): Promise<void> {
        return waitFor(() => expect(document.querySelector('.api-keys-panel')).toBeInTheDocument());
    }

    test('SM Starter, not enabled', async () => {
        window.history.pushState({}, 'Test Title', '/samplemanager-app.view#'); // isApp()

        const { container } = renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                moduleContext: {
                    ...TEST_LKSM_STARTER_MODULE_CONTEXT,
                },
            }),
        });
        expect(container.firstChild).toBeNull();
    });

    test('SM Starter, enabled', async () => {
        window.history.pushState({}, 'Test Title', '/samplemanager-app.view#'); // isApp()

        const { container } = renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                moduleContext: {
                    ...TEST_LKSM_STARTER_MODULE_CONTEXT,
                    api: { allowApiKeys: true },
                },
            }),
        });
        expect(container.firstChild).toBeNull();
    });

    function validate(
        isAdmin: boolean,
        apiKeysEnabled: boolean,
        isImpersonating: boolean = false,
        sessionKeysEnabled: boolean = false
    ): void {
        const adminMsg = document.querySelector('#admin-msg');
        if (isAdmin) {
            expect(adminMsg).not.toBeNull();
        } else {
            expect(adminMsg).toBeNull();
        }
        let expectedButtonCount = 0;
        if (!isImpersonating) {
            expectedButtonCount += 1;
            if (apiKeysEnabled) expectedButtonCount += 2; // Duplicate and Generate
            if (sessionKeysEnabled) expectedButtonCount += 1;
        }
        if (expectedButtonCount === 0) expect(document.querySelector('button')).toBeNull();
        else expect(document.querySelectorAll('button')).toHaveLength(expectedButtonCount);

        const configMsg = document.querySelector('#config-msg');
        const impersonatingMsg = document.querySelector('#impersonating-msg');

        if (isImpersonating && apiKeysEnabled && sessionKeysEnabled) {
            expect(impersonatingMsg).toHaveTextContent(
                'API and session key generation is not available while impersonating'
            );
        } else if (isImpersonating && apiKeysEnabled) {
            expect(impersonatingMsg).toHaveTextContent('API key generation is not available while impersonating');
        } else if (isImpersonating && sessionKeysEnabled) {
            expect(impersonatingMsg).toHaveTextContent('Session key generation is not available while impersonating');
        }

        if (apiKeysEnabled) {
            expect(configMsg.textContent).toContain('API keys are currently configured');
        } else {
            expect(configMsg).toHaveTextContent('API key generation is currently not enabled on this server.');
        }
    }

    test('SM Pro, non-admin, not enabled', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                },
            }),
        });
        await waitForGrid();
        validate(false, false);
    });

    test('SM Pro, app admin, not enabled', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                user: TEST_USER_APP_ADMIN,
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                },
            }),
        });
        await waitForGrid();
        validate(false, false);
    });

    test('SM Pro, non-admin, enabled, not impersonating', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                    api: { allowApiKeys: true, allowSessionKeys: false },
                },
            }),
        });
        await waitForGrid();
        validate(false, true);
    });

    test('SM Pro, non-admin, enabled, impersonating', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                impersonatingUser: TEST_USER_EDITOR,
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                    api: { allowApiKeys: true },
                },
            }),
        });
        await waitForPanel();
        validate(false, true, true, false);
    });

    test('SM Pro, site admin, not enabled', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                user: TEST_USER_SITE_ADMIN,
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                },
            }),
        });
        await waitForGrid();
        validate(true, false);
    });

    test('SM Pro, site admin, enabled', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                user: TEST_USER_SITE_ADMIN,
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                    api: { allowApiKeys: true },
                },
            }),
        });
        await waitForGrid();
        validate(true, true);
    });

    test('SM Pro, site admin, enabled, impersonating', async () => {
        renderWithAppContext(<APIKeysPanel />, {
            serverContext: defaultServerContext({
                impersonatingUser: TEST_USER_APP_ADMIN,
                user: TEST_USER_SITE_ADMIN,
                moduleContext: {
                    ...TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
                    api: { allowApiKeys: true },
                },
            }),
        });
        await waitForPanel();
        validate(true, true, true, false);
    });

    test('Include session keys, session enabled, not impersonating', async () => {
        renderWithAppContext(<APIKeysPanel includeSessionKeys={true} />, {
            serverContext: defaultServerContext({
                user: TEST_USER_EDITOR,
                moduleContext: {
                    ...TEST_LKS_STARTER_MODULE_CONTEXT,
                    api: { allowApiKeys: false, allowSessionKeys: true },
                },
            }),
        });
        await waitForGrid();
        validate(false, false, false, true);
    });

    test('Include session keys, both enabled, not impersonating', async () => {
        renderWithAppContext(<APIKeysPanel includeSessionKeys={true} />, {
            serverContext: defaultServerContext({
                user: TEST_USER_EDITOR,
                moduleContext: {
                    ...TEST_LKS_STARTER_MODULE_CONTEXT,
                    api: { allowApiKeys: true, allowSessionKeys: true },
                },
            }),
        });
        await waitForGrid();
        validate(false, true, false, true);
    });

    test('Include session keys, session enabled, impersonating', async () => {
        renderWithAppContext(<APIKeysPanel includeSessionKeys={true} />, {
            serverContext: defaultServerContext({
                impersonatingUser: TEST_USER_EDITOR,
                user: TEST_USER_APP_ADMIN,
                moduleContext: {
                    ...TEST_LKS_STARTER_MODULE_CONTEXT,
                    api: { allowApiKeys: false, allowSessionKeys: true },
                },
            }),
        });
        await waitForPanel();
        validate(false, false, true, true);
    });

    test('Include session keys, both enabled, impersonating', async () => {
        renderWithAppContext(<APIKeysPanel includeSessionKeys={true} />, {
            serverContext: defaultServerContext({
                impersonatingUser: TEST_USER_EDITOR,
                user: TEST_USER_APP_ADMIN,
                moduleContext: {
                    ...TEST_LKS_STARTER_MODULE_CONTEXT,
                    api: { allowApiKeys: true, allowSessionKeys: true },
                },
            }),
        });
        await waitForPanel();
        validate(false, true, true, true);
    });
});
