/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { act } from 'react';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';

import { renderWithAppContext } from '../../test/reactTestLibraryHelpers';

import { DomainField, DomainFieldError } from './models';
import {
    ATTACHMENT_TYPE,
    CALCULATED_TYPE,
    DATETIME_TYPE,
    DOUBLE_TYPE,
    PARTICIPANT_TYPE,
    PROP_DESC_TYPES,
    SAMPLE_TYPE,
    TEXT_TYPE,
} from './PropDescType';

import { DomainRow, DomainRowProps, shouldShowConfirmDataTypeChange } from './DomainRow';
import {
    ATTACHMENT_RANGE_URI,
    CALCULATED_CONCEPT_URI,
    DATETIME_RANGE_URI,
    DOMAIN_EDITABLE_DEFAULT,
    DOMAIN_FIELD_ADV,
    DOMAIN_FIELD_DELETE,
    DOMAIN_FIELD_DETAILS,
    DOMAIN_FIELD_EXPAND,
    DOMAIN_FIELD_NAME,
    DOMAIN_FIELD_REQUIRED,
    DOMAIN_FIELD_TYPE,
    DOMAIN_LAST_ENTERED_DEFAULT,
    DOMAIN_NON_EDITABLE_DEFAULT,
    DOUBLE_RANGE_URI,
    FIELD_NAME_CHAR_WARNING_INFO,
    FIELD_NAME_CHAR_WARNING_MSG,
    INT_RANGE_URI,
    MULTI_CHOICE_RANGE_URI,
    PHILEVEL_RESTRICTED_PHI,
    SEVERITY_LEVEL_ERROR,
    SEVERITY_LEVEL_WARN,
    STRING_RANGE_URI,
    TEXT_CHOICE_CONCEPT_URI,
} from './constants';

import { getTextChoiceInUseValues } from './actions';

import { getTestAPIWrapper } from '../../APIWrapper';
import { getDomainPropertiesTestAPIWrapper } from './APIWrapper';

import { createFormInputId } from './utils';

jest.mock('./actions', () => ({
    ...jest.requireActual('./actions'),
    fetchQueries: jest.fn().mockResolvedValue([]),
    getTextChoiceInUseValues: jest.fn().mockResolvedValue({ hasMultiValue: false, useCount: {} }),
}));

const wrapDraggable = element => {
    return (
        <DragDropContext onDragEnd={jest.fn()}>
            <Droppable droppableId="domain-form-droppable">
                {provided => (
                    <div ref={provided.innerRef} {...provided.droppableProps}>
                        {element}
                        {provided.placeholder}
                    </div>
                )}
            </Droppable>
        </DragDropContext>
    );
};

const DEFAULT_OPTIONS = [DOMAIN_EDITABLE_DEFAULT, DOMAIN_LAST_ENTERED_DEFAULT, DOMAIN_NON_EDITABLE_DEFAULT];

