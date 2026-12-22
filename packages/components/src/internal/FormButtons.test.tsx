/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ContextType, ReactNode } from 'react';
import { render } from '@testing-library/react';

import { AssistantServiceContext } from './components/mcp/AssistantService';
import { FormButtons } from './FormButtons';

describe('FormButtons', () => {
    function renderButtons(): React.ReactElement {
        return (
            <FormButtons>
                <button className="test-cancel" type="button">
                    Cancel
                </button>
                <button className="test-submit" type="submit">
                    Submit
                </button>
            </FormButtons>
        );
    }

    test('renders inline and sticky by default', () => {
        const { container } = render(renderButtons());
        const buttons = container.querySelector('.form-buttons');
        expect(buttons).not.toBeNull();
        expect(buttons).toHaveClass('form-buttons--sticky');
        expect(buttons.querySelector('.form-buttons__left .test-cancel')).not.toBeNull();
        expect(buttons.querySelector('.form-buttons__right .test-submit')).not.toBeNull();
    });

    test('respects sticky={false}', () => {
        const { container } = render(
            <FormButtons sticky={false}>
                <button type="submit">Submit</button>
            </FormButtons>
        );
        const buttons = container.querySelector('.form-buttons');
        expect(buttons).not.toBeNull();
        expect(buttons).not.toHaveClass('form-buttons--sticky');
    });

    describe('assistant bottom offset', () => {
        function renderWithService(buttons: ReactNode): { setBottomOffset: jest.Mock; unmount: () => void } {
            const setBottomOffset = jest.fn();
            const service: ContextType<typeof AssistantServiceContext> = {
                bottomOffset: 0,
                close: jest.fn(),
                enabled: true,
                focusOnMount: false,
                open: jest.fn(),
                setBottomOffset,
                show: true,
            };
            const { unmount } = render(
                <AssistantServiceContext.Provider value={service}>{buttons}</AssistantServiceContext.Provider>
            );
            return { setBottomOffset, unmount };
        }

        test('sticky buttons raise the assistant and reset it on unmount', () => {
            const { setBottomOffset, unmount } = renderWithService(renderButtons());
            expect(setBottomOffset).toHaveBeenCalledTimes(1);
            expect(setBottomOffset).toHaveBeenCalledWith(67);

            unmount();
            expect(setBottomOffset).toHaveBeenCalledTimes(2);
            expect(setBottomOffset).toHaveBeenLastCalledWith(0);
        });

        // Every modal footer renders non-sticky FormButtons over a page that may have sticky ones
        test('non-sticky buttons leave the offset alone on mount and unmount', () => {
            const { setBottomOffset, unmount } = renderWithService(
                <FormButtons sticky={false}>
                    <button type="submit">Submit</button>
                </FormButtons>
            );
            unmount();
            expect(setBottomOffset).not.toHaveBeenCalled();
        });

        test('buttons that render nothing leave the offset alone', () => {
            const { setBottomOffset, unmount } = renderWithService(<FormButtons>{null}</FormButtons>);
            unmount();
            expect(setBottomOffset).not.toHaveBeenCalled();
        });
    });
});
