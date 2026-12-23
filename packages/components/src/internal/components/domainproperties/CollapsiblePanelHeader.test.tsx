/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';

import { CollapsiblePanelHeader } from './CollapsiblePanelHeader';

describe('<CollapsiblePanelHeader/>', () => {
    test('default properties', () => {
        const component = (
            <CollapsiblePanelHeader
                collapsed
                collapsible
                controlledCollapse
                id="test-id"
                isValid
                panelStatus="NONE"
                title="Test Title"
                togglePanel={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('custom properties', () => {
        const component = (
            <CollapsiblePanelHeader
                collapsed
                collapsible
                controlledCollapse
                headerDetails="N Fields"
                id="test-id"
                isValid
                panelStatus="COMPLETE"
                title="Test Title"
                titlePrefix="Test Prefix"
                togglePanel={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('not controlledCollapse', () => {
        const component = (
            <CollapsiblePanelHeader
                collapsed
                collapsible={false}
                controlledCollapse={false}
                headerDetails="N Fields"
                id="test-id"
                isValid
                panelStatus="COMPLETE"
                title="Test Title"
                togglePanel={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('not collapsible', () => {
        const component = (
            <CollapsiblePanelHeader
                collapsed={false}
                collapsible={false}
                controlledCollapse={false}
                id="test-id"
                isValid
                panelStatus="NONE"
                title="Test Title"
                togglePanel={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('invalid, iconHelpMsg, and expanded', () => {
        const component = (
            <CollapsiblePanelHeader
                collapsed={false}
                collapsible
                controlledCollapse
                iconHelpMsg="Test icon help message"
                id="test-id"
                isValid
                panelStatus="INPROGRESS"
                title="Test Title"
                togglePanel={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('panelStatus TODO and help tip', () => {
        const component = (
            <CollapsiblePanelHeader
                collapsed
                collapsible
                controlledCollapse
                id="test-id"
                isValid
                panelStatus="TODO"
                title="Test Title"
                todoIconHelpMsg="Some other TODO message goes here."
                togglePanel={jest.fn()}
            >
                <div>Test help tip message</div>
            </CollapsiblePanelHeader>
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });
});
