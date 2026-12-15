/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';

import { render, screen } from '@testing-library/react';

import { DropdownButton, DropdownMenu, MenuItem, MenuLoadingItem, SplitButton } from './dropdowns';

describe('DropdownMenu', () => {
    test('default props', () => {
        render(<DropdownMenu title="Test title" />);
        expect(document.querySelectorAll('.lk-dropdown')).toHaveLength(1);
        expect(document.querySelectorAll('.dropdown-menu')).toHaveLength(1);
        expect(document.querySelectorAll('a')).toHaveLength(1);
        expect(document.querySelector('a').getAttribute('title')).toBe(null);
        expect(document.querySelectorAll('.dropdown-menu-right')).toHaveLength(0);
        expect(document.querySelector('.lk-dropdown').textContent).toContain('Test title');
        expect(document.querySelectorAll('.caret')).toHaveLength(1);
    });

    test('noCaret', () => {
        render(<DropdownMenu noCaret title="Test title" />);
        expect(document.querySelectorAll('a')).toHaveLength(1);
        expect(document.querySelectorAll('.caret')).toHaveLength(0);
    });

    test('asAnchor false', () => {
        render(<DropdownMenu asAnchor={false} title="Test title" />);
        expect(document.querySelectorAll('.lk-dropdown')).toHaveLength(1);
        expect(document.querySelectorAll('.dropdown-menu')).toHaveLength(1);
        expect(document.querySelectorAll('a')).toHaveLength(0);
        expect(document.querySelectorAll('span')).toHaveLength(1);
        expect(document.querySelector('.lk-dropdown').textContent).toContain('Test title');
    });

    test('custom props', () => {
        render(<DropdownMenu className="test-class" label="Test label" pullRight title="Test title" />);
        expect(document.querySelectorAll('.lk-dropdown')).toHaveLength(1);
        expect(document.querySelectorAll('.dropdown-menu')).toHaveLength(1);
        expect(document.querySelectorAll('a')).toHaveLength(1);
        expect(document.querySelector('a').getAttribute('title')).toBe('Test label');
        expect(document.querySelectorAll('.test-class')).toHaveLength(1);
        expect(document.querySelectorAll('.dropdown-menu-right')).toHaveLength(1);
        expect(document.querySelector('.lk-dropdown').textContent).toContain('Test title');
    });
});

describe('isLoading', () => {
    const item = <MenuItem>Item</MenuItem>;

    test.each([
        [
            'DropdownButton',
            (isLoading: boolean) => (
                <DropdownButton isLoading={isLoading} title="Test title">
                    {item}
                </DropdownButton>
            ),
        ],
        [
            'DropdownMenu',
            (isLoading: boolean) => (
                <DropdownMenu isLoading={isLoading} title="Test title">
                    {item}
                </DropdownMenu>
            ),
        ],
        [
            'SplitButton',
            (isLoading: boolean) => (
                <SplitButton isLoading={isLoading} onClick={jest.fn()} title="Test title">
                    {item}
                </SplitButton>
            ),
        ],
    ])('%s renders a loading item above its children', (_, renderMenu) => {
        const { rerender } = render(renderMenu(true));
        const items = document.querySelectorAll('.dropdown-menu > li');
        expect(items).toHaveLength(2);
        expect(items[0]).toHaveTextContent('Loading...');
        expect(items[1]).toHaveTextContent('Item');

        rerender(renderMenu(false));
        expect(document.querySelectorAll('.lk-menu-loading-item')).toHaveLength(0);
    });
});

describe('MenuLoadingItem', () => {
    test('is a disabled menu item that is not a tab stop', () => {
        render(
            <ul role="menu">
                <MenuLoadingItem msg="Loading plates..." />
            </ul>
        );

        const item = screen.getByRole('menuitem');
        expect(item).toHaveAttribute('aria-disabled', 'true');
        expect(item).not.toHaveAttribute('tabindex');
        expect(item).toHaveTextContent('Loading plates...');
        expect(item.closest('a')).toBeNull();
    });
});
