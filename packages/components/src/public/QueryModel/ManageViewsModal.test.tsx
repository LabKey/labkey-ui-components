/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';
import { waitFor } from '@testing-library/dom';
import { userEvent } from '@testing-library/user-event';

import { ViewInfo } from '../../internal/ViewInfo';

import { renderWithAppContext } from '../../internal/test/reactTestLibraryHelpers';
import { TEST_USER_PROJECT_ADMIN, TEST_USER_READER } from '../../internal/userFixtures';
import { TEST_FOLDER_CONTAINER, TEST_PROJECT_CONTAINER } from '../../internal/containerFixtures';

import { getTestAPIWrapper } from '../../internal/APIWrapper';
import { getQueryTestAPIWrapper } from '../../internal/query/APIWrapper';

import { ManageViewsModal, ViewLabel } from './ManageViewsModal';

const getQueryAPI = (views: ViewInfo[]) => {
    return getTestAPIWrapper(jest.fn, {
        query: getQueryTestAPIWrapper(jest.fn, {
            getGridViews: jest.fn().mockResolvedValue(views),
        }),
    });
};

const SYSTEM_DEFAULT_VIEW = ViewInfo.fromJson({
    default: true,
    saved: false, // cannot be reverted
});

const SYSTEM_DETAIL_VIEW = ViewInfo.fromJson({
    saved: false, // cannot be reverted
    name: ViewInfo.DETAIL_NAME,
});

const SHARED_DEFAULT_VIEW = ViewInfo.fromJson({
    default: true,
    saved: true, // can be reverted
    shared: true,
});

const MY_DEFAULT_VIEW = ViewInfo.fromJson({
    default: true,
    saved: true, // can be reverted
});

const VIEW_1 = ViewInfo.fromJson({
    default: false,
    label: 'View 1',
    name: 'View1',
});

const SESSION_VIEW = ViewInfo.fromJson({
    default: false,
    label: 'View 2',
    name: 'View2',
    session: true,
});

const SHARED_VIEW = ViewInfo.fromJson({
    default: false,
    label: 'View 3',
    name: 'View3',
    shared: true,
});

// as the server reports it from a subfolder: inheritable and owned by the home folder
const INHERITED_VIEW = ViewInfo.fromJson({
    containerPath: TEST_PROJECT_CONTAINER.path,
    default: false,
    inherit: true,
    label: 'View 4',
    name: 'View4',
    shared: true,
});

const FOLDERS_ON = { query: { isProductFoldersEnabled: true } };

describe('ViewLabel', () => {
    test('default view', () => {
        const { container } = render(<ViewLabel view={SYSTEM_DEFAULT_VIEW} />);
        expect(container).toHaveTextContent('Default View');
    });

    test('own default view', () => {
        const { container } = render(<ViewLabel view={MY_DEFAULT_VIEW} />);
        expect(container).toHaveTextContent('My Default View');
    });

    test('shared default view', () => {
        const { container } = render(<ViewLabel view={SHARED_DEFAULT_VIEW} />);
        expect(container).toHaveTextContent('Default View (shared)');
    });

    test('default view, edited', () => {
        const { container } = render(<ViewLabel view={ViewInfo.fromJson({ default: true, session: true })} />);
        expect(container).toHaveTextContent('Default View (edited)');
    });

    test('shared view', () => {
        const { container } = render(<ViewLabel view={SHARED_VIEW} />);
        expect(container).toHaveTextContent('View 3 (shared)');
    });

    test('shared view, edited', () => {
        const { container } = render(
            <ViewLabel
                view={ViewInfo.fromJson({
                    label: 'View 3',
                    name: 'View3',
                    session: true,
                })}
            />
        );
        expect(container).toHaveTextContent('View 3 (edited)');
    });

    test('inherited view', () => {
        const { container } = render(
            <ViewLabel
                view={ViewInfo.fromJson({
                    label: 'View 4',
                    name: 'View4',
                    shared: false,
                    inherit: true,
                })}
            />
        );
        expect(container).toHaveTextContent('View 4 (inherited)');
    });

    test('inherited view, edited', () => {
        const { container } = render(
            <ViewLabel
                view={ViewInfo.fromJson({
                    label: 'View 4',
                    name: 'View4',
                    shared: false,
                    inherit: true,
                    session: true,
                })}
            />
        );
        expect(container).toHaveTextContent('View 4 (edited)');
    });

    test('shared, inherited view', () => {
        const { container } = render(
            <ViewLabel
                view={ViewInfo.fromJson({
                    label: 'View 5',
                    name: 'View5',
                    shared: true,
                    inherit: true,
                })}
            />
        );
        expect(container).toHaveTextContent('View 5 (inherited, shared)');
    });

    test('edited, shared, inherited view', () => {
        const { container } = render(
            <ViewLabel
                view={ViewInfo.fromJson({
                    label: 'View 5',
                    name: 'View5',
                    shared: true,
                    inherit: true,
                    session: true,
                })}
            />
        );
        expect(container).toHaveTextContent('View 5 (edited)');
    });
});

