/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { act, createRef, FC, memo, useCallback, useState } from 'react';
import { userEvent } from '@testing-library/user-event';

import { renderWithAppContext } from '../../test/reactTestLibraryHelpers';

import { SAMPLE_DOMAIN_DEFAULT_SYSTEM_FIELDS } from '../samples/constants';
import { InferDomainResponse } from '../../../public/InferDomainResponse';

import { DomainDesign } from './models';
import DomainForm, { DomainFormImpl, DomainFormProps } from './DomainForm';
import {
    ATTACHMENT_RANGE_URI,
    BOOLEAN_RANGE_URI,
    DATETIME_RANGE_URI,
    DOMAIN_FIELD_NAME,
    DOMAIN_FIELD_TYPE,
    DOUBLE_RANGE_URI,
    FILELINK_RANGE_URI,
    INT_RANGE_URI,
    MULTILINE_RANGE_URI,
    PARTICIPANTID_CONCEPT_URI,
    SAMPLE_TYPE_CONCEPT_URI,
    STRING_RANGE_URI,
} from './constants';
import { createFormInputId } from './utils';
import { clearFieldDetails, updateDomainField } from './actions';

import { INT_LIST } from './list/constants';

jest.mock('./actions', () => ({
    ...jest.requireActual('./actions'),
    fetchQueries: jest.fn().mockResolvedValue([]),
    getMaxPhiLevel: jest.fn().mockResolvedValue('Restricted'),
}));

interface Props {
    hideInferFromFile?: boolean;
}

const DomainFormContainer: FC<Props> = memo(props => {
    const { hideInferFromFile } = props;
    const [domain, setDomain] = useState<DomainDesign>(() => DomainDesign.create({}));

    const onChange = useCallback((newDomain: DomainDesign) => {
        setDomain(newDomain);
    }, []);

    return <DomainForm domain={domain} domainFormDisplayOptions={{ hideInferFromFile }} onChange={onChange} />;
});

