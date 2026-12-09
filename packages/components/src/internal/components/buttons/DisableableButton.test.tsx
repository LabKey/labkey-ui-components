/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';

import { render } from '@testing-library/react';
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

    test('disabled message reaches keyboard and screen reader users', async () => {
        render(<DisableableButton disabledMsg="An informative message">Add</DisableableButton>);
        const wrapper = document.querySelector('.disabled-button-with-tooltip');
        expect(document.getElementById(wrapper.getAttribute('aria-describedby'))).toHaveTextContent(
            'An informative message'
        );

        await userEvent.tab();
        expect(wrapper).toHaveFocus();
        expect(document.querySelector('.popover')).toHaveTextContent('An informative message');

        await userEvent.keyboard('{Escape}');
        expect(document.querySelector('.popover')).toBeNull();

        await userEvent.hover(document.querySelector('button'));
        expect(document.querySelector('.popover')).toHaveTextContent('An informative message');
        await userEvent.unhover(document.querySelector('button'));
        expect(document.querySelector('.popover')).toBeNull();
    });

    test('enabled button has no wrapper', async () => {
        const onClick = jest.fn();
        render(<DisableableButton onClick={onClick}>Add</DisableableButton>);
        expect(document.querySelector('.disabled-button-with-tooltip')).toBeNull();

        await userEvent.click(document.querySelector('button'));
        expect(onClick).toHaveBeenCalled();
    });

    test('With styles', () => {
        render(<DisableableButton bsStyle="primary" onClick={jest.fn()} className="classname1" />);

        expect(document.querySelector('button').getAttribute('class')).toBe('classname1 btn btn-primary');
    });
});