describe('ManageViewsModal', () => {
    async function waitForLoaded(): Promise<void> {
        expect(document.querySelector('.fa-spinner')).toBeInTheDocument();
        await waitFor(() => {
            expect(document.querySelector('.fa-spinner')).not.toBeInTheDocument();
        });
    }

    function getRows(): NodeListOf<Element> {
        return document.querySelectorAll('.row.small-margin-bottom');
    }

    function verifyRow(row: Element, label: string, canEdit: boolean, actionCount: number): void {
        const iconCount = canEdit ? 1 : 0;
        expect(row.querySelector('.col-xs-8').textContent.trim()).toBe(label);
        expect(row.querySelectorAll('.fa-pencil')).toHaveLength(iconCount);
        expect(row.querySelectorAll('.fa-trash-o')).toHaveLength(iconCount);
        expect(row.querySelectorAll('.clickable-text')).toHaveLength(actionCount);
    }

    test('no views', async () => {
        renderWithAppContext(<ManageViewsModal currentView={null} onDone={jest.fn()} schemaQuery={null} />, {
            appContext: { api: getQueryAPI([]) },
            serverContext: { user: TEST_USER_READER },
        });

        await waitForLoaded();

        expect(getRows()).toHaveLength(0);
    });

    test('multiple saved views: default, named, shared and session view', async () => {
        renderWithAppContext(<ManageViewsModal currentView={null} onDone={jest.fn()} schemaQuery={null} />, {
            appContext: { api: getQueryAPI([SHARED_DEFAULT_VIEW, VIEW_1, SESSION_VIEW, SHARED_VIEW]) },
            serverContext: { user: TEST_USER_PROJECT_ADMIN },
        });

        await waitForLoaded();

        expect(document.querySelector('.modal-title')).toHaveTextContent('Manage Saved Views');

        const rows = getRows();
        expect(rows).toHaveLength(4);

        verifyRow(rows[0], 'Default View (shared)', false, 1);
        expect(rows[0].querySelector('.clickable-text')).toHaveTextContent('Revert');

        verifyRow(rows[1], 'View 1', true, 3);
        expect(rows[1].querySelector('.clickable-text')).toHaveTextContent('Make default');

        verifyRow(rows[2], 'View 2 (edited)', false, 1);
        expect(rows[2].querySelector('.clickable-text')).toHaveTextContent('Make default');

        verifyRow(rows[3], 'View 3 (shared)', true, 3);
        expect(rows[3].querySelectorAll('.gray-text')).toHaveLength(0);
        expect(rows[3].querySelector('.clickable-text')).toHaveTextContent('Make default');

        expect(document.querySelector('button.btn-default')).toHaveTextContent('Done');
    });

    test('system default view', async () => {
        renderWithAppContext(<ManageViewsModal currentView={null} onDone={jest.fn()} schemaQuery={null} />, {
            appContext: {
                api: getQueryAPI([SYSTEM_DEFAULT_VIEW, SYSTEM_DETAIL_VIEW, VIEW_1, SESSION_VIEW, SHARED_VIEW]),
            },
            serverContext: { user: TEST_USER_PROJECT_ADMIN },
        });
        await waitFor(() => {
            expect(getRows()).toHaveLength(4);
        });

        const rows = getRows();
        expect(rows).toHaveLength(4);

        verifyRow(rows[0], 'Default View', false, 0);
        expect(rows[0].querySelectorAll('.gray-text')).toHaveLength(1);
        expect(rows[0].querySelector('.gray-text')).toHaveTextContent('Revert');
    });

    // GitHub Issue #899
    test('make default from a subfolder does not inherit', async () => {
        const api = getQueryAPI([INHERITED_VIEW]);
        renderWithAppContext(<ManageViewsModal currentView={INHERITED_VIEW} onDone={jest.fn()} schemaQuery={null} />, {
            appContext: { api },
            serverContext: {
                user: TEST_USER_PROJECT_ADMIN,
                container: TEST_FOLDER_CONTAINER,
                moduleContext: FOLDERS_ON,
            },
        });
        await waitFor(() => {
            expect(document.querySelector('#setDefault-0')).not.toBeNull();
        });

        await userEvent.click(document.querySelector('#setDefault-0'));

        // inherit must be false: the view lives in the home folder, so inheriting would promote it there instead
        await waitFor(() => {
            expect(api.query.saveGridView).toHaveBeenCalledWith(
                null,
                undefined,
                expect.anything(),
                true,
                false,
                false,
                true
            );
        });
    });

    // GitHub Issue #899
    test('make default from the home folder keeps inherit', async () => {
        const api = getQueryAPI([INHERITED_VIEW]);
        renderWithAppContext(<ManageViewsModal currentView={INHERITED_VIEW} onDone={jest.fn()} schemaQuery={null} />, {
            appContext: { api },
            serverContext: {
                user: TEST_USER_PROJECT_ADMIN,
                container: TEST_PROJECT_CONTAINER,
                moduleContext: FOLDERS_ON,
            },
        });
        await waitFor(() => {
            expect(document.querySelector('#setDefault-0')).not.toBeNull();
        });

        await userEvent.click(document.querySelector('#setDefault-0'));

        await waitFor(() => {
            expect(api.query.saveGridView).toHaveBeenCalledWith(
                null,
                undefined,
                expect.anything(),
                true,
                false,
                true,
                true
            );
        });
    });

    test('multiple saved views: no admin permission', async () => {
        renderWithAppContext(<ManageViewsModal currentView={null} onDone={jest.fn()} schemaQuery={null} />, {
            appContext: { api: getQueryAPI([MY_DEFAULT_VIEW, VIEW_1, SESSION_VIEW, SHARED_VIEW]) },
            serverContext: { user: TEST_USER_READER },
        });

        await waitForLoaded();

        expect(document.querySelector('.modal-title')).toHaveTextContent('Manage Saved Views');

        const rows = getRows();
        expect(rows).toHaveLength(4);

        verifyRow(rows[0], 'My Default View', false, 0);
        verifyRow(rows[1], 'View 1', true, 2);
        verifyRow(rows[2], 'View 2 (edited)', false, 0);
        verifyRow(rows[3], 'View 3 (shared)', false, 0);

        expect(document.querySelector('button.btn-default')).toHaveTextContent('Done');
    });
});