describe('DomainForm', () => {
    function defaultProps(): DomainFormProps {
        return {
            domain: DomainDesign.create({}),
            domainFormDisplayOptions: { hideInferFromFile: true },
            onChange: jest.fn(),
        };
    }

    test('with empty domain form', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    {...defaultProps()}
                    domainFormDisplayOptions={{ hideImportExport: true, hideInferFromFile: true }}
                />
            );
        });

        // Empty panel
        expect(document.getElementsByClassName('domain-form-no-field-panel')).toHaveLength(1);

        // Add button
        expect(document.getElementsByClassName('domain-form-add-btn')).toHaveLength(1);

        // Search field
        expect(document.getElementById('domain-search-input')).toBeNull();

        // Help link
        const help = document.querySelector('div.domain-form-hdr-margins a');
        expect(help.textContent).toBe('Learn more about this tool');
        expect(help.getAttribute('href')).toBe(
            'https://www.labkey.org/Documentation/wiki-page.view?referrer=inPage&name=fieldEditor'
        );

        // No system fields
        expect(document.getElementsByClassName('domain-system-fields')).toHaveLength(0);
    });

    test('with showHeader, helpNoun, and helpTopic', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    {...defaultProps()}
                    domainFormDisplayOptions={{ hideInferFromFile: true }}
                    helpNoun="assay"
                    helpTopic="assays"
                    showHeader
                />
            );
        });

        expect(document.querySelectorAll('.domain-panel-header')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-panel-header-collapsed')).toHaveLength(1);
        expect(document.querySelector('.domain-panel-title').textContent).toBe('Fields');
        expect(document.querySelector('a').textContent).toBe('Learn more about this tool');
        expect(document.querySelector('a').getAttribute('href')).toBe(
            'https://www.labkey.org/Documentation/wiki-page.view?referrer=inPage&name=assays'
        );
    });

    test('domain form with no fields', async () => {
        const domain = DomainDesign.create({
            name: 'no fields',
            description: 'no field description',
            domainURI: 'test',
            domainId: 1,
            fields: [],
            indices: [],
        });

        await act(async () => {
            renderWithAppContext(<DomainForm {...defaultProps()} domain={domain} />);
        });

        expect(document.querySelectorAll('.file-upload__container')).toHaveLength(1);
        expect(document.querySelectorAll('.file-form-formats')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-form-manual-section')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-form-manual-btn')).toHaveLength(1);

        expect(document.querySelectorAll('.domain-toolbar-add-btn')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-toolbar-delete-btn')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-search-input')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-toolbar-toggle-summary')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-field-row')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-field-delete-icon')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-field-details')).toHaveLength(0);
    });

    test('domain form with all field types', async () => {
        const fields = [];
        fields.push({
            name: 'key',
            rangeURI: INT_RANGE_URI,
            propertyId: 1,
            propertyURI: 'test',
        });
        fields.push({
            name: 'string',
            rangeURI: STRING_RANGE_URI,
            propertyId: 2,
            propertyURI: 'test',
        });
        fields.push({
            name: 'multiline',
            rangeURI: MULTILINE_RANGE_URI,
            propertyId: 3,
            propertyURI: 'test',
        });
        fields.push({
            name: 'boolean',
            rangeURI: BOOLEAN_RANGE_URI,
            propertyId: 4,
            propertyURI: 'test',
        });
        fields.push({
            name: 'double',
            rangeURI: DOUBLE_RANGE_URI,
            propertyId: 5,
            propertyURI: 'test',
        });
        fields.push({
            name: 'datetime',
            rangeURI: DATETIME_RANGE_URI,
            propertyId: 6,
            propertyURI: 'test',
        });
        fields.push({
            name: 'file link',
            rangeURI: FILELINK_RANGE_URI,
            propertyId: 7,
            propertyURI: 'test',
        });
        fields.push({
            name: 'participant id',
            rangeURI: STRING_RANGE_URI,
            conceptURI: PARTICIPANTID_CONCEPT_URI,
            propertyId: 8,
            propertyURI: 'test',
        });
        fields.push({
            name: 'attachment',
            rangeURI: ATTACHMENT_RANGE_URI,
            propertyId: 9,
            propertyURI: 'test',
        });
        fields.push({
            name: 'sample',
            rangeURI: STRING_RANGE_URI,
            conceptURI: SAMPLE_TYPE_CONCEPT_URI,
            propertyId: 10,
            propertyURI: 'test',
        });

        const domain = DomainDesign.create({
            name: 'all field types',
            description: 'description',
            domainURI: 'test',
            domainId: 1,
            fields,
            indices: [],
        });

        let container;
        await act(async () => {
            container = renderWithAppContext(<DomainForm domain={domain} onChange={jest.fn()} />);
        });

        expect(document.querySelectorAll('.file-upload__container')).toHaveLength(0);
        expect(document.querySelectorAll('.file-form-formats')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-form-manual-section')).toHaveLength(0);
        expect(document.querySelectorAll('.domain-form-manual-btn')).toHaveLength(0);

        expect(document.querySelectorAll('.domain-toolbar-add-btn')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-toolbar-delete-btn')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-search-input')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-toolbar-toggle-summary')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-field-row')).toHaveLength(11);
        expect(document.querySelectorAll('.domain-field-delete-icon')).toHaveLength(10);

        expect(document.querySelectorAll('.domain-field-details')).toHaveLength(10);
        expect(document.querySelectorAll('.domain-field-details')[0].textContent).toContain('');
    });

    test('domain form with updated fields', async () => {
        const fields = [];
        fields.push({
            name: 'fieldname',
            rangeURI: INT_RANGE_URI,
            propertyId: 0,
            propertyURI: 'test',
        });
        fields.push({
            name: 'string changed to boolean',
            rangeURI: STRING_RANGE_URI,
            propertyId: 1,
            propertyURI: 'test',
        });
        fields.push({
            name: 'int changed to participant',
            rangeURI: INT_RANGE_URI,
            propertyId: 2,
            propertyURI: 'test',
        });

        let domain = DomainDesign.create({
            name: 'update field types',
            description: 'description',
            domainURI: 'test',
            domainId: 1,
            fields,
            indices: [],
        });

        domain = updateDomainField(domain, { id: createFormInputId(DOMAIN_FIELD_NAME, 0, 0), value: 'newfieldname' });
        domain = updateDomainField(domain, { id: createFormInputId(DOMAIN_FIELD_TYPE, 0, 1), value: 'boolean' });
        domain = updateDomainField(domain, { id: createFormInputId(DOMAIN_FIELD_TYPE, 0, 2), value: 'ParticipantId' });

        await act(async () => {
            renderWithAppContext(<DomainForm domain={domain} onChange={jest.fn()} />);
        });

        expect(document.querySelectorAll('.domain-toolbar-add-btn')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-toolbar-delete-btn')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-search-input')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-toolbar-toggle-summary')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-field-row')).toHaveLength(4);
        expect(document.querySelectorAll('.domain-field-delete-icon')).toHaveLength(3);
        expect(document.querySelectorAll('.domain-field-details')).toHaveLength(3);
        expect(document.querySelectorAll('.domain-field-details')[0].textContent).toContain('Updated');
    });

    test('domain form updated field, cleared details', async () => {
        const fields = [];
        fields.push({
            name: 'fieldname',
            rangeURI: INT_RANGE_URI,
            propertyId: 0,
            propertyURI: 'test',
        });

        let domain = DomainDesign.create({
            name: 'update field types',
            description: 'description',
            domainURI: 'test',
            domainId: 1,
            fields,
            indices: [],
            key: 1,
        });

        domain = updateDomainField(domain, { id: createFormInputId(DOMAIN_FIELD_NAME, 0, 0), value: 'newfieldname' });
        domain = clearFieldDetails(domain);

        await act(async () => {
            renderWithAppContext(<DomainForm domain={domain} key="domainForm" onChange={jest.fn()} />);
        });

        expect(document.querySelectorAll('.domain-field-row')).toHaveLength(2);
        expect(document.querySelectorAll('.domain-field-delete-icon')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-field-details')).toHaveLength(1);
        expect(document.querySelectorAll('.domain-field-details')[0].textContent).toContain('');
    });

    test('domain form initCollapsed', async () => {
        const domain = DomainDesign.create({
            name: 'collapsed with two fields',
            fields: [
                {
                    name: 'key',
                    rangeURI: INT_RANGE_URI,
                    propertyId: 1,
                    propertyURI: 'test',
                },
                {
                    name: 'string',
                    rangeURI: STRING_RANGE_URI,
                    propertyId: 2,
                    propertyURI: 'test',
                },
            ],
        });

        await act(async () => {
            renderWithAppContext(<DomainForm collapsible={false} domain={domain} initCollapsed onChange={jest.fn()} />);
        });

        expect(document.getElementsByClassName('domain-panel-header-collapsed')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-panel-status-icon-green')).toHaveLength(0);
        expect(document.getElementsByClassName('domain-panel-status-icon-blue')).toHaveLength(0);
    });

    test('domain form initCollapsed and markComplete', async () => {
        const domain = DomainDesign.create({
            name: 'collapsed and markComplete',
            fields: [
                {
                    name: 'key',
                    rangeURI: INT_RANGE_URI,
                    propertyId: 1,
                    propertyURI: 'test',
                },
                {
                    name: 'string',
                    rangeURI: STRING_RANGE_URI,
                    propertyId: 2,
                    propertyURI: 'test',
                },
            ],
        });

        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    collapsible={false}
                    domain={domain}
                    initCollapsed
                    onChange={jest.fn()}
                    panelStatus="COMPLETE"
                />
            );
        });

        expect(document.getElementsByClassName('domain-panel-header-collapsed')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-panel-status-icon-green')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-panel-status-icon-blue')).toHaveLength(0);
    });

    test('domain form headerPrefix', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    {...defaultProps()}
                    collapsible={false}
                    domain={DomainDesign.create({ name: 'Foo headerPrefix' })}
                    headerPrefix="Foo" // this text should be removed from the panel header display text
                    initCollapsed
                />
            );
        });

        const panelTitles = document.getElementsByClassName('domain-panel-title');
        expect(panelTitles).toHaveLength(1);
        expect(panelTitles[0].textContent).toBe('headerPrefix');
    });

    test('with hideInferFromFile false', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainForm {...defaultProps()} domainFormDisplayOptions={{ hideInferFromFile: false }} />
            );
        });

        expect(document.getElementsByClassName('domain-form-no-field-panel')).toHaveLength(0);
        expect(document.getElementsByClassName('translator--toggle__wizard')).toHaveLength(1);
    });

    test('with hideImportExport false', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainForm {...defaultProps()} domainFormDisplayOptions={{ hideInferFromFile: false }} />
            );
        });

        expect(document.getElementsByClassName('domain-form-no-field-panel')).toHaveLength(0);
        expect(document.getElementsByClassName('translator--toggle__wizard')).toHaveLength(1);
    });

    test('with hideInferFromFile true and hideImportExport true', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    {...defaultProps()}
                    domainFormDisplayOptions={{ hideInferFromFile: true, hideImportExport: true }}
                />
            );
        });

        expect(document.getElementsByClassName('domain-form-no-field-panel')).toHaveLength(1);
        expect(document.getElementsByClassName('translator--toggle__wizard')).toHaveLength(0);

        expect(document.getElementsByClassName('domain-form-manual-section').length).toEqual(0);
        expect(document.getElementsByClassName('file-form-formats').length).toEqual(0);
        expect(document.getElementsByClassName('domain-toolbar-export-btn').length).toEqual(0);
        expect(document.getElementsByClassName('domain-field-top-noBuffer').length).toEqual(1);
    });

    test('hideInferFromFile false click domain-form-manual-btn', async () => {
        await act(async () => {
            renderWithAppContext(<DomainFormContainer hideInferFromFile={false} />);
        });

        expect(document.getElementsByClassName('translator--toggle__wizard')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-form-manual-btn')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-field-row')).toHaveLength(0);
        await act(async () => {
            await userEvent.click(document.querySelector('.domain-form-manual-btn>button'));
        });
        expect(document.getElementsByClassName('translator--toggle__wizard')).toHaveLength(0);
        expect(document.getElementsByClassName('domain-form-manual-btn')).toHaveLength(0);
        expect(document.getElementsByClassName('domain-floating-hdr')).toHaveLength(1);
    });

    test('header click for expand and collapse', async () => {
        const name = 'header click';
        const domain = DomainDesign.create({
            name,
            fields: [
                {
                    name: 'key',
                    rangeURI: INT_RANGE_URI,
                    propertyId: 1,
                    propertyURI: 'test',
                },
            ],
        });

        await act(async () => {
            renderWithAppContext(<DomainForm collapsible controlledCollapse domain={domain} onChange={jest.fn()} />);
        });

        expect(document.getElementsByClassName('domain-panel-header-expanded')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-panel-header-collapsed')).toHaveLength(0);
        expect(document.getElementsByClassName('domain-panel-header')[0].textContent).toBe(name + '1 Field Defined');

        // first click will collapse the panel, but header text shouldn't change
        await act(async () => {
            await userEvent.click(document.querySelector('.domain-panel-header'));
        });
        expect(document.getElementsByClassName('domain-panel-header-expanded')).toHaveLength(0);
        expect(document.getElementsByClassName('domain-panel-header-collapsed')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-panel-header')[0].textContent).toBe(name + '1 Field Defined');

        // second click will re-expand the panel, but header text shouldn't change
        await act(async () => {
            await userEvent.click(document.querySelector('.domain-panel-header'));
        });
        expect(document.getElementsByClassName('domain-panel-header-expanded')).toHaveLength(1);
        expect(document.getElementsByClassName('domain-panel-header-collapsed')).toHaveLength(0);
        expect(document.getElementsByClassName('domain-panel-header')[0].textContent).toBe(name + '1 Field Defined');
    });

    test('Show app header', async () => {
        const name = 'header click';
        const domain = DomainDesign.create({
            name,
            fields: [
                {
                    name: 'key',
                    rangeURI: INT_RANGE_URI,
                    propertyId: 1,
                    propertyURI: 'test',
                },
            ],
        });

        const _headerId = 'mock-app-header';
        const _headerText = 'This is a mock app header';

        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    appDomainHeaderRenderer={jest.fn().mockReturnValue(<div id={_headerId}>{_headerText}</div>)}
                    collapsible
                    domain={domain}
                    onChange={jest.fn()}
                />
            );
        });

        expect(document.getElementsByClassName('domain-floating-hdr')).toHaveLength(1);
        expect(document.querySelector('#' + _headerId).textContent).toBe(_headerText);
    });

    test('domain form with hide required', async () => {
        const fields = [];
        fields.push({
            name: 'key',
            rangeURI: INT_RANGE_URI,
            propertyId: 1,
            propertyURI: 'test',
        });

        const domain = DomainDesign.create({
            name: 'Hide required',
            description: 'domain form with no required fields',
            domainURI: 'test',
            domainId: 1,
            fields,
            indices: [],
        });

        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    domain={domain}
                    domainFormDisplayOptions={{
                        hideRequired: true,
                    }}
                    onChange={jest.fn()}
                />
            );
        });

        const rows = document.getElementsByClassName('domain-row-container');
        expect(rows[0].textContent).toBe('Select all fieldsName *Data Type *Details'); // no Required
    });

    test('domain form with hide add fields button', async () => {
        const domain = DomainDesign.create({});

        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    domain={domain}
                    domainFormDisplayOptions={{
                        hideAddFieldsButton: true,
                        hideInferFromFile: true,
                    }}
                    onChange={jest.fn()}
                />
            );
        });

        // Add button
        expect(document.getElementsByClassName('domain-form-add-btn')).toHaveLength(0);
    });

    test('using default false for hideImportExport', async () => {
        const domain = DomainDesign.create({});

        await act(async () => {
            renderWithAppContext(<DomainForm domain={domain} onChange={jest.fn()} />);
        });

        expect(document.getElementsByClassName('domain-form-manual-section').length).toEqual(1);
        expect(document.querySelector('.file-form-formats').textContent).toContain('.json');
        expect(document.getElementsByClassName('domain-toolbar-export-btn').length).toEqual(0);
        expect(document.getElementsByClassName('domain-field-top-noBuffer').length).toEqual(0);
    });

    test('using default for hideImportExport, field view', async () => {
        const fields = [];
        fields.push({
            name: 'key',
            rangeURI: INT_RANGE_URI,
            propertyId: 1,
            propertyURI: 'test',
        });

        const domain = DomainDesign.create({
            name: 'default hideImportExport false field view',
            description: 'basic list domain form',
            domainURI: 'test',
            domainId: 1,
            fields,
            indices: [],
        });

        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    domain={domain}
                    domainFormDisplayOptions={{
                        hideRequired: true,
                    }}
                    onChange={jest.fn()}
                />
            );
        });

        expect(document.getElementsByClassName('domain-toolbar-export-btn').length).toEqual(1);
        expect(document.getElementsByClassName('domain-field-top-noBuffer').length).toEqual(1);

        const actionButtons = document.getElementsByClassName('container--action-button');
        expect(actionButtons.length).toBe(4);
        expect(actionButtons[2].getAttribute('disabled')).toBeNull(); // export button
    });

    test('using hideImportExport, field view', async () => {
        const fields = [];
        fields.push({
            name: 'key',
            rangeURI: INT_RANGE_URI,
            propertyId: 1,
            propertyURI: 'test',
        });

        const domain = DomainDesign.create({
            name: 'hideImportExport field view',
            description: 'basic list domain form',
            domainURI: 'test',
            domainId: 1,
            fields,
            indices: [],
        });

        await act(async () => {
            renderWithAppContext(
                <DomainForm
                    domain={domain}
                    domainFormDisplayOptions={{
                        hideRequired: true,
                        hideImportExport: true,
                    }}
                    onChange={jest.fn()}
                />
            );
        });

        expect(document.getElementsByClassName('domain-toolbar-export-btn').length).toEqual(0);
        expect(document.getElementsByClassName('domain-field-top-noBuffer').length).toEqual(1);

        const actionButtons = document.getElementsByClassName('container--action-button');
        expect(actionButtons.length).toBe(3);
    });

    test('with summaryViewMode', async () => {
        const fields = [];
        fields.push({ name: 'Field0' });
        fields.push({ name: 'Field1' });
        fields.push({ name: 'Field2' });

        const domain = DomainDesign.create({ fields });

        await act(async () => {
            renderWithAppContext(<DomainFormImpl domain={domain} onChange={jest.fn()} />);
        });

        expect(document.getElementsByClassName('domain-field-row').length).toEqual(4);
        expect(document.getElementsByClassName('table-responsive').length).toEqual(0);
        expect(document.getElementsByClassName('domain-field-toolbar').length).toEqual(1);

        await act(async () => {
            const toggles = document.getElementsByClassName('toggle')[0].getElementsByClassName('btn');
            await userEvent.click(toggles[0]);
        });

        expect(document.getElementsByClassName('domain-field-row').length).toEqual(0);
        expect(document.getElementsByClassName('table-responsive').length).toEqual(1);
        expect(document.getElementsByClassName('domain-field-toolbar').length).toEqual(1);
        expect(document.querySelector('.table-responsive').textContent.indexOf('Is Primary Key')).toBe(-1);
    });

    // 'Is Primary Key' column should only render on List domains
    test('with summaryViewMode isPrimaryKey column, VarList', async () => {
        const fields = [];
        fields.push({ name: 'Field0' });
        fields.push({ name: 'Field1' });
        fields.push({ name: 'Field2' });

        const domain = DomainDesign.create({ fields, domainKindName: 'VarList' });

        await act(async () => {
            renderWithAppContext(<DomainFormImpl domain={domain} onChange={jest.fn()} />);
        });

        await act(async () => {
            const toggles = document.getElementsByClassName('toggle')[0].getElementsByClassName('btn');
            await userEvent.click(toggles[0]);
        });

        expect(document.querySelector('.table-responsive').textContent).toContain('Is Primary Key');
    });

    test('with summaryViewMode isPrimaryKey column, IntList', async () => {
        const fields = [];
        fields.push({ name: 'Field0' });
        fields.push({ name: 'Field1' });
        fields.push({ name: 'Field2' });
        const domain = DomainDesign.create({ fields, domainKindName: INT_LIST });

        await act(async () => {
            renderWithAppContext(<DomainFormImpl domain={domain} onChange={jest.fn()} />);
        });

        await act(async () => {
            const toggles = document.getElementsByClassName('toggle')[0].getElementsByClassName('btn');
            await userEvent.click(toggles[0]);
        });

        expect(document.querySelector('.table-responsive').textContent).toContain('Is Primary Key');
    });

    test('with systemFields', async () => {
        await act(async () => {
            renderWithAppContext(
                <DomainFormImpl {...defaultProps()} systemFields={SAMPLE_DOMAIN_DEFAULT_SYSTEM_FIELDS} />
            );
        });

        expect(document.getElementsByClassName('domain-system-fields')).toHaveLength(1);
    });

    describe('maxFields', () => {
        const twoFields = DomainDesign.create({
            fields: [
                { name: 'a', rangeURI: STRING_RANGE_URI },
                { name: 'b', rangeURI: STRING_RANGE_URI },
            ],
        });

        async function renderForm(maxFields: number, maxFieldsMessage?: string): Promise<void> {
            await act(async () => {
                renderWithAppContext(
                    <DomainForm
                        {...defaultProps()}
                        domain={twoFields}
                        domainFormDisplayOptions={{ hideInferFromFile: true, maxFields, maxFieldsMessage }}
                    />
                );
            });
        }

        const addButtons = (): HTMLButtonElement[] =>
            Array.from(document.querySelectorAll('.domain-toolbar-add-btn button, .domain-form-add-btn button'));

        test('below the max', async () => {
            await renderForm(3);
            const buttons = addButtons();
            expect(buttons).toHaveLength(2);
            buttons.forEach(button => expect(button).not.toBeDisabled());
        });

        test.each([
            ['custom message', 'Only two, sorry.', 'Only two, sorry.'],
            ['default message', undefined, 'At most 2 fields can be added.'],
        ])('at the max, %s', async (_, maxFieldsMessage, expected) => {
            await renderForm(2, maxFieldsMessage);
            const buttons = addButtons();
            expect(buttons).toHaveLength(2);
            buttons.forEach(button => expect(button).toBeDisabled());
            await userEvent.hover(buttons[0]);
            expect(document.querySelector('.popover').textContent).toBe(expected);
        });

        test('rejects a JSON import past the max', async () => {
            const onChange = jest.fn();
            const form = createRef<DomainFormImpl>();
            await act(async () => {
                renderWithAppContext(
                    <DomainFormImpl
                        domain={DomainDesign.create({})}
                        domainFormDisplayOptions={{ maxFields: 1, maxFieldsMessage: 'One field only.' }}
                        onChange={onChange}
                        ref={form}
                    />
                );
            });
            const file = new File(
                [
                    JSON.stringify([
                        { name: 'a', rangeURI: STRING_RANGE_URI },
                        { name: 'b', rangeURI: STRING_RANGE_URI },
                    ]),
                ],
                'fields.json'
            );
            onChange.mockClear();
            const response = await form.current.importFieldsFromJson(file);
            expect(response).toEqual({ success: false, msg: 'One field only.' });
            expect(onChange).not.toHaveBeenCalled();
        });

        async function renderImpl(domain: DomainDesign, maxFieldsMessage?: string) {
            const onChange = jest.fn();
            const form = createRef<DomainFormImpl>();
            await act(async () => {
                renderWithAppContext(
                    <DomainFormImpl
                        domain={domain}
                        domainFormDisplayOptions={{ maxFields: 2, maxFieldsMessage }}
                        onChange={onChange}
                        ref={form}
                    />
                );
            });
            onChange.mockClear();
            return { form, onChange };
        }

        test('rejects fields inferred from a file past the max', async () => {
            const { form, onChange } = await renderImpl(DomainDesign.create({}), 'Two fields only.');
            const response = InferDomainResponse.create({
                fields: ['a', 'b', 'c'].map(name => ({ name, rangeURI: STRING_RANGE_URI })),
            });
            await act(async () => form.current.handleFilePreviewLoad(response, new File(['a,b,c'], 'fields.csv')));
            expect(onChange).not.toHaveBeenCalled();
            expect(document.body).toHaveTextContent('Two fields only.');
        });

        test('adding a field at the max does nothing', async () => {
            const { form, onChange } = await renderImpl(twoFields);
            await act(async () => form.current.applyAddField());
            expect(onChange).not.toHaveBeenCalled();
        });

        test('an empty message falls back to the default', async () => {
            await renderImpl(twoFields, '');
            const button = document.querySelector('.domain-toolbar-add-btn button');
            expect(button).toBeDisabled();
            await userEvent.hover(button);
            expect(document.querySelector('.popover').textContent).toBe('At most 2 fields can be added.');
        });
    });
});
