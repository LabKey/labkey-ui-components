/*
 * Copyright (c) 2021-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, KeyboardEvent, memo, PropsWithChildren, useCallback, useId, useMemo } from 'react';

import { createPortal } from 'react-dom';

import { Popover } from '../../Popover';
import { useOverlayTriggerState } from '../../OverlayTrigger';

interface Props extends PropsWithChildren {
    bsStyle?: string;
    className?: string;
    disabledMsg?: string;
    onClick?: () => void;
    placement?: 'bottom' | 'left' | 'right' | 'top';
    title?: string;
}

export const DisableableButton: FC<Props> = memo(props => {
    const { bsStyle = 'default', children, className = '', disabledMsg, onClick, placement = 'bottom', title } = props;
    const disabled = disabledMsg !== undefined;
    const messageId = useId();
    const { onMouseEnter, onMouseLeave, portalEl, show, targetRef } = useOverlayTriggerState<HTMLSpanElement>(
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
    const onKeyDown = useCallback(
        (event: KeyboardEvent<HTMLSpanElement>) => {
            if (event.key === 'Escape') onMouseLeave();
        },
        [onMouseLeave]
    );

    const button = (
        <button className={`${className} btn btn-${bsStyle}`} disabled={disabled} onClick={onClick} type="button">
            {children}
        </button>
    );

    if (!disabled) return button;

    // A disabled button can't take focus, so this wrapper takes it and carries the message for keyboard and screen reader users
    return (
        <span
            aria-describedby={messageId}
            className="disabled-button-with-tooltip"
            onBlur={onMouseLeave}
            onFocus={onMouseEnter}
            onKeyDown={onKeyDown}
            onPointerEnter={onMouseEnter}
            onPointerLeave={onMouseLeave}
            ref={targetRef}
            tabIndex={0}
        >
            {button}
            <span className="sr-only" id={messageId}>
                {disabledMsg}
            </span>
            {show && createPortal(popover, portalEl)}
        </span>
    );
});

DisableableButton.displayName = 'DisableableButton';
