/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { act } from 'react';

import { renderWithAppContext } from '../../../test/reactTestLibraryHelpers';

import { DomainPanelStatus } from '../models';

import getDomainDetailsJSON from '../../../../test/data/issuesListDef-getDomainDetails.json';

import { getIssuesTestAPIWrapper } from './actions';
import { IssuesListDefModel } from './models';
import { IssuesListDefPropertiesPanel, IssuesListDefPropertiesPanelImpl } from './IssuesListDefPropertiesPanel';

const emptyNewModel = IssuesListDefModel.create(null, { issueDefName: 'Issues List For Jest' });

describe('IssuesListDefPropertiesPanel', () => {
    const BASE_PROPS = {
        api: getIssuesTestAPIWrapper(jest.fn),
        panelStatus: 'NONE' as DomainPanelStatus,
        validate: false,
        controlledCollapse: false,
        initCollapsed: false,
        collapsed: false,
    };

    test('new Issue Def', async () => {
        const issuesPropertiesPanel = (
            <IssuesListDefPropertiesPanel {...BASE_PROPS} model={emptyNewModel} onChange={jest.fn()} />
        );
        let container;
        await act(async () => {
            container = renderWithAppContext(issuesPropertiesPanel);
        });

        expect(document.getElementsByClassName('domain-panel-header')).toHaveLength(1);
        expect(document.getElementsByClassName('alert')).toHaveLength(0);

        expect(container).toMatchSnapshot();
    });

    test('status TODO', async () => {
        await act(async () => {
            renderWithAppContext(
                <IssuesListDefPropertiesPanelImpl
                    {...BASE_PROPS}
                    controlledCollapse
                    model={IssuesListDefModel.create(getDomainDetailsJSON)}
                    onChange={jest.fn()}
                    panelStatus="TODO"
                    togglePanel={jest.fn()}
                />
            );
        });

        expect(document.getElementsByClassName('domain-panel-header')).toHaveLength(1);
        expect(document.getElementsByClassName('alert')).toHaveLength(0);
        expect(document.getElementsByClassName('fa-exclamation-circle')).toHaveLength(1);
        expect(document.getElementsByClassName('fa-check-circle')).toHaveLength(0);
    });
});
