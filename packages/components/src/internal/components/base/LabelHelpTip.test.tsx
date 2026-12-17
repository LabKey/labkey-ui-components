/*
 * Copyright (c) 2023-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { LabelHelpTip } from './LabelHelpTip';

describe('LabelHelpTip', () => {
    const wrapperSelector = '.label-help-target';

    test('displays content on mouse over', async () => {
        render(
            <LabelHelpTip>
                <div className="test-content" />
            </LabelHelpTip>
        );

        // displays icon
        const iconElement = document.querySelector('.label-help-icon');
        expect(iconElement).toBeInTheDocument();

        // content not visible
        expect(document.querySelector('.test-content')).toBeNull();

        const wrapper = document.querySelector(wrapperSelector);
        await userEvent.hover(wrapper);

        const contentElement = document.querySelector('.test-content');
        expect(contentElement).toBeVisible();
    });
    test('renders required', async () => {
        render(
            <LabelHelpTip required>
                <span>Ken Griffey Jr</span>
            </LabelHelpTip>
        );

        const result = await screen.queryByText('This field is required.');
        expect(result).toBeNull();

        const wrapper = document.querySelector(wrapperSelector);
        await userEvent.hover(wrapper);

        const contentElement = screen.getByText('Ken Griffey Jr');
        expect(contentElement).toBeInTheDocument();

        const requiredElement = screen.getByText('This field is required.');
        expect(requiredElement).toBeInTheDocument();
    });

    test('focusable opens on focus and is named by its content', async () => {
        render(
            <LabelHelpTip focusable title="Units">
                <div className="test-content">Units that hold samples</div>
            </LabelHelpTip>
        );

        expect(document.getElementById('label-help-tip-popover')).toBeNull();
        await userEvent.tab();

        const target = screen.getByRole('img', { name: 'Units. Units that hold samples' });
        expect(target).toHaveFocus();
        expect(target).not.toHaveTextContent('Units that hold samples');
        expect(document.getElementById('label-help-tip-popover')).toHaveTextContent('Units that hold samples');
    });
});
