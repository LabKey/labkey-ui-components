/*
 * Copyright (c) 2021-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, KeyboardEvent, memo, PropsWithChildren, useCallback, useMemo } from 'react';

import { createPortal } from 'react-dom';

import { Popover } from '../../Popover';
import { useOverlayTriggerState } from '../../OverlayTrigger';
import { generateId } from '../../util/utils';

interface Props extends PropsWithChildren {
    bsStyle?: string;
    className?: string;
    disabledMsg?: string;
    /** Disable with aria-disabled instead of disabled, so keyboard and screen reader users can reach disabledMsg. */
    focusableWhenDisabled?: boolean;
    onClick?: () => void;
    placement?: 'bottom' | 'left' | 'right' | 'top';
    title?: string;
}

export const DisableableButton: FC<Props> = memo(props => {
    const {
        bsStyle = 'default',
        children,
        className = '',
        disabledMsg,
        focusableWhenDisabled,
        onClick,
        placement = 'bottom',
        title,
    } = props;
    const disabled = disabledMsg !== undefined;
    const reasonId = useMemo(() => generateId('disabled-button-reason-'), []);
    const { onMouseEnter, onMouseLeave, portalEl, show, targetRef } = useOverlayTriggerState<HTMLButtonElement>(
        'disabled-button-overlay',
        disabled,
        false
    );
    const popover = useMemo(
        () => (
            <Popover id="disabled-button-popover" placement={placement} targetRef={targetRef} title={title}>
                {disabledMsg}
            </Popover>
        ),
        [disabledMsg, placement, targetRef, title]
    );

    const onFocusableClick = useCallback(() => {
        if (!disabled) onClick?.();
    }, [disabled, onClick]);

    const onKeyDown = useCallback(
        (evt: KeyboardEvent<HTMLButtonElement>) => {
            if (evt.key !== 'Escape' || !show) return;
            // close only the popover, not an enclosing modal
            evt.stopPropagation();
            onMouseLeave();
        },
        [onMouseLeave, show]
    );

    if (focusableWhenDisabled) {
        // the reason is hidden inside the button: hidden content is left out of its name but still describes it
        return (
            <button
                aria-describedby={disabled ? reasonId : undefined}
                aria-disabled={disabled || undefined}
                className={`${className} btn btn-${bsStyle}${disabled ? ' disabled' : ''}`}
                onBlur={onMouseLeave}
                onClick={onFocusableClick}
                onFocus={onMouseEnter}
                onKeyDown={onKeyDown}
                onPointerEnter={onMouseEnter}
                onPointerLeave={onMouseLeave}
                ref={targetRef}
                type="button"
            >
                {children}
                {disabled && (
                    <span hidden id={reasonId}>
                        {disabledMsg}
                    </span>
                )}
                {show && createPortal(popover, portalEl)}
            </button>
        );
    }

    // Note: we use onPointerEnter/Leave so events propagate when the button is disabled
    return (
        <button
            className={`${className} btn btn-${bsStyle}`}
            disabled={disabled}
            onClick={onClick}
            onPointerEnter={onMouseEnter}
            onPointerLeave={onMouseLeave}
            ref={targetRef}
            type="button"
        >
            {children}
            {show && createPortal(popover, portalEl)}
        </button>
    );
});

DisableableButton.displayName = 'DisableableButton';
