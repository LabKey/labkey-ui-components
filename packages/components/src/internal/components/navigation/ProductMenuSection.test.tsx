/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { List } from 'immutable';

import { AppURL } from '../../url/AppURL';

import { renderWithAppContext } from '../../test/reactTestLibraryHelpers';

import { ProductMenuSection } from './ProductMenuSection';
import { MenuSectionConfig, MenuSectionModel } from './model';

describe('ProductMenuSection', () => {
    const sampleSetItems = List<MenuSectionModel>([
        {
            id: 1,
            label: 'Sample Set 1',
        },
        {
            id: 2,
            label: 'Sample Set 2',
            hasActiveJob: true,
        },
        {
            id: 3,
            label: 'Sample Set 3',
        },
        {
            id: 4,
            label: 'Sample Set 4',
        },
    ]);

    const sampleSetItemsAllHidden = List<MenuSectionModel>([
        {
            id: 1,
            label: 'Sample Set 1',
            hidden: true,
        },
        {
            id: 2,
            label: 'Sample Set 2',
            hasActiveJob: true,
            hidden: true,
        },
    ]);

    const sampleSetItemsSomeHidden = List<MenuSectionModel>([
        {
            id: 1,
            label: 'Sample Set 1',
        },
        {
            id: 2,
            label: 'Sample Set 2',
            hasActiveJob: true,
            hidden: true,
        },
    ]);

    const assayItems = List<MenuSectionModel>([
        {
            id: 11,
            label: 'Assay 1',
        },
        {
            id: 12,
            label: 'Assay 2',
        },
        {
            id: 13,
            label: 'Assay 3',
        },
        {
            id: 14,
            label: 'Assay 4',
        },
        {
            id: 15,
            label: 'Assay 5',
        },
    ]);


    test('empty section no text', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/test/path"
                section={section}
                config={
                    new MenuSectionConfig({
                        iconURL: '/testProduct/images/samples.svg',
                    })
                }
            />,
        );

        expect(document.querySelectorAll('li')).toHaveLength(2); // header and hr
    });

    test('empty section with empty text and create link', () => {
        const config = new MenuSectionConfig({
            emptyText: 'Test empty text',
            filteredEmptyText: 'Empty due to exclusion',
            emptyURL: AppURL.create('sample', 'new'),
            emptyURLText: 'Test empty link',
            iconURL: '/testProduct/images/samples.svg',
        });
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
        });

        renderWithAppContext(<ProductMenuSection config={config} containerPath="/test/path" section={section} />);

        expect(document.querySelectorAll('li.empty-section')).toHaveLength(1);
        expect(document.querySelector('.empty-section').textContent).toBe('Test empty text');
        expect(document.querySelector('.empty-section')).not.toHaveTextContent('Empty due to exclusion');

        expect(document.querySelectorAll('.menu-section-header')).toHaveLength(1);
        expect(document.querySelectorAll('.clickable-item')).toHaveLength(1);
    });

    test('not empty, but all items hidden', () => {
        const config = new MenuSectionConfig({
            emptyText: 'Test empty text',
            filteredEmptyText: 'Empty due to exclusion',
            emptyURL: AppURL.create('sample', 'new'),
            emptyURLText: 'Test empty link',
            iconURL: '/testProduct/images/samples.svg',
        });
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: sampleSetItemsAllHidden,
            key: 'samples',
        });

        renderWithAppContext(<ProductMenuSection config={config} containerPath="/test/path" section={section} />);

        expect(document.querySelectorAll('.empty-section')).toHaveLength(1);
        expect(document.querySelector('.empty-section')).not.toHaveTextContent('Test empty text');
        expect(document.querySelector('.empty-section').textContent).toBe('Empty due to exclusion');

        expect(document.querySelectorAll('.menu-section-header')).toHaveLength(1);
        expect(document.querySelectorAll('.clickable-item')).toHaveLength(1);
    });

    test('some items hidden', () => {
        const config = new MenuSectionConfig({
            emptyText: 'Test empty text',
            filteredEmptyText: 'Empty due to exclusion',
            emptyURL: AppURL.create('sample', 'new'),
            emptyURLText: 'Test empty link',
            iconURL: '/testProduct/images/samples.svg',
        });
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: sampleSetItemsSomeHidden,
            key: 'samples',
        });

        renderWithAppContext(<ProductMenuSection config={config} containerPath="/test/path" section={section} />);

        expect(document.querySelectorAll('.empty-section')).toHaveLength(0);
        expect(document.querySelectorAll('li')).toHaveLength(3);
    });

    test('section with custom headerURL and headerText', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/test/path"
                section={section}
                config={
                    new MenuSectionConfig({
                        iconURL: '/testProduct/images/samples.svg',
                        headerURLPart: AppURL.create('sample', 'new').addParams({ sort: 'date' }),
                        headerText: 'Custom Sample Sets',
                    })
                }
            />
        );

        expect(document.querySelectorAll('.menu-section-header')).toHaveLength(1);
        expect(document.querySelectorAll('.clickable-item')).toHaveLength(1);
        expect(document.querySelectorAll('.product-menu-section')).toHaveLength(1);
    });

    test('one-column section', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            url: undefined,
            items: sampleSetItems,
            key: 'samples',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/test/path"
                section={section}
                config={
                    new MenuSectionConfig({
                        iconURL: '/testProduct3Columns/images/samples.svg',
                    })
                }
            />
        );
        expect(document.querySelectorAll('ul')).toHaveLength(2);
        expect(document.querySelectorAll('i.fa-spinner')).toHaveLength(1); // verify active job indicator

        const listItems = document.querySelector('.product-menu-section').querySelectorAll('li');
        expect(listItems[0].textContent).toBe('Sample Set 1');
        expect(listItems[1].textContent).toBe('Sample Set 2');
        expect(listItems[2].textContent).toBe('Sample Set 3');
        expect(listItems[3].textContent).toBe('Sample Set 4');
    });

    test('one column section', () => {
        const section = MenuSectionModel.create({
            label: 'Assays',
            items: assayItems,
            key: 'assays',
        });

        const sectionConfig = new MenuSectionConfig({
            iconURL: '/testProduct4Columns/images/assays.svg',
        });

        renderWithAppContext(
            <ProductMenuSection section={section} containerPath="/test/path" config={sectionConfig} />
        );

        expect(document.querySelectorAll('ul')).toHaveLength(2);
        expect(document.querySelectorAll('i.fa-spinner')).toHaveLength(0); // no active jobs present

        const listItems = document.querySelector('.product-menu-section').querySelectorAll('li');
        expect(listItems[0].textContent).toBe('Assay 1');
        expect(listItems[1].textContent).toBe('Assay 2');
        expect(listItems[2].textContent).toBe('Assay 3');
        expect(listItems[3].textContent).toBe('Assay 4');
    });

    test('do not show active job', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/test/path"
                section={section}
                config={
                    new MenuSectionConfig({
                        showActiveJobIcon: false,
                    })
                }
            />
        );

        expect(document.querySelectorAll('i.fa-spinner')).toHaveLength(0);
    });

    test('use custom active job cls', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/test/path"
                section={section}
                config={
                    new MenuSectionConfig({
                        activeJobIconCls: 'job-running-icon',
                    })
                }
            />
        );

        expect(document.querySelectorAll('i.fa-spinner')).toHaveLength(0);
        expect(document.querySelectorAll('i.job-running-icon')).toHaveLength(0);
    });

    test('home project', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/DefaultTestContainer"
                section={section}
                config={
                    new MenuSectionConfig({
                        emptyText: 'Testing empty',
                        emptyAppURL: AppURL.create('home'),
                        emptyURLText: 'Create it',
                    })
                }
            />
        );

        expect(document.querySelector('.empty-section').textContent).toBe('Testing empty');
        expect(document.querySelectorAll('.empty-section-link')).toHaveLength(1);
        expect(document.querySelectorAll('.empty-section-link')[0].textContent).toBe('Create it');
        expect(document.querySelectorAll('.empty-section-link')[0].querySelector('a').getAttribute('href')).toBe(
            '/home'
        );
    });

    test('useOriginalURL', () => {
        const section = MenuSectionModel.create({
            label: 'Sample Sets',
            items: List<MenuSectionModel>(),
            key: 'samples',
            url: 'www.labkey.org',
        });

        renderWithAppContext(
            <ProductMenuSection
                containerPath="/test/sub"
                section={section}
                config={
                    new MenuSectionConfig({
                        useOriginalURL: true,
                    })
                }
            />
        );

        expect(document.querySelectorAll('.menu-section-header')).toHaveLength(1);
        expect(document.querySelectorAll('.menu-section-header')[0].querySelector('a').getAttribute('href')).toBe(
            'www.labkey.org'
        );
    });
});
