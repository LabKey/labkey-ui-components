/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, ReactNode, useId } from 'react';

import { OverlayTrigger } from '../../OverlayTrigger';
import { Popover } from '../../Popover';
import { Placement } from '../../useOverlayPositioning';

interface Props {
    body: ReactNode;
    className?: string;
    /** Make the icon a tab stop that opens its popover on focus. Leave off inside another focusable element. */
    focusable?: boolean;
    iconCls?: string;
    id: string;
    placement?: Placement;
    title: string;
}

export const LockIcon: FC<Props> = memo(({ id, title, iconCls, body, className, focusable, placement = 'bottom' }) => {
    const labelId = useId();
    return (
        <>
            <OverlayTrigger
                className={className}
                overlay={
                    <Popover id={id} placement={placement} title={title}>
                        {body}
                    </Popover>
                }
                showOnFocus={focusable}
            >
                <span
                    aria-labelledby={focusable ? labelId : undefined}
                    className={'domain-field-lock-icon' + (iconCls ? ' ' + iconCls : '')}
                    role={focusable ? 'img' : undefined}
                    tabIndex={focusable ? 0 : undefined}
                >
                    <span aria-hidden="true" className="fa fa-lock" />
                </span>
            </OverlayTrigger>
            {/* names the icon with the popover text without a visual copy; outside the target so its text stays empty */}
            {focusable && (
                <span hidden id={labelId}>
                    {title}. {body}
                </span>
            )}
        </>
    );
});
LockIcon.displayName = 'LockIcon';