describe('DomainRow', () => {
    function getDefaultProps(): DomainRowProps {
        return {
            allowTextChoiceValueRenames: true,
            allowUniqueConstraintProperties: false,
            availableTypes: PROP_DESC_TYPES,
            defaultDefaultValueType: DOMAIN_EDITABLE_DEFAULT,
            defaultValueOptions: DEFAULT_OPTIONS,
            domainIndex: 1,
            dragging: false,
            expanded: false,
            field: DomainField.create({}),
            getDomainFields: jest.fn().mockReturnValue({}),
            helpNoun: 'domain',
            index: 1,
            maxPhiLevel: PHILEVEL_RESTRICTED_PHI,
            onChange: jest.fn(),
            onDelete: jest.fn(),
            onExpand: jest.fn(),
            showDefaultValueSettings: true,
        };
    }

    test('string field test', async () => {
        const _index = 1;
        const _domainIndex = 1;
        const _name = 'stringField';

        const field = DomainField.create({
            name: _name,
            rangeURI: TEXT_TYPE.rangeURI,
            propertyId: 1,
            propertyURI: 'test',
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow {...getDefaultProps()} domainIndex={_domainIndex} field={field} index={_index} />
                )
            );
        });

        const type = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_TYPE, _domainIndex, _index));
        expect(type.length).toEqual(1);

        const name = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_NAME, _domainIndex, _index));
        expect(name.length).toEqual(1);
        expect(name[0].getAttribute('value')).toEqual(_name);

        const req = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_REQUIRED, _domainIndex, _index));
        expect(req.length).toEqual(1);
    });

    test('decimal field', async () => {
        const _index = 2;
        const _domainIndex = 1;
        const _name = 'decimalField';

        const field = DomainField.create({
            name: _name,
            rangeURI: DOUBLE_TYPE.rangeURI,
            propertyId: 1,
            propertyURI: 'test',
            required: true,
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow {...getDefaultProps()} domainIndex={_domainIndex} field={field} index={_index} />
                )
            );
        });

        const type = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_TYPE, _domainIndex, _index));
        expect(type.length).toEqual(1);

        const name = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_NAME, _domainIndex, _index));
        expect(name.length).toEqual(1);
        expect(name[0].getAttribute('value')).toEqual(_name);

        const req = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_REQUIRED, _domainIndex, _index));
        expect(req.length).toEqual(1);
    });

    test('date time field', async () => {
        const _index = 0;
        const _domainIndex = 1;
        const _name = 'dateTimeField';

        const field = DomainField.create({
            name: _name,
            rangeURI: DATETIME_TYPE.rangeURI,
            propertyId: 1,
            propertyURI: 'test',
            required: false,
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow {...getDefaultProps()} domainIndex={_domainIndex} field={field} index={_index} />
                )
            );
        });

        const type = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_TYPE, _domainIndex, _index));
        expect(type.length).toEqual(1);

        const name = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_NAME, _domainIndex, _index));
        expect(name.length).toEqual(1);
        expect(name[0].getAttribute('value')).toEqual(_name);

        const req = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_REQUIRED, _domainIndex, _index));
        expect(req.length).toEqual(1);
    });

    test('participant id field', async () => {
        const _index = 0;
        const _domainIndex = 1;
        const _name = 'participantField';

        const field = DomainField.create({
            name: _name,
            rangeURI: PARTICIPANT_TYPE.rangeURI,
            conceptURI: PARTICIPANT_TYPE.conceptURI,
            propertyId: 1,
            propertyURI: 'test',
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow {...getDefaultProps()} domainIndex={_domainIndex} field={field} index={_index} />
                )
            );
        });

        const type = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_TYPE, _domainIndex, _index));
        expect(type.length).toEqual(1);

        const name = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_NAME, _domainIndex, _index));
        expect(name.length).toEqual(1);
        expect(name[0].getAttribute('value')).toEqual(_name);

        const req = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_REQUIRED, _domainIndex, _index));
        expect(req.length).toEqual(1);

        // Verify not expanded
        const expandButton = document.querySelectorAll(
            '#' + createFormInputId(DOMAIN_FIELD_EXPAND, _domainIndex, _index)
        );
        expect(expandButton.length).toEqual(1);

        const deleteButton = document.querySelectorAll(
            '#' + createFormInputId(DOMAIN_FIELD_DELETE, _domainIndex, _index)
        );
        expect(deleteButton.length).toEqual(1);

        const advButton = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_ADV, _domainIndex, _index));
        expect(advButton.length).toEqual(0);

        // the expanded options are not mounted until the row is first expanded
        const sectionLabel = document.querySelectorAll('.domain-field-section-heading');
        expect(sectionLabel.length).toEqual(0);
    });

    test('attachment field', async () => {
        const _index = 0;
        const _domainIndex = 0;
        const _name = 'attachmentField';

        const field = DomainField.create({
            name: _name,
            rangeURI: ATTACHMENT_TYPE.rangeURI,
            propertyId: 1,
            propertyURI: 'test',
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow
                        {...getDefaultProps()}
                        domainIndex={_domainIndex}
                        expanded
                        field={field}
                        index={_index}
                    />
                )
            );
        });

        const type = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_TYPE, _domainIndex, _index));
        expect(type.length).toEqual(1);

        const name = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_NAME, _domainIndex, _index));
        expect(name.length).toEqual(1);
        expect(name[0].getAttribute('value')).toEqual(_name);

        const req = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_REQUIRED, _domainIndex, _index));
        expect(req.length).toEqual(1);

        // Verify expanded
        const expandButton = document.querySelectorAll(
            '#' + createFormInputId(DOMAIN_FIELD_EXPAND, _domainIndex, _index)
        );
        expect(expandButton.length).toEqual(1);

        const deleteButton = document.querySelectorAll(
            '#' + createFormInputId(DOMAIN_FIELD_DELETE, _domainIndex, _index)
        );
        expect(deleteButton.length).toEqual(1);

        const advButton = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_ADV, _domainIndex, _index));
        expect(advButton.length).toEqual(1);

        const sectionLabel = document.querySelectorAll('.domain-field-section-heading');
        expect(sectionLabel.length).toEqual(3);
    });

    test('text choice field does not query until first expanded', async () => {
        const loadInUseValues = getTextChoiceInUseValues as jest.Mock;
        loadInUseValues.mockClear();

        const field = DomainField.create({
            name: 'textChoiceField',
            rangeURI: STRING_RANGE_URI,
            conceptURI: TEXT_CHOICE_CONCEPT_URI,
            propertyId: 1,
            propertyURI: 'test',
        });
        const props = {
            ...getDefaultProps(),
            domainIndex: 0,
            field,
            index: 0,
            queryName: 'TestSampleType',
            schemaName: 'samples',
        };

        let rerender;
        await act(async () => {
            ({ rerender } = renderWithAppContext(wrapDraggable(<DomainRow {...props} expanded={false} />)));
        });
        expect(loadInUseValues).not.toHaveBeenCalled();

        await act(async () => {
            rerender(wrapDraggable(<DomainRow {...props} expanded />));
        });
        expect(loadInUseValues).toHaveBeenCalledTimes(1);

        // the options stay mounted once loaded, so collapsing and reopening doesn't query again
        await act(async () => {
            rerender(wrapDraggable(<DomainRow {...props} expanded={false} />));
        });
        await act(async () => {
            rerender(wrapDraggable(<DomainRow {...props} expanded />));
        });
        expect(loadInUseValues).toHaveBeenCalledTimes(1);
    });

    test('saved calculated field validates its expression while collapsed', async () => {
        // the lazy mount must not hide the 'Field expression is invalid.' warning on a collapsed row
        const parseCalculatedColumn = jest.fn().mockResolvedValue({ error: 'bad expression' });
        const onChange = jest.fn();
        const field = DomainField.create({
            name: 'calcField',
            conceptURI: CALCULATED_CONCEPT_URI,
            valueExpression: 'SELECT missingColumn',
            propertyId: 1,
            propertyURI: 'test',
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow
                        {...getDefaultProps()}
                        domainIndex={0}
                        expanded={false}
                        field={field}
                        index={0}
                        onChange={onChange}
                    />
                ),
                {
                    appContext: {
                        api: getTestAPIWrapper(jest.fn, {
                            domain: getDomainPropertiesTestAPIWrapper(jest.fn, { parseCalculatedColumn }),
                        }),
                    },
                }
            );
        });

        expect(parseCalculatedColumn).toHaveBeenCalledTimes(1);
        const warning = onChange.mock.calls
            .flatMap(call => call[0])
            .find(change => change?.value instanceof DomainFieldError)?.value;
        expect(warning.message).toEqual('Field expression is invalid.');
        expect(warning.severity).toEqual(SEVERITY_LEVEL_WARN);
    });

    test('Sample Field', async () => {
        const _index = 0;
        const _domainIndex = 1;
        const _name = 'sampleField';

        const field = DomainField.create({
            name: _name,
            rangeURI: SAMPLE_TYPE.rangeURI,
            conceptURI: SAMPLE_TYPE.conceptURI,
            propertyId: 1,
            propertyURI: 'test',
            required: false,
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(
                    <DomainRow {...getDefaultProps()} domainIndex={_domainIndex} field={field} index={_index} />
                )
            );
        });

        const type = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_TYPE, _domainIndex, _index));
        expect(type.length).toEqual(1);

        const name = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_NAME, _domainIndex, _index));
        expect(name.length).toEqual(1);
        expect(name[0].getAttribute('value')).toEqual(_name);

        const req = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_REQUIRED, _domainIndex, _index));
        expect(req.length).toEqual(1);
    });

    test('client side warning on field', async () => {
        const fieldName = '#ColumnAwesome';
        const severity = SEVERITY_LEVEL_WARN;
        const domainFieldError = new DomainFieldError({
            message: FIELD_NAME_CHAR_WARNING_MSG,
            extraInfo: FIELD_NAME_CHAR_WARNING_INFO,
            fieldName,
            propertyId: undefined,
            severity,
            index: 0,
        });

        const field = DomainField.create({
            name: fieldName,
            rangeURI: ATTACHMENT_RANGE_URI,
            propertyId: undefined, // new field
            propertyURI: 'test',
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(<DomainRow {...getDefaultProps()} field={field} fieldError={domainFieldError} />)
            );
        });

        // test row highlighting for a warning
        const warningRowClass = document.querySelectorAll('.domain-row-border-warning');
        expect(warningRowClass.length).toEqual(1);

        // test warning message
        const rowDetails = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_DETAILS, 1, 1));
        expect(rowDetails.length).toEqual(1);
        const expected = severity + ': ' + FIELD_NAME_CHAR_WARNING_MSG;
        expect(rowDetails[0].textContent).toContain(expected);
    });

    test('server side error on reserved field', async () => {
        const message = "'modified' is a reserved field name in 'CancerCuringStudy'";
        const fieldName = 'modified';
        const severity = SEVERITY_LEVEL_ERROR;
        const domainFieldError = new DomainFieldError({
            message,
            fieldName,
            propertyId: undefined,
            severity,
            index: 0,
        });

        const field = DomainField.create({
            name: fieldName,
            rangeURI: ATTACHMENT_RANGE_URI,
            propertyId: undefined, // new field
            propertyURI: 'test',
        });

        await act(async () => {
            renderWithAppContext(
                wrapDraggable(<DomainRow {...getDefaultProps()} field={field} fieldError={domainFieldError} />)
            );
        });

        // test row highlighting for error
        const warningRowClass = document.querySelectorAll('.domain-row-border-error');
        expect(warningRowClass.length).toEqual(1);

        // test error message
        const rowDetails = document.querySelectorAll('#' + createFormInputId(DOMAIN_FIELD_DETAILS, 1, 1));
        expect(rowDetails.length).toEqual(1);
        const expected = 'New Field. ' + severity + ': ' + message;
        expect(rowDetails[0].textContent).toContain(expected);
    });
});

