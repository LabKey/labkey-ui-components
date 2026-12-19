/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';
import { getServerContext } from '@labkey/api';

import { TEST_USER_EDITOR, TEST_USER_FOLDER_ADMIN } from '../../userFixtures';
import { setTestLocation } from '../../test/location';

import { getProjectBeginUrl, ProductLKSDrawer, ProductLKSDrawerProps } from './ProductLKSDrawer';
import { ContainerTabModel } from './models';

const DEFAULT_PROPS: ProductLKSDrawerProps = {
    showHome: true,
    tabs: [],
};

const VISIBLE_TAB_1 = new ContainerTabModel({
    id: 'tab1',
    text: 'Tab 1',
    disabled: false,
    href: 'https://example.com',
});
const VISIBLE_TAB_2 = new ContainerTabModel({
    id: 'tab2',
    text: 'Tab 2',
    disabled: false,
    href: 'https://example.com',
});
const DISABLED_TAB = new ContainerTabModel({ id: 'tab3', text: 'Tab 3', disabled: true, href: 'https://example.com' });

function setContainer(id: string, path: string, title: string): void {
    jest.replaceProperty(getServerContext(), 'container', { id, path, title });
}

function setProject(name: string, title: string): void {
    jest.replaceProperty(getServerContext(), 'project', { ...getServerContext().project, id: name, name, title });
}

beforeEach(() => {
    setProject('test', 'Test project');
    setContainer('test', '/test', 'Test project');
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('ProductLKSDrawer', () => {
    function validate(containerItemCount: number, tabItemCount = 0) {
        expect(document.querySelectorAll('.product-navigation-drawer')).toHaveLength(1);
        expect(document.querySelectorAll('.container-item')).toHaveLength(containerItemCount);
        expect(document.querySelectorAll('.container-icon')).toHaveLength(containerItemCount);
        expect(document.querySelectorAll('.container-tabs')).toHaveLength(1);
        expect(document.querySelectorAll('.clickable-item')).toHaveLength(tabItemCount);
        if (tabItemCount <= 1) {
            expect(document.querySelector('.empty').textContent).toContain('No tabs have been added to this folder.');
        }
    }

    test('home not available, no tabs, admin', () => {
        jest.replaceProperty(getServerContext(), 'user', TEST_USER_FOLDER_ADMIN);
        render(<ProductLKSDrawer {...DEFAULT_PROPS} showHome={false} />);
        validate(1, 0);
        expect(document.querySelectorAll('.how-to')).toHaveLength(1);
    });

    test('home not available, no tabs, non admin', () => {
        jest.replaceProperty(getServerContext(), 'user', TEST_USER_EDITOR);
        render(<ProductLKSDrawer {...DEFAULT_PROPS} showHome={false} />);
        validate(1, 0);
        expect(document.querySelectorAll('.how-to')).toHaveLength(0);
    });

    test('no visibleTabs, only 1 not disabled', () => {
        render(<ProductLKSDrawer {...DEFAULT_PROPS} tabs={[VISIBLE_TAB_1, DISABLED_TAB]} />);
        validate(2, 0);
    });

    test('visibleTabs', () => {
        render(<ProductLKSDrawer {...DEFAULT_PROPS} tabs={[VISIBLE_TAB_1, VISIBLE_TAB_2, DISABLED_TAB]} />);
        validate(2, 2);
        expect(document.querySelectorAll('.clickable-item')[0]).toHaveTextContent('Tab 1');
        expect(document.querySelectorAll('.clickable-item')[1]).toHaveTextContent('Tab 2');
    });

    test('showHome', () => {
        render(<ProductLKSDrawer {...DEFAULT_PROPS} showHome />);
        validate(2);
        expect(document.querySelectorAll('.container-item')[0]).toHaveTextContent('LabKey Home');
        expect(document.querySelectorAll('.container-item')[1]).toHaveTextContent(getServerContext().container.title);
    });

    test('disableContainer link', () => {
        render(<ProductLKSDrawer {...DEFAULT_PROPS} disableLKSContainerLink showHome />);
        validate(2);
        expect(document.querySelectorAll('.container-item')[0]).toHaveTextContent('LabKey Home');
        expect(document.querySelectorAll('.container-item')[1]).toHaveTextContent(getServerContext().container.title);
    });

    test('in home project', () => {
        setProject('home', 'Home');
        setContainer('home', '/home', 'Home');
        render(<ProductLKSDrawer {...DEFAULT_PROPS} disableLKSContainerLink showHome />);
        validate(1);
        expect(document.querySelectorAll('.container-item')[0]).toHaveTextContent('LabKey Home');
    });

    test('in home project subfolder link enabled', () => {
        setProject('home', 'Home');
        setContainer('testSub', '/home/testSub', 'Test subfolder');
        render(<ProductLKSDrawer {...DEFAULT_PROPS} showHome />);
        validate(2);
        expect(document.querySelectorAll('.container-item')[0]).toHaveTextContent('LabKey Home');
        expect(document.querySelectorAll('.container-item')[1]).toHaveTextContent('Test subfolder');
    });

    test('in other project subfolder', () => {
        setProject('test', 'Test');
        setContainer('testSub', '/test/testSub', 'Test subfolder');
        render(<ProductLKSDrawer {...DEFAULT_PROPS} showHome />);
        validate(2);
        expect(document.querySelectorAll('.container-item')[1]).toHaveTextContent('Test subfolder');
    });

    test('getProjectBeginUrl', () => {
        // Without a server context container, ActionURL falls back to the page's container
        jest.replaceProperty(getServerContext(), 'container', {});
        setTestLocation({ containerPath: '/' });
        expect(getProjectBeginUrl(undefined)).toBe('/labkey/project-begin.view');
        expect(getProjectBeginUrl('test')).toBe('/labkey/test/project-begin.view');
    });
});
