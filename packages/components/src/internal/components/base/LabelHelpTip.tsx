/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, PropsWithChildren, ReactNode, useId, useMemo } from 'react';

import { OverlayTrigger } from '../../OverlayTrigger';
import { Popover } from '../../Popover';

interface Props extends PropsWithChildren {
    /** Make the icon a tab stop that opens its popover on focus. Leave off inside another focusable element. */
    focusable?: boolean;
    iconComponent?: ReactNode; // use a different icon than the question mark circle
    placement?: 'bottom' | 'left' | 'right' | 'top';
    popoverClassName?: string; // is placed on the popover container
    required?: boolean; // will add required message at bottom of help tooltip
    title?: string;
}

export const LabelHelpTip: FC<Props> = memo(props => {
    const { children, focusable, title, placement, required, iconComponent, popoverClassName } = props;
    const labelId = useId();
    const popover = useMemo(
        () => (
            <Popover className={popoverClassName} id="label-help-tip-popover" placement={placement} title={title}>
                {children}
                {required && <div className="label-help-required">This field is required.</div>}
            </Popover>
        ),
        [children, placement, popoverClassName, required, title]
    );

    // Need to have both icon and overlay inside mouse handlers div so overlay stays visible when moused over
    return (
        <>
            <OverlayTrigger overlay={popover} showOnFocus={focusable}>
                <span
                    aria-labelledby={focusable ? labelId : undefined}
                    className="label-help-target"
                    role={focusable ? 'img' : undefined}
                    tabIndex={focusable ? 0 : undefined}
                >
                    {iconComponent ?? <span className="label-help-icon fa fa-question-circle" />}
                </span>
            </OverlayTrigger>
            {/* outside the target so its text stays the icon's own (Selenium matches it by text) */}
            {focusable && (
                <span hidden id={labelId}>
                    {title && `${title}. `}
                    {children}
                    {required && ' This field is required.'}
                </span>
            )}
        </>
    );
});

LabelHelpTip.displayName = 'LabelHelpTip';
