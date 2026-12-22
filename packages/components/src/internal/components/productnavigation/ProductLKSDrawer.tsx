/*
 * Copyright (c) 2021-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useCallback, useMemo } from 'react';
import { getServerContext } from '@labkey/api';
import classNames from 'classnames';

import { ComponentsAPIWrapper, getDefaultAPIWrapper } from '../../APIWrapper';

import { buildURL } from '../../url/AppURL';

import { ContainerTabModel } from './models';
import {
    APPLICATION_NAVIGATION_METRIC,
    LK_DOC_FOLDER_TABS,
    TO_LKS_CONTAINER_METRIC,
    TO_LKS_HOME_METRIC,
    TO_LKS_TAB_METRIC,
} from './constants';
import { ProductNavigationItem } from './ProductNavigationItem';

export interface ProductLKSDrawerProps {
    api?: ComponentsAPIWrapper;
    disableLKSContainerLink?: boolean;
    showHome: boolean;
    tabs: ContainerTabModel[];
}

export const ProductLKSDrawer: FC<ProductLKSDrawerProps> = memo(props => {
    const { tabs, disableLKSContainerLink, showHome, api = getDefaultAPIWrapper() } = props;
    const { container, homeContainer, user } = getServerContext();
    const isHomeContainer = useMemo(() => container.path === '/home', [container]);
    const onTabClick = useCallback(() => {
        api.query.incrementClientSideMetricCount(APPLICATION_NAVIGATION_METRIC, TO_LKS_TAB_METRIC);
    }, [api.query]);

    const visibleTabs = tabs.filter(tab => !tab.disabled);

    const onHomeClick = useCallback(() => {
        api.query.incrementClientSideMetricCount(APPLICATION_NAVIGATION_METRIC, TO_LKS_HOME_METRIC);
    }, [api.query]);

    const onContainerClick = useCallback(() => {
        api.query.incrementClientSideMetricCount(APPLICATION_NAVIGATION_METRIC, TO_LKS_CONTAINER_METRIC);
    }, [api.query]);

    return (
        <div className="product-navigation-drawer">
            {showHome && (
                <a
                    className={classNames('container-item ', {
                        'lk-text-theme-dark': !isHomeContainer,
                        clickable: !isHomeContainer,
                    })}
                    href={getProjectBeginUrl(homeContainer)}
                    onClick={!isHomeContainer ? onHomeClick : undefined}
                >
                    <i className="fa fa-home container-icon" />
                    LabKey Home
                </a>
            )}
            {!isHomeContainer && (
                <a
                    className={classNames('container-item', {
                        'lk-text-theme-dark': !disableLKSContainerLink,
                        clickable: !disableLKSContainerLink,
                    })}
                    href={getProjectBeginUrl(container.path)}
                    onClick={disableLKSContainerLink ? undefined : onContainerClick}
                >
                    <i className="fa fa-folder-o container-icon" />
                    {container.title}
                </a>
            )}
            <div className="container-tabs">
                {visibleTabs.length > 1 &&
                    visibleTabs.map(({ href, id, text }) => (
                        <ProductNavigationItem id={id} key={id} onClick={onTabClick} url={href}>
                            {text}
                        </ProductNavigationItem>
                    ))}
                {visibleTabs.length <= 1 && (
                    <div className="empty">
                        No tabs have been added to this folder.
                        {user.isAdmin && (
                            <a className="how-to" href={LK_DOC_FOLDER_TABS} rel="noopener noreferrer" target="_blank">
                                How to use tabs in LabKey
                            </a>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
});
ProductLKSDrawer.displayName = 'ProductLKSDrawer';

// exported for jest testing
export function getProjectBeginUrl(container: string): string {
    return buildURL('project', 'begin', undefined, {
        returnUrl: false,
        container,
    });
}
