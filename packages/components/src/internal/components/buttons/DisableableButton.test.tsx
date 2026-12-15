/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DisableableButton } from './DisableableButton';

describe('DisableableButton', () => {
    test('No disabled message', () => {
        render(<DisableableButton bsStyle="primary" onClick={jest.fn()} />);

        expect(document.querySelector('button').hasAttribute('disabled')).toEqual(false);
    });

    test('With disabled message', () => {
        render(
            <DisableableButton
                bsStyle="primary"
                onClick={jest.fn()}
                disabledMsg="An informative message"
                title="the title"
            />
        );

        expect(document.querySelector('button').hasAttribute('disabled')).toEqual(true);
    });

    test('With styles', () => {
        render(<DisableableButton bsStyle="primary" onClick={jest.fn()} className="classname1" />);

        expect(document.querySelector('button').getAttribute('class')).toBe('classname1 btn btn-primary');
    });

    test('focusableWhenDisabled', async () => {
        const onClick = jest.fn();
        render(
            <DisableableButton disabledMsg="An informative message" focusableWhenDisabled onClick={onClick}>
                Go
            </DisableableButton>
        );

        const button = screen.getByRole('button', { name: 'Go' });
        expect(button).not.toBeDisabled();
        expect(button).toHaveAttribute('aria-disabled', 'true');
        expect(button).toHaveClass('disabled');
        expect(button).toHaveAccessibleDescription('An informative message');

        await userEvent.tab();
        expect(button).toHaveFocus();
        expect(document.querySelector('.popover')).toHaveTextContent('An informative message');
        await userEvent.keyboard('{Escape}');
        expect(document.querySelector('.popover')).toBeNull();

        await userEvent.click(button);
        expect(onClick).not.toHaveBeenCalled();
    });

    test('enabling hides the reason opened by focus', async () => {
        const { rerender } = render(
            <DisableableButton disabledMsg="An informative message" focusableWhenDisabled>
                Go
            </DisableableButton>
        );
        await userEvent.tab();
        expect(document.querySelector('.popover')).toHaveTextContent('An informative message');

        rerender(<DisableableButton focusableWhenDisabled>Go</DisableableButton>);
        expect(document.querySelector('.popover')).toBeNull();
    });
});
