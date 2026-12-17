/*
 * Copyright (c) 2023-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { BaseModal } from '../../Modal';

import { LockIcon } from './LockIcon';

const DEFAULT_PROPS = {
    id: 'jest-lock-id',
    title: 'Jest Testing Lock',
    body: <div>Jest testing body</div>,
};

describe('LockIcon', () => {
    test('default properties', () => {
        render(<LockIcon {...DEFAULT_PROPS} />);
        expect(document.querySelectorAll('.domain-field-lock-icon')).toHaveLength(1);
        expect(document.querySelectorAll('.fa-lock')).toHaveLength(1);
        expect(document.querySelectorAll('.fa-unlock')).toHaveLength(0);
    });

    test('custom properties', () => {
        render(<LockIcon {...DEFAULT_PROPS} iconCls="jest-testing-cls" />);
        expect(document.querySelectorAll('.domain-field-lock-icon')).toHaveLength(1);
        expect(document.querySelectorAll('.jest-testing-cls')).toHaveLength(1);
    });

    test('adds nothing to the name of an enclosing control', () => {
        render(
            <button type="button">
                Active
                <LockIcon {...DEFAULT_PROPS} />
            </button>
        );
        expect(screen.getByRole('button', { name: 'Active' })).toBeInTheDocument();
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.queryByText('Jest testing body')).toBeNull();
    });

    test('focusable', async () => {
        render(<LockIcon {...DEFAULT_PROPS} focusable />);

        await userEvent.tab();
        const icon = screen.getByRole('img', { name: 'Jest Testing Lock. Jest testing body' });
        expect(icon).toHaveFocus();
        expect(icon).not.toHaveTextContent('Jest testing body');
        expect(document.querySelector('.popover')).toHaveTextContent('Jest testing body');
        await userEvent.keyboard('{Escape}');
        expect(document.querySelector('.popover')).toBeNull();
    });

    test('Escape closes a hovered popover without closing the enclosing modal', async () => {
        const onCancel = jest.fn();
        render(
            <BaseModal onCancel={onCancel}>
                <LockIcon {...DEFAULT_PROPS} />
            </BaseModal>
        );

        await userEvent.hover(document.querySelector('.domain-field-lock-icon'));
        expect(document.querySelector('.popover')).toHaveTextContent('Jest testing body');
        await userEvent.keyboard('{Escape}');
        expect(document.querySelector('.popover')).toBeNull();
        expect(onCancel).not.toHaveBeenCalled();
    });
});