describe('shouldShowConfirmDataTypeChange', () => {
    test('should return false for same type', () => {
        expect(shouldShowConfirmDataTypeChange(STRING_RANGE_URI, STRING_RANGE_URI)).toBe(false);
    });

    test('should return true for converting to number', () => {
        expect(shouldShowConfirmDataTypeChange(STRING_RANGE_URI, DOUBLE_RANGE_URI)).toBe(true);
        expect(shouldShowConfirmDataTypeChange(INT_RANGE_URI, DOUBLE_RANGE_URI)).toBe(true);
    });

    test('should return true for converting to date', () => {
        expect(shouldShowConfirmDataTypeChange(STRING_RANGE_URI, DATETIME_RANGE_URI)).toBe(true);
    });

    test('should return true for converting to multi-choice', () => {
        expect(shouldShowConfirmDataTypeChange(STRING_RANGE_URI, MULTI_CHOICE_RANGE_URI)).toBe(true);
    });

    test('should return true for converting non-string/non-multichoice to string', () => {
        expect(shouldShowConfirmDataTypeChange(INT_RANGE_URI, STRING_RANGE_URI)).toBe(true);
    });

    test('should return true for converting multiChoice to string', () => {
        expect(shouldShowConfirmDataTypeChange(MULTI_CHOICE_RANGE_URI, STRING_RANGE_URI)).toBe(true);
    });

    test('should return true for converting multiChoice to textChoice', () => {
        expect(shouldShowConfirmDataTypeChange(MULTI_CHOICE_RANGE_URI, TEXT_CHOICE_CONCEPT_URI)).toBe(true);
    });

    test('should return true for converting textChoice to multiChoice', () => {
        expect(shouldShowConfirmDataTypeChange(TEXT_CHOICE_CONCEPT_URI, MULTI_CHOICE_RANGE_URI)).toBe(true);
    });

    test('should return false for converting textChoice to text', () => {
        expect(shouldShowConfirmDataTypeChange(TEXT_CHOICE_CONCEPT_URI, STRING_RANGE_URI)).toBe(false);
    });

    test('should return false for converting text to textChoice', () => {
        expect(shouldShowConfirmDataTypeChange(STRING_RANGE_URI, TEXT_CHOICE_CONCEPT_URI)).toBe(false);
    });

    test('should return true for converting text to multiChoice', () => {
        expect(shouldShowConfirmDataTypeChange(STRING_RANGE_URI, MULTI_CHOICE_RANGE_URI)).toBe(true);
    });
});
