/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { List } from 'immutable';

import { GRID_NAME_INDEX, GRID_SELECTION_INDEX } from '../../constants';

import { CONCEPT_CACHE } from '../ontology/actions';

import { GridColumn } from '../base/models/GridColumn';
import { TEST_PROJECT_CONTAINER } from '../../containerFixtures';
import { setTestServerContext } from '../../test/serverContext';

import { ConceptModel } from '../ontology/models';

import {
    ATTACHMENT_TYPE,
    AUTOINT_TYPE,
    BOOLEAN_TYPE,
    CALCULATED_TYPE,
    DATE_TYPE,
    DATETIME_TYPE,
    DOUBLE_TYPE,
    FILE_TYPE,
    INTEGER_TYPE,
    LOOKUP_TYPE,
    MULTI_CHOICE_TYPE,
    MULTILINE_TYPE,
    ONTOLOGY_LOOKUP_TYPE,
    PARTICIPANT_TYPE,
    PropDescType,
    SAMPLE_TYPE,
    TEXT_CHOICE_TYPE,
    TEXT_TYPE,
    TIME_TYPE,
    UNIQUE_ID_TYPE,
    USERS_TYPE,
    VISIT_DATE_TYPE,
    VISIT_ID_TYPE,
} from './PropDescType';

import {
    acceptablePropertyType,
    decodeLookup,
    DEFAULT_TEXT_CHOICE_VALIDATOR,
    DomainDesign,
    DomainField,
    DomainIndex,
    FieldErrors,
    getValidValuesDetailStr,
    getValidValuesFromArray,
    IDomainField,
    isPropertyTypeAllowed,
    isValidTextChoiceValue,
    PropertyValidator,
    PropertyValidatorProperties,
    resolveLookupQueryValue,
} from './models';
import {
    BOOLEAN_RANGE_URI,
    CALCULATED_CONCEPT_URI,
    CONCEPT_CODE_CONCEPT_URI,
    DATE_RANGE_URI,
    DATETIME_RANGE_URI,
    DERIVATION_DATA_SCOPES,
    DOMAIN_FIELD_FULLY_LOCKED,
    DOMAIN_FIELD_NOT_LOCKED,
    DOMAIN_FIELD_PARTIALLY_LOCKED,
    DOMAIN_FIELD_PRIMARY_KEY_LOCKED,
    INT_RANGE_URI,
    MAX_TEXT_LENGTH,
    MULTILINE_RANGE_URI,
    PHILEVEL_FULL_PHI,
    PHILEVEL_LIMITED_PHI,
    PHILEVEL_NOT_PHI,
    PHILEVEL_RESTRICTED_PHI,
    SAMPLE_TYPE_CONCEPT_URI,
    STORAGE_UNIQUE_ID_CONCEPT_URI,
    STRING_RANGE_URI,
    TEXT_CHOICE_CONCEPT_URI,
    TIME_RANGE_URI,
    UNLIMITED_TEXT_LENGTH,
    USER_RANGE_URI,
} from './constants';

const GRID_DATA = DomainDesign.create({
    fields: [
        {
            name: 'a',
            rangeURI: INTEGER_TYPE.rangeURI,
            sourceOntology: 'b',
            conceptSubtree: 'g',
            conceptImportColumn: 'c',
            conceptLabelColumn: 'd',
            principalConceptCode: 'e',
            wrappedColumnName: 'f',
            propertyId: 123,
        },
    ],
});
const gridDataAppPropsOnlyConst = [
    {
        lockType: 'NotLocked',
        isPrimaryKey: 'false',
        defaultScale: '',
        scale: 4000,
        name: 'a',
        URL: '',
        urltarget: '',
        conceptURI: '',
        rangeURI: 'http://www.w3.org/2001/XMLSchema#int',
        PHI: '',
        visible: true,
        label: '',
        propertyValidators: '',
        format: '',
        fieldIndex: 0,
        importAliases: '',
        selected: false,
        description: '',
        required: 'false',
        scannable: 'false',
        valueExpression: '',
    },
];
const gridDataConst = [
    {
        ...gridDataAppPropsOnlyConst[0],
        excludeFromShifting: 'false',
        shownInUpdateView: 'true',
        dimension: '',
        lookupContainer: '',
        hidden: 'false',
        defaultValueType: '',
        lookupQuery: '',
        defaultDisplayValue: '',
        defaultValue: '',
        shownInDetailsView: 'true',
        shownInInsertView: 'true',
        conditionalFormats: '',
        recommendedVariable: 'false',
        mvEnabled: 'false',
        lookupSchema: '',
        measure: '',
        valueExpression: '',
    },
];
const gridDataConstWithOntology = [
    {
        ...gridDataConst[0],
        sourceOntology: 'b',
        conceptSubtree: 'g',
        conceptImportColumn: 'c',
        conceptLabelColumn: 'd',
        principalConceptCode: 'e',
    },
];

const noop: any = () => {};

const selectionCol = new GridColumn({
    index: GRID_SELECTION_INDEX,
    title: GRID_SELECTION_INDEX,
    cell: noop,
});
const nameCol = new GridColumn({
    index: GRID_NAME_INDEX,
    title: GRID_NAME_INDEX,
    raw: { index: 'name', caption: 'Name', sortable: true },
    cell: noop,
});
const gridColumnsConst = [
    selectionCol,
    nameCol,
    { index: 'URL', caption: 'URL', sortable: true },
    { index: 'PHI', caption: 'PHI', sortable: true },
    { index: 'rangeURI', caption: 'Range URI', sortable: true },
    { index: 'required', caption: 'Required', sortable: true },
    { index: 'lockType', caption: 'Lock Type', sortable: true },
    {
        index: 'lookupContainer',
        caption: 'Lookup Container',
        sortable: true,
    },
    { index: 'lookupSchema', caption: 'Lookup Schema', sortable: true },
    { index: 'lookupQuery', caption: 'Lookup Query', sortable: true },
    { index: 'format', caption: 'Format', sortable: true },
    { index: 'defaultScale', caption: 'Default Scale', sortable: true },
    { index: 'conceptURI', caption: 'Concept URI', sortable: true },
    { index: 'scale', caption: 'Scale', sortable: true },
    { index: 'description', caption: 'Description', sortable: true },
    { index: 'label', caption: 'Label', sortable: true },
    { index: 'importAliases', caption: 'Import Aliases', sortable: true },
    { index: 'urltarget', caption: 'URL Target', sortable: true },
    {
        index: 'conditionalFormats',
        caption: 'Conditional Formats',
        sortable: true,
    },
    {
        index: 'propertyValidators',
        caption: 'Property Validators',
        sortable: true,
    },
    {
        index: 'valueExpression',
        caption: 'Value Expression',
        sortable: true,
    },
    { index: 'hidden', caption: 'Hidden', sortable: true },
    {
        index: 'shownInUpdateView',
        caption: 'Shown In Update View',
        sortable: true,
    },
    {
        index: 'shownInInsertView',
        caption: 'Shown In Insert View',
        sortable: true,
    },
    {
        index: 'shownInDetailsView',
        caption: 'Shown In Details View',
        sortable: true,
    },
    {
        index: 'defaultValueType',
        caption: 'Default Value Type',
        sortable: true,
    },
    { index: 'defaultValue', caption: 'Default Value', sortable: true },
    {
        index: 'defaultDisplayValue',
        caption: 'Default Display Value',
        sortable: true,
    },
    {
        index: 'excludeFromShifting',
        caption: 'Exclude From Shifting',
        sortable: true,
    },
    { index: 'measure', caption: 'Measure', sortable: true },
    { index: 'dimension', caption: 'Dimension', sortable: true },
    {
        index: 'recommendedVariable',
        caption: 'Recommended Variable',
        sortable: true,
    },
    { index: 'mvEnabled', caption: 'Mv Enabled', sortable: true },
];

beforeEach(() => {
    setTestServerContext(ctx => ({ moduleContext: { ...ctx.moduleContext, api: { moduleNames: [] } } }));
});

describe('PropDescType', () => {
    test('isInteger', () => {
        expect(PropDescType.isInteger(TEXT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(LOOKUP_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(MULTILINE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(BOOLEAN_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(INTEGER_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isInteger(DOUBLE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(DATETIME_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(FILE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(ATTACHMENT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(USERS_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isInteger(SAMPLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isInteger(PARTICIPANT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(ONTOLOGY_LOOKUP_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(TEXT_CHOICE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isInteger(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
    });

    test('isString', () => {
        expect(PropDescType.isString(TEXT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isString(LOOKUP_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(MULTILINE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isString(BOOLEAN_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(INTEGER_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(DOUBLE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(DATETIME_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(FILE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(ATTACHMENT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(USERS_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(SAMPLE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isString(PARTICIPANT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isString(ONTOLOGY_LOOKUP_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isString(TEXT_CHOICE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isString(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
    });

    test('isNumeric', () => {
        expect(PropDescType.isNumeric(TEXT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(LOOKUP_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(MULTILINE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(BOOLEAN_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(INTEGER_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isNumeric(DOUBLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isNumeric(DATETIME_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(FILE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(ATTACHMENT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(USERS_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isNumeric(SAMPLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isNumeric(PARTICIPANT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(ONTOLOGY_LOOKUP_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(TEXT_CHOICE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isNumeric(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
    });

    test('isMeasure', () => {
        expect(PropDescType.isMeasure(TEXT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(LOOKUP_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(MULTILINE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(BOOLEAN_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(INTEGER_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(DOUBLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(DATETIME_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(FILE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isMeasure(ATTACHMENT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isMeasure(USERS_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(SAMPLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(PARTICIPANT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(ONTOLOGY_LOOKUP_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(TEXT_CHOICE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMeasure(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
    });

    test('isDimension', () => {
        expect(PropDescType.isDimension(TEXT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(LOOKUP_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isDimension(MULTILINE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isDimension(BOOLEAN_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(INTEGER_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(DOUBLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(DATETIME_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isDimension(FILE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isDimension(ATTACHMENT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isDimension(USERS_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(SAMPLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(PARTICIPANT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(ONTOLOGY_LOOKUP_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(TEXT_CHOICE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isDimension(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
    });

    test('isMvEnableable', () => {
        expect(PropDescType.isMvEnableable(TEXT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(LOOKUP_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(MULTILINE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isMvEnableable(BOOLEAN_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(INTEGER_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(DOUBLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(DATETIME_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(FILE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isMvEnableable(ATTACHMENT_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isMvEnableable(USERS_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(SAMPLE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(PARTICIPANT_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(ONTOLOGY_LOOKUP_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(TEXT_CHOICE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMvEnableable(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
    });

    test('isUser', () => {
        expect(PropDescType.isUser(undefined)).toBeFalsy();
        expect(PropDescType.isUser(null)).toBeFalsy();
        expect(PropDescType.isUser('test')).toBeFalsy();
        expect(PropDescType.isUser('users')).toBeTruthy();
    });

    test('isLookup', () => {
        expect(PropDescType.isLookup(undefined)).toBeFalsy();
        expect(PropDescType.isLookup(null)).toBeFalsy();
        expect(PropDescType.isLookup('test')).toBeFalsy();
        expect(PropDescType.isLookup('lookup')).toBeTruthy();
    });

    test('isSample', () => {
        expect(PropDescType.isSample(undefined)).toBeFalsy();
        expect(PropDescType.isSample(null)).toBeFalsy();
        expect(PropDescType.isSample(CONCEPT_CODE_CONCEPT_URI)).toBeFalsy();
        expect(PropDescType.isSample(SAMPLE_TYPE_CONCEPT_URI)).toBeTruthy();
    });

    test('isTextChoice', () => {
        expect(PropDescType.isTextChoice(undefined)).toBeFalsy();
        expect(PropDescType.isTextChoice(null)).toBeFalsy();
        expect(PropDescType.isTextChoice(SAMPLE_TYPE_CONCEPT_URI)).toBeFalsy();
        expect(PropDescType.isTextChoice(TEXT_CHOICE_CONCEPT_URI)).toBeTruthy();
        expect(PropDescType.isTextChoice(MULTI_CHOICE_TYPE.rangeURI)).toBeFalsy();
        expect(PropDescType.isTextChoice('testing')).toBeFalsy();
        expect(PropDescType.isTextChoice('textChoice')).toBeTruthy();
    });

    test('isMultiChoice', () => {
        expect(PropDescType.isMultiChoice(undefined)).toBeFalsy();
        expect(PropDescType.isMultiChoice(null)).toBeFalsy();
        expect(PropDescType.isMultiChoice(SAMPLE_TYPE_CONCEPT_URI)).toBeFalsy();
        expect(PropDescType.isMultiChoice(TEXT_CHOICE_CONCEPT_URI)).toBeFalsy();
        expect(PropDescType.isMultiChoice(MULTI_CHOICE_TYPE.rangeURI)).toBeTruthy();
        expect(PropDescType.isMultiChoice('testing')).toBeFalsy();
        expect(PropDescType.isMultiChoice('textChoice')).toBeFalsy();
        expect(PropDescType.isMultiChoice('multiChoice')).toBeTruthy();
    });

    test('isUniqueIdField', () => {
        expect(PropDescType.isUniqueIdField(undefined)).toBeFalsy();
        expect(PropDescType.isUniqueIdField(null)).toBeFalsy();
        expect(PropDescType.isUniqueIdField(SAMPLE_TYPE_CONCEPT_URI)).toBeFalsy();
        expect(PropDescType.isUniqueIdField(STORAGE_UNIQUE_ID_CONCEPT_URI)).toBeTruthy();
    });

    test('isOntologyLookup', () => {
        expect(PropDescType.isOntologyLookup(undefined)).toBeFalsy();
        expect(PropDescType.isOntologyLookup(null)).toBeFalsy();
        expect(PropDescType.isOntologyLookup(SAMPLE_TYPE_CONCEPT_URI)).toBeFalsy();
        expect(PropDescType.isOntologyLookup(CONCEPT_CODE_CONCEPT_URI)).toBeTruthy();
    });

    test('isAutoIncrement', () => {
        expect(PropDescType.isAutoIncrement(undefined)).toBeFalsy();
        expect(PropDescType.isAutoIncrement(null)).toBeFalsy();
        expect(PropDescType.isAutoIncrement(INTEGER_TYPE)).toBeFalsy();
        expect(PropDescType.isAutoIncrement(AUTOINT_TYPE)).toBeTruthy();
    });

    test('fromName', () => {
        expect(PropDescType.fromName('text')).toBeUndefined();
        expect(PropDescType.fromName('Text')).toBeUndefined();
        expect(PropDescType.fromName('string')).toBe(TEXT_TYPE);
        expect(PropDescType.fromName('DateTime')).toBeUndefined();
        expect(PropDescType.fromName('dateTime')).toBe(DATETIME_TYPE);
        expect(PropDescType.fromName('date')).toBe(DATE_TYPE);
        expect(PropDescType.fromName('time')).toBe(TIME_TYPE);
    });

    test('isCalculation', () => {
        expect(PropDescType.isCalculation('text')).toBeFalsy();
        expect(PropDescType.isCalculation('Calculation')).toBeFalsy();
        expect(PropDescType.isCalculation('calculation')).toBeTruthy();
        expect(PropDescType.isCalculation(CALCULATED_CONCEPT_URI)).toBeTruthy();
    });

    test('isFileType', () => {
        expect(INTEGER_TYPE.isFileType()).toBeFalsy();
        expect(TEXT_TYPE.isFileType()).toBeFalsy();
        expect(FILE_TYPE.isFileType()).toBeTruthy();
        expect(ATTACHMENT_TYPE.isFileType()).toBeTruthy();
    });

    test('getJsonType', () => {
        expect(TEXT_TYPE.getJsonType()).toBe('string');
        expect(BOOLEAN_TYPE.getJsonType()).toBe('boolean');
        expect(INTEGER_TYPE.getJsonType()).toBe('int');
        expect(DOUBLE_TYPE.getJsonType()).toBe('float');
        expect(DATETIME_TYPE.getJsonType()).toBe('date');
        expect(MULTI_CHOICE_TYPE.getJsonType()).toBe('array');
    });

    test('isPropertyTypeAllowed', () => {
        expect(isPropertyTypeAllowed(true, TEXT_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, LOOKUP_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, MULTILINE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, BOOLEAN_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, INTEGER_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, DOUBLE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, DATETIME_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, FILE_TYPE, false, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, FILE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, ATTACHMENT_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, USERS_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, SAMPLE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, PARTICIPANT_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, PARTICIPANT_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, ONTOLOGY_LOOKUP_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, TEXT_CHOICE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, VISIT_DATE_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, VISIT_DATE_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, VISIT_ID_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, VISIT_ID_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, MULTI_CHOICE_TYPE, true, true)).toBeFalsy();
        expect(isPropertyTypeAllowed(false, MULTI_CHOICE_TYPE, true, true)).toBeFalsy();
        expect(isPropertyTypeAllowed(false, VISIT_ID_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(false, VISIT_ID_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(false, FILE_TYPE, false, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, CALCULATED_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(false, CALCULATED_TYPE, true, false)).toBeTruthy();
    });

    test('isPropertyTypeAllowed with premium', () => {
        setTestServerContext(ctx => ({ moduleContext: { ...ctx.moduleContext, api: { moduleNames: ['premium'] } } }));
        expect(isPropertyTypeAllowed(true, TEXT_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, LOOKUP_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, MULTILINE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, BOOLEAN_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, INTEGER_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, DOUBLE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, DATETIME_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, FILE_TYPE, false, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(false, FILE_TYPE, false, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, FILE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(false, FILE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, ATTACHMENT_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, USERS_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, SAMPLE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, PARTICIPANT_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, PARTICIPANT_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, ONTOLOGY_LOOKUP_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, TEXT_CHOICE_TYPE, true, false)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, VISIT_DATE_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, VISIT_DATE_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, VISIT_ID_TYPE, true, false)).toBeFalsy();
        expect(isPropertyTypeAllowed(true, VISIT_ID_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(false, VISIT_ID_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(true, CALCULATED_TYPE, true, true)).toBeTruthy();
        expect(isPropertyTypeAllowed(false, CALCULATED_TYPE, true, true)).toBeTruthy();
    });

    test('acceptablePropertyType', () => {
        expect(acceptablePropertyType(LOOKUP_TYPE, INT_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(LOOKUP_TYPE, STRING_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(LOOKUP_TYPE, BOOLEAN_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(SAMPLE_TYPE, INT_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(SAMPLE_TYPE, STRING_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(SAMPLE_TYPE, BOOLEAN_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(ONTOLOGY_LOOKUP_TYPE, INT_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(ONTOLOGY_LOOKUP_TYPE, STRING_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(ONTOLOGY_LOOKUP_TYPE, BOOLEAN_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(TEXT_CHOICE_TYPE, INT_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(TEXT_CHOICE_TYPE, STRING_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(TEXT_CHOICE_TYPE, BOOLEAN_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(INTEGER_TYPE, INT_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(INTEGER_TYPE, STRING_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(INTEGER_TYPE, BOOLEAN_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(TEXT_TYPE, INT_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(TEXT_TYPE, STRING_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(TEXT_TYPE, BOOLEAN_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(BOOLEAN_TYPE, INT_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(BOOLEAN_TYPE, STRING_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(BOOLEAN_TYPE, BOOLEAN_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(UNIQUE_ID_TYPE, STRING_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(UNIQUE_ID_TYPE, MULTILINE_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(DATE_TYPE, DATETIME_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(TIME_TYPE, DATETIME_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(DATETIME_TYPE, DATE_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(DATETIME_TYPE, TIME_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(DATE_TYPE, TIME_RANGE_URI)).toBeFalsy();
        expect(acceptablePropertyType(TIME_TYPE, DATE_RANGE_URI)).toBeFalsy();

        // GitHub Issue 951: multiline text cannot convert to text choice
        expect(acceptablePropertyType(TEXT_CHOICE_TYPE, MULTILINE_RANGE_URI)).toBeFalsy();
        // but multiline text can still convert to other string types
        expect(acceptablePropertyType(TEXT_TYPE, MULTILINE_RANGE_URI)).toBeTruthy();
        expect(acceptablePropertyType(MULTILINE_TYPE, MULTILINE_RANGE_URI)).toBeTruthy();
    });
});

describe('DomainDesign', () => {
    beforeEach(() => {
        setTestServerContext({ container: TEST_PROJECT_CONTAINER });
    });

    test('isNameSuffixMatch', () => {
        const d = DomainDesign.create({ name: 'Foo Fields' });
        expect(d.isNameSuffixMatch('Foo')).toBeTruthy();
        expect(d.isNameSuffixMatch('foo')).toBeFalsy();
        expect(d.isNameSuffixMatch('Bar')).toBeFalsy();
        expect(d.isNameSuffixMatch('bar')).toBeFalsy();
    });

    test('mandatoryFieldNames', () => {
        const base = { name: 'Test Fields', fields: [{ name: 'abc' }, { name: 'def' }] };

        let domain = DomainDesign.create({ ...base, mandatoryFieldNames: undefined });
        expect(domain.fields.size).toBe(2);
        expect(domain.fields.get(0).lockType).toBe(DOMAIN_FIELD_NOT_LOCKED);
        expect(domain.fields.get(1).lockType).toBe(DOMAIN_FIELD_NOT_LOCKED);

        domain = DomainDesign.create({ ...base, mandatoryFieldNames: ['abc', 'DEF'] });
        expect(domain.fields.size).toBe(2);
        expect(domain.fields.get(0).lockType).toBe(DOMAIN_FIELD_PARTIALLY_LOCKED);
        expect(domain.fields.get(1).lockType).toBe(DOMAIN_FIELD_PARTIALLY_LOCKED);
    });

    test('hasInvalidNameField', () => {
        const domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }, { name: 'def' }] });

        expect(domain.hasInvalidNameField()).toBeFalsy();
        expect(domain.hasInvalidNameField({})).toBeFalsy();
        expect(domain.hasInvalidNameField({ name: undefined })).toBeFalsy();
        expect(domain.hasInvalidNameField({ name: null })).toBeFalsy();
        expect(domain.hasInvalidNameField({ name: '' })).toBeFalsy();
        expect(domain.hasInvalidNameField({ name: 'abc test' })).toBeFalsy();
        expect(domain.hasInvalidNameField({ name: 'abc' })).toBeTruthy();
        expect(domain.hasInvalidNameField({ name: 'ABC' })).toBeTruthy();
    });

    test('getDomainContainer', () => {
        const domain = DomainDesign.create({ name: 'Test Container' });
        expect(domain.getDomainContainer()).toBe(TEST_PROJECT_CONTAINER.id);

        const domain2 = DomainDesign.create({ name: 'Test Container', container: 'SOMETHINGELSE' });
        expect(domain2.getDomainContainer()).toBe('SOMETHINGELSE');
    });

    test('isSharedDomain', () => {
        const domain = DomainDesign.create({ name: 'Test Container' });
        expect(domain.isSharedDomain()).toBeFalsy();

        const domain2 = DomainDesign.create({ name: 'Test Container', container: 'SOMETHINGELSE' });
        expect(domain2.isSharedDomain()).toBeTruthy();
    });

    test('hasInvalidFields', () => {
        let domain = DomainDesign.create({ name: 'Test Fields', fields: [] });
        expect(domain.hasInvalidFields()).toBeFalsy();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }] });
        expect(domain.hasInvalidFields()).toBeFalsy();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{}] });
        expect(domain.hasInvalidFields()).toBeTruthy();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: undefined }] });
        expect(domain.hasInvalidFields()).toBeTruthy();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: null }] });
        expect(domain.hasInvalidFields()).toBeTruthy();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: '' }] });
        expect(domain.hasInvalidFields()).toBeTruthy();
    });

    test('getInvalidFields', () => {
        let domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }, { name: 'def' }] });
        expect(domain.getInvalidFields().size).toBe(0);

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }, { name: '' }] });
        expect(domain.getInvalidFields().size).toBe(1);
        expect(domain.getInvalidFields().has(0)).toBeFalsy();
        expect(domain.getInvalidFields().has(1)).toBeTruthy();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: '' }, { name: '' }] });
        expect(domain.getInvalidFields().size).toBe(2);
        expect(domain.getInvalidFields().has(0)).toBeTruthy();
        expect(domain.getInvalidFields().has(1)).toBeTruthy();
    });

    test('getFirstFieldError', () => {
        let domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }, { name: 'def' }] });
        expect(domain.getFirstFieldError()).toBeUndefined();

        domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }, { name: '' }] });
        expect(domain.getFirstFieldError()).toBe(FieldErrors.MISSING_FIELD_NAME);

        domain = DomainDesign.create({
            name: 'Test Fields',
            fields: [
                { name: 'abc' },
                { name: 'def', rangeURI: INT_RANGE_URI, lookupSchema: undefined, lookupQuery: 'test' },
            ],
        });
        expect(domain.getFirstFieldError()).toBe(FieldErrors.MISSING_SCHEMA_QUERY);

        domain = DomainDesign.create({
            name: 'Test Fields',
            fields: [
                { name: '' },
                { name: 'def', rangeURI: INT_RANGE_URI, lookupSchema: undefined, lookupQuery: 'test' },
            ],
        });
        expect(domain.getFirstFieldError()).toBe(FieldErrors.MISSING_FIELD_NAME);
    });

    test('findFieldIndexByName', () => {
        const domain = DomainDesign.create({ name: 'Test Fields', fields: [{ name: 'abc' }, { name: 'def' }] });
        expect(domain.findFieldIndexByName(undefined)).toBe(-1);
        expect(domain.findFieldIndexByName(null)).toBe(-1);
        expect(domain.findFieldIndexByName('')).toBe(-1);
        expect(domain.findFieldIndexByName('ABC')).toBe(-1);
        expect(domain.findFieldIndexByName('abc')).toBe(0);
        expect(domain.findFieldIndexByName('defdef')).toBe(-1);
        expect(domain.findFieldIndexByName('def')).toBe(1);
    });

    test('getFieldDetails', () => {
        let fieldDetails = DomainDesign.create({
            fields: [
                { name: 'text1', rangeURI: TEXT_TYPE.rangeURI },
                { name: 'text2', rangeURI: TEXT_TYPE.rangeURI },
            ],
        }).getFieldDetails();
        expect(fieldDetails.ontologyLookupIndices).toHaveLength(0);
        expect(fieldDetails.detailsInfo['text1']).toBeUndefined();
        expect(fieldDetails.detailsInfo['text2']).toBeUndefined();

        fieldDetails = DomainDesign.create({
            fields: [
                { name: 'text1', rangeURI: TEXT_TYPE.rangeURI },
                { name: 'text2', rangeURI: TEXT_TYPE.rangeURI },
                {
                    name: 'ont',
                    rangeURI: TEXT_TYPE.rangeURI,
                    conceptURI: CONCEPT_CODE_CONCEPT_URI,
                    sourceOntology: 'SRC',
                    conceptImportColumn: 'text1',
                    conceptLabelColumn: 'text2',
                },
            ],
        }).getFieldDetails();
        expect(fieldDetails.ontologyLookupIndices).toHaveLength(1);
        expect(fieldDetails.ontologyLookupIndices[0]).toBe(2);
        expect(fieldDetails.detailsInfo['text1']).toBe('Ontology Lookup: ont');
        expect(fieldDetails.detailsInfo['text2']).toBe('Ontology Lookup: ont');

        fieldDetails = DomainDesign.create({
            fields: [
                { name: 'text1', rangeURI: TEXT_TYPE.rangeURI },
                { name: 'text2', rangeURI: TEXT_TYPE.rangeURI },
                {
                    name: '', // invalid name should prevent all field details info from being set
                    rangeURI: TEXT_TYPE.rangeURI,
                    conceptURI: CONCEPT_CODE_CONCEPT_URI,
                    sourceOntology: 'SRC',
                    conceptImportColumn: 'text1',
                    conceptLabelColumn: 'text2',
                },
            ],
        }).getFieldDetails();
        expect(fieldDetails.ontologyLookupIndices).toHaveLength(0);
        expect(fieldDetails.detailsInfo['text1']).toBeUndefined();
        expect(fieldDetails.detailsInfo['text2']).toBeUndefined();
    });

    test('getGridData with ontology', () => {
        const gridData = GRID_DATA.getGridData(false, true, false);
        expect(gridData.toJS()).toStrictEqual(gridDataConstWithOntology);
    });

    test('getGridData without ontology', () => {
        const gridData = GRID_DATA.getGridData(false, false, false);
        expect(gridData.toJS()).toStrictEqual(gridDataConst);
    });

    test('getGridData appPropertiesOnly', () => {
        let gridData = GRID_DATA.getGridData(true, true, false);
        expect(gridData.toJS()).toStrictEqual(gridDataAppPropsOnlyConst);

        // should be the same with or without the Ontology module in this case
        gridData = GRID_DATA.getGridData(true, false, false);
        expect(gridData.toJS()).toStrictEqual(gridDataAppPropsOnlyConst);
    });

    test('getGridData with filterCriteria', () => {
        const expected = [
            {
                ...gridDataAppPropsOnlyConst[0],
                filterCriteria: '',
            },
        ];
        let gridData = GRID_DATA.getGridData(true, true, true);
        expect(gridData.toJS()).toStrictEqual(expected);

        // should be the same with or without the Ontology module in this case
        gridData = GRID_DATA.getGridData(true, false, true);
        expect(gridData.toJS()).toStrictEqual(expected);
    });

    test('getGridColumns', () => {
        const gridColumns = DomainDesign.create({
            fields: [
                { name: 'a', rangeURI: INTEGER_TYPE.rangeURI },
                { name: 'b', rangeURI: TEXT_TYPE.rangeURI },
            ],
        }).getGridColumns(jest.fn(), jest.fn(), 'domainKindName', false, false, false);

        expect(gridColumns.toJS().slice(2)).toStrictEqual(gridColumnsConst.slice(2));

        // Testing selection column. Must be handled especially due to cell function equality matching
        const selectionColTest = gridColumns.toJS()[0];
        delete selectionColTest.cell;
        const selectionColConstTest = gridColumnsConst[0] as GridColumn;
        delete selectionColConstTest.cell;
        expect(selectionColTest).toStrictEqual(selectionColConstTest);

        // Testing name column. Must be handled especially due to cell function equality matching
        const nameColTest = gridColumns.toJS()[1];
        delete nameColTest.cell;
        const nameColConstTest = gridColumnsConst[1] as GridColumn;
        delete nameColConstTest.cell;
        expect(nameColTest).toStrictEqual(nameColConstTest);

        const gridColumnsWithFilterCriteria = DomainDesign.create({
            fields: [
                { name: 'a', rangeURI: INTEGER_TYPE.rangeURI },
                { name: 'b', rangeURI: TEXT_TYPE.rangeURI },
            ],
        }).getGridColumns(jest.fn(), jest.fn(), 'domainKindName', false, false, true);
        const expectedFilterCriteriaColumn = { index: 'filterCriteria', caption: 'Filter Criteria', sortable: true };
        expect(gridColumnsWithFilterCriteria.toJS().find(c => c.index === 'filterCriteria')).toStrictEqual(
            expectedFilterCriteriaColumn
        );
    });

    test('uniqueConstraintFieldNames in create', () => {
        const dd = DomainDesign.create({
            fields: [
                { name: 'a', rangeURI: INTEGER_TYPE.rangeURI },
                { name: 'b', rangeURI: TEXT_TYPE.rangeURI },
            ],
            indices: [
                { columnNames: ['a', 'b', 'c'], unique: true },
                { columnNames: ['a'], unique: true },
                { columnNames: ['b'], unique: false },
                { columnNames: ['c'], unique: true },
            ],
        });
        expect(dd.indices.size).toBe(4);
        expect(dd.fields.get(0).uniqueConstraint).toBe(true); // field a
        expect(dd.fields.get(1).uniqueConstraint).toBe(false); // field b
    });

    test('serialize indices', () => {
        const dd = DomainDesign.create({
            fields: [
                { name: 'a', rangeURI: INTEGER_TYPE.rangeURI },
                { name: 'b', rangeURI: TEXT_TYPE.rangeURI },
            ],
            indices: [
                { columnNames: ['a', 'b', 'c'], unique: true },
                { columnNames: ['a'], unique: true },
                { columnNames: ['b'], unique: false },
                { columnNames: ['c'], unique: true }, // should be omitted since 'c' is not a field
            ],
        });
        const ddJson = DomainDesign.serialize(dd);
        expect(ddJson.indices).toHaveLength(3);
        expect(ddJson.indices[0].columnNames).toStrictEqual(['a', 'b', 'c']);
        expect(ddJson.indices[0].unique).toBe(true);
        expect(ddJson.indices[1].columnNames).toStrictEqual(['a']);
        expect(ddJson.indices[1].unique).toBe(true);
        expect(ddJson.indices[2].columnNames).toStrictEqual(['b']);
        expect(ddJson.indices[2].unique).toBe(false);
    });
});

describe('DomainField', () => {
    const CONCEPT_A = new ConceptModel({ code: 'abc:123', label: 'ABC 123' });
    beforeAll(() => {
        // prime cache
        CONCEPT_CACHE.set(CONCEPT_A.code, CONCEPT_A);
    });

    test('isNew', () => {
        const f1 = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI });
        expect(f1.isNew()).toBeTruthy();
        const f2 = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, propertyId: 0 });
        expect(f2.isNew()).toBeFalsy();
    });

    test('isSaved', () => {
        const f1 = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI });
        expect(f1.isSaved()).toBeFalsy();
        const f2 = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, propertyId: 0 });
        expect(f2.isSaved()).toBeFalsy();
        const f3 = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, propertyId: 1 });
        expect(f3.isSaved()).toBeTruthy();
        const f4 = DomainField.create({
            name: 'foo',
            conceptURI: CALCULATED_CONCEPT_URI,
            rangeURI: undefined,
            propertyId: 0,
        });
        expect(f4.isSaved()).toBeFalsy();
        const f5 = DomainField.create({
            name: 'foo',
            conceptURI: CALCULATED_CONCEPT_URI,
            rangeURI: TEXT_TYPE.rangeURI,
            propertyId: 0,
        });
        expect(f5.isSaved()).toBeTruthy();
    });

    test('isPHI', () => {
        expect(DomainField.create({ name: 'foo', PHI: undefined }).isPHI()).toBeFalsy();
        expect(DomainField.create({ name: 'foo', PHI: null }).isPHI()).toBeFalsy();
        expect(DomainField.create({ name: 'foo', PHI: PHILEVEL_NOT_PHI }).isPHI()).toBeFalsy();
        expect(DomainField.create({ name: 'foo', PHI: PHILEVEL_LIMITED_PHI }).isPHI()).toBeTruthy();
        expect(DomainField.create({ name: 'foo', PHI: PHILEVEL_FULL_PHI }).isPHI()).toBeTruthy();
        expect(DomainField.create({ name: 'foo', PHI: PHILEVEL_RESTRICTED_PHI }).isPHI()).toBeTruthy();
    });

    test('isCalculatedField', () => {
        expect(DomainField.create({ name: 'foo' }).isCalculatedField()).toBeFalsy();
        expect(
            DomainField.create({ name: 'foo', conceptURI: TEXT_CHOICE_CONCEPT_URI }).isCalculatedField()
        ).toBeFalsy();
        expect(
            DomainField.create({ name: 'foo', conceptURI: CALCULATED_CONCEPT_URI }).isCalculatedField()
        ).toBeTruthy();
    });

    test('isDeletable', () => {
        expect(DomainField.create({ name: 'foo', lockExistingField: true }).isDeletable()).toBeFalsy();
        expect(DomainField.create({ name: 'foo', lockType: DOMAIN_FIELD_PARTIALLY_LOCKED }).isDeletable()).toBeFalsy();
        expect(DomainField.create({ name: 'foo', lockType: DOMAIN_FIELD_FULLY_LOCKED }).isDeletable()).toBeFalsy();
        expect(
            DomainField.create({ name: 'foo', lockType: DOMAIN_FIELD_PRIMARY_KEY_LOCKED }).isDeletable()
        ).toBeFalsy();
        expect(DomainField.create({ name: 'foo', lockType: DOMAIN_FIELD_NOT_LOCKED }).isDeletable()).toBeTruthy();
    });

    test('updateDefaultValues', () => {
        const textField = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI });
        expect(textField.measure).toBeFalsy();
        expect(textField.dimension).toBeFalsy();
        const updatedTextField = DomainField.updateDefaultValues(textField);
        expect(updatedTextField.measure).toBeFalsy();
        expect(updatedTextField.dimension).toBeFalsy();

        const intField = DomainField.create({ name: 'foo', rangeURI: INTEGER_TYPE.rangeURI });
        expect(intField.measure).toBeFalsy();
        expect(intField.dimension).toBeFalsy();
        const updatedIntField = DomainField.updateDefaultValues(intField);
        expect(updatedIntField.measure).toBeTruthy();
        expect(updatedIntField.dimension).toBeFalsy();

        const dblField = DomainField.create({ name: 'foo', rangeURI: INTEGER_TYPE.rangeURI });
        expect(dblField.measure).toBeFalsy();
        expect(dblField.dimension).toBeFalsy();
        const updatedDblField = DomainField.updateDefaultValues(dblField);
        expect(updatedDblField.measure).toBeTruthy();
        expect(updatedDblField.dimension).toBeFalsy();
    });

    test('hasInvalidName', () => {
        expect(DomainField.create({}).hasInvalidName()).toBeTruthy();
        expect(DomainField.create({ name: undefined }).hasInvalidName()).toBeTruthy();
        expect(DomainField.create({ name: null }).hasInvalidName()).toBeTruthy();
        expect(DomainField.create({ name: '' }).hasInvalidName()).toBeTruthy();
        expect(DomainField.create({ name: 'test' }).hasInvalidName()).toBeFalsy();
    });

    test('getErrors', () => {
        expect(DomainField.create({ name: 'test' }).getErrors()).toBe(FieldErrors.NONE);
        expect(DomainField.create({ name: '' }).getErrors()).toBe(FieldErrors.MISSING_FIELD_NAME);

        expect(DomainField.create({ name: 'test', rangeURI: INT_RANGE_URI, dataType: LOOKUP_TYPE }).getErrors()).toBe(
            FieldErrors.MISSING_SCHEMA_QUERY
        );
        expect(
            DomainField.create({
                name: 'test',
                rangeURI: INT_RANGE_URI,
                dataType: LOOKUP_TYPE,
                lookupSchema: 'schema',
            }).getErrors()
        ).toBe(FieldErrors.MISSING_SCHEMA_QUERY);
        expect(
            DomainField.create({
                name: 'test',
                rangeURI: INT_RANGE_URI,
                dataType: LOOKUP_TYPE,
                lookupSchema: 'schema',
                lookupQuery: 'query',
            }).getErrors()
        ).toBe(FieldErrors.INVALID_LOOKUP);

        expect(
            DomainField.create({
                name: 'test',
                rangeURI: STRING_RANGE_URI,
                conceptURI: CONCEPT_CODE_CONCEPT_URI,
                sourceOntology: undefined,
            }).getErrors()
        ).toBe(FieldErrors.MISSING_ONTOLOGY_PROPERTIES);

        expect(
            DomainField.create({
                name: 'req',
                required: true,
                derivationDataScope: DERIVATION_DATA_SCOPES.CHILD_ONLY,
            }).getErrors()
        ).toBe(FieldErrors.ALIQUOT_ONLY_REQUIRED);

        expect(
            DomainField.create({
                name: 'test',
                rangeURI: STRING_RANGE_URI,
                conceptURI: CONCEPT_CODE_CONCEPT_URI,
                sourceOntology: 'test1',
            }).getErrors()
        ).toBe(FieldErrors.NONE);

        expect(
            DomainField.create({
                name: 'test',
                rangeURI: STRING_RANGE_URI,
                conceptURI: CALCULATED_CONCEPT_URI,
                valueExpression: '  ',
            }).getErrors()
        ).toBe(FieldErrors.MISSING_CALCULATION_EXPRESSION);

        expect(
            DomainField.create({
                name: 'test',
                rangeURI: STRING_RANGE_URI,
                conceptURI: CALCULATED_CONCEPT_URI,
                valueExpression: ' 1+1 ',
            }).getErrors()
        ).toBe(FieldErrors.NONE);
    });

    test('getDetailsArray', () => {
        let field = DomainField.create({ propertyId: undefined, name: 'test' });
        expect(field.getDetailsArray().join('')).toBe('New Field');

        field = field.merge({ propertyId: 0, updatedField: true }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated');

        field = field.merge({
            dataType: SAMPLE_TYPE,
            lookupSchema: 'exp',
            lookupQuery: 'SampleType1',
            lookupIsValid: false,
        }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated. SampleType1[object Object]');

        field = field.merge({
            dataType: SAMPLE_TYPE,
            lookupSchema: 'exp',
            lookupQuery: 'SampleType1',
            lookupIsValid: true,
        }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated. SampleType1');

        field = field.merge({ dataType: LOOKUP_TYPE }) as DomainField;
        expect(field.getDetailsArray().slice(0, 2).join('')).toBe('Updated. Current Folder > exp');

        field = field.merge({ lookupContainer: 'Test Folder' }) as DomainField;
        expect(field.getDetailsArray().slice(0, 2).join('')).toBe('Updated. Test Folder > exp');

        field = field.merge({ dataType: ONTOLOGY_LOOKUP_TYPE, sourceOntology: 'SRC' }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated. SRC');

        field = field.merge({ wrappedColumnName: 'Wrapped' }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated. SRC. Wrapped column - Wrapped');

        field = field.merge({ wrappedColumnName: undefined, isPrimaryKey: true }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated. SRC. Primary Key');

        field = field.merge({ lockType: DOMAIN_FIELD_FULLY_LOCKED }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('Updated. SRC. Primary Key. Locked');

        field = field.merge({ principalConceptCode: 'abc:123' }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe(
            'Updated. SRC. Ontology Concept: ABC 123 (abc:123). Primary Key. Locked'
        );

        expect(field.getDetailsArray({ test: 'Additional Info' }).join('')).toBe(
            'Updated. SRC. Ontology Concept: ABC 123 (abc:123). Primary Key. Locked. Additional Info'
        );
        field = field.merge({ name: '' }) as DomainField;
        expect(field.getDetailsArray({ test: 'Additional Info' }).join('')).toBe(
            'Updated. SRC. Ontology Concept: ABC 123 (abc:123). Primary Key. Locked'
        );

        CONCEPT_CACHE.set('abc:123', new ConceptModel({ code: 'abc:123', label: 'Concept display text' }));
        expect(field.getDetailsArray().join('')).toBe(
            'Updated. SRC. Ontology Concept: Concept display text (abc:123). Primary Key. Locked'
        );
    });

    function verifyGetDetailsTextChoiceArray(dataType: PropDescType) {
        let field = DomainField.create({ propertyId: undefined, name: 'test' });
        field = field.merge({
            dataType,
            textChoiceValidator: DEFAULT_TEXT_CHOICE_VALIDATOR,
        }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('New Field. ');

        field = field.merge({
            textChoiceValidator: new PropertyValidator({
                type: 'TextChoice',
                name: 'Text Choice Validator',
                properties: { validValues: ['a', 'b'] },
                shouldShowWarning: true,
            }),
        }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('New Field. a, b');

        field = field.merge({
            textChoiceValidator: new PropertyValidator({
                type: 'TextChoice',
                name: 'Text Choice Validator',
                properties: { validValues: ['a', 'b', 'c', 'd', 'e', 'f'] },
                shouldShowWarning: true,
            }),
        }) as DomainField;
        expect(field.getDetailsArray().join('')).toBe('New Field. a, b, c, d (and 2 more)');

        // Saved fields with no choice values should warn
        let fieldSaved = DomainField.create({ propertyId: 1, name: 'testSaved', rangeURI: TEXT_CHOICE_TYPE.rangeURI });
        fieldSaved = fieldSaved.merge({
            dataType: TEXT_CHOICE_TYPE,
            textChoiceValidator: new PropertyValidator({
                type: 'TextChoice',
                name: 'Text Choice Validator',
                properties: { validValues: [] },
                shouldShowWarning: true,
            }),
        }) as DomainField;

        expect(fieldSaved.getDetailsArray()[0]).toBe('');
        expect((fieldSaved.getDetailsArray()[1] as any).props.fieldError.message).toBe(
            'No text choice values defined.'
        );

        // Saved PHI fields with no choice values should warn similarly
        fieldSaved = fieldSaved.merge({
            PHI: PHILEVEL_LIMITED_PHI,
        }) as DomainField;

        expect(fieldSaved.getDetailsArray()[0]).toBe('');
        expect((fieldSaved.getDetailsArray()[1] as any).props.fieldError.message).toBe(
            'No text choice values defined.'
        );

        // Only saved PHI fields with text choice values should notify that values will be visible
        fieldSaved = fieldSaved.merge({
            textChoiceValidator: new PropertyValidator({
                type: 'TextChoice',
                name: 'Text Choice Validator',
                properties: { validValues: ['a', 'b'] },
                shouldShowWarning: true,
            }),
        }) as DomainField;

        expect(fieldSaved.getDetailsArray().join('')).toBe(
            'Note: These text choice options are visible to all administrators, including those not granted any PHI reader role.'
        );
    }

    test('getDetailsTextArray, text Choice', () => {
        verifyGetDetailsTextChoiceArray(TEXT_CHOICE_TYPE);
    });

    test('getDetailsTextArray, multi-value text Choice', () => {
        verifyGetDetailsTextChoiceArray(MULTI_CHOICE_TYPE);
    });

    test('getDetailsTextArray, queryMetadata editor', () => {
        // Issue 54226
        const field = DomainField.create({ propertyId: -1, name: 'test', lockExistingField: true });
        expect(field.getDetailsArray().join('')).toBe('');
    });

    test('serialize, name trim', () => {
        expect(DomainField.serialize(DomainField.create({})).name).toBeUndefined();
        expect(DomainField.serialize(DomainField.create({ name: '' })).name).toBe('');
        expect(DomainField.serialize(DomainField.create({ name: ' ' })).name).toBe('');
        expect(DomainField.serialize(DomainField.create({ name: 'test1 test2 ' })).name).toBe('test1 test2');
        expect(DomainField.serialize(DomainField.create({ name: ' test1 test2 ' })).name).toBe('test1 test2');
        expect(DomainField.serialize(DomainField.create({ name: 'test1 test2' })).name).toBe('test1 test2');
    });

    test('serialize, label trim', () => {
        expect(DomainField.serialize(DomainField.create({})).label).toBeNull();
        expect(DomainField.serialize(DomainField.create({ label: '' })).label).toBeNull();
        expect(DomainField.serialize(DomainField.create({ label: '  ' })).label).toBeNull();
        expect(DomainField.serialize(DomainField.create({ label: ' My Label ' })).label).toBe('My Label');
        expect(DomainField.serialize(DomainField.create({ label: 'My Label' })).label).toBe('My Label');
    });

    test('hasRegExValidation', () => {
        expect(
            DomainField.hasRegExValidation(DomainField.create({ name: 'foo', rangeURI: INTEGER_TYPE.rangeURI }))
        ).toBeFalsy();
        expect(
            DomainField.hasRegExValidation(
                DomainField.create({
                    name: 'foo',
                    rangeURI: TEXT_CHOICE_TYPE.rangeURI,
                    conceptURI: TEXT_CHOICE_TYPE.conceptURI,
                })
            )
        ).toBeFalsy();
        expect(
            DomainField.hasRegExValidation(
                DomainField.create({
                    name: 'foo',
                    rangeURI: UNIQUE_ID_TYPE.rangeURI,
                    conceptURI: UNIQUE_ID_TYPE.conceptURI,
                })
            )
        ).toBeFalsy();
        expect(
            DomainField.hasRegExValidation(
                DomainField.create({
                    name: 'foo',
                    conceptURI: CALCULATED_TYPE.conceptURI,
                })
            )
        ).toBeFalsy();
        expect(DomainField.hasRegExValidation(DomainField.create({}))).toBeTruthy();
    });

    test('hasRangeValidation', () => {
        expect(
            DomainField.hasRangeValidation(DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI }))
        ).toBeFalsy();
        expect(
            DomainField.hasRangeValidation(DomainField.create({ name: 'foo', rangeURI: BOOLEAN_TYPE.rangeURI }))
        ).toBeFalsy();
        expect(
            DomainField.hasRangeValidation(DomainField.create({ name: 'foo', rangeURI: INTEGER_TYPE.rangeURI }))
        ).toBeTruthy();
        expect(
            DomainField.hasRangeValidation(DomainField.create({ name: 'foo', rangeURI: DOUBLE_TYPE.rangeURI }))
        ).toBeTruthy();
        expect(
            DomainField.hasRangeValidation(DomainField.create({ name: 'foo', rangeURI: DATETIME_TYPE.rangeURI }))
        ).toBeTruthy();
    });

    test('uniqueConstraintFieldNames in fromJS', () => {
        const fields = DomainField.fromJS(
            [{ name: 'a' } as IDomainField, { name: 'b' } as IDomainField, { name: 'c' } as IDomainField],
            undefined,
            List.of('A', 'b', 'd')
        );
        expect(fields.get(0).uniqueConstraint).toBe(true); // field a
        expect(fields.get(0).nonUniqueConstraint).toBe(false); // field a
        expect(fields.get(1).uniqueConstraint).toBe(true); // field b
        expect(fields.get(1).nonUniqueConstraint).toBe(false); // field b
        expect(fields.get(2).uniqueConstraint).toBe(false); // field c
        expect(fields.get(2).nonUniqueConstraint).toBe(false); // field c
    });

    test('nonUniqueConstraintFieldNames in fromJS', () => {
        const fields = DomainField.fromJS(
            [{ name: 'a' } as IDomainField, { name: 'b' } as IDomainField, { name: 'c' } as IDomainField],
            undefined,
            List.of('A', 'b', 'd'),
            List.of('c', 'd')
        );
        expect(fields.get(0).uniqueConstraint).toBe(true); // field a
        expect(fields.get(0).nonUniqueConstraint).toBe(false); // field a
        expect(fields.get(1).uniqueConstraint).toBe(true); // field b
        expect(fields.get(1).nonUniqueConstraint).toBe(false); // field b
        expect(fields.get(2).uniqueConstraint).toBe(false); // field c
        expect(fields.get(2).nonUniqueConstraint).toBe(true); // field c
    });

    test('serialize, lookup fields nullified for non-lookup types', () => {
        // lookupQuery is intentionally omitted so resolveDataType detects TEXT_TYPE via rangeURI
        const textField = DomainField.create({
            name: 'foo',
            rangeURI: TEXT_TYPE.rangeURI,
            lookupContainer: 'myContainer',
            lookupSchema: 'mySchema',
        });
        const serialized = DomainField.serialize(textField);
        expect(serialized.lookupContainer).toBeNull();
        expect(serialized.lookupQuery).toBeNull();
        expect(serialized.lookupSchema).toBeNull();
    });

    test('serialize, lookup fields preserved for lookup type', () => {
        // rangeURI is required for resolveDataType to detect the explicit dataType on a new field
        const field = DomainField.create({
            name: 'foo',
            rangeURI: INT_RANGE_URI,
            dataType: LOOKUP_TYPE,
            lookupContainer: 'myContainer',
            lookupQuery: 'myQuery',
            lookupSchema: 'mySchema',
        });
        const serialized = DomainField.serialize(field);
        expect(serialized.lookupContainer).toBe('myContainer');
        expect(serialized.lookupQuery).toBe('myQuery');
        expect(serialized.lookupSchema).toBe('mySchema');
    });

    test('serialize, lookup fields preserved for sample type', () => {
        // rangeURI is required for resolveDataType to detect SAMPLE_TYPE via conceptURI on a new field
        const field = DomainField.create({
            name: 'foo',
            rangeURI: SAMPLE_TYPE.rangeURI,
            conceptURI: SAMPLE_TYPE_CONCEPT_URI,
            lookupContainer: 'myContainer',
            lookupQuery: 'myQuery',
            lookupSchema: 'mySchema',
        });
        const serialized = DomainField.serialize(field);
        expect(serialized.lookupContainer).toBe('myContainer');
        expect(serialized.lookupQuery).toBe('myQuery');
        expect(serialized.lookupSchema).toBe('mySchema');
    });

    test('serialize, undefined lookupContainer becomes null for lookup type', () => {
        // rangeURI is required for resolveDataType to detect the explicit dataType on a new field
        const field = DomainField.create({ name: 'foo', rangeURI: INT_RANGE_URI, dataType: LOOKUP_TYPE });
        const serialized = DomainField.serialize(field);
        expect(serialized.lookupContainer).toBeNull();
    });

    test('serialize, isTargetBlank converts to urltarget', () => {
        const blankField = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, isTargetBlank: true });
        const blankSerialized = DomainField.serialize(blankField);
        expect(blankSerialized.urltarget).toBe('_blank');
        expect(blankSerialized.isTargetBlank).toBeUndefined();

        const nonBlankField = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, isTargetBlank: false });
        const nonBlankSerialized = DomainField.serialize(nonBlankField);
        expect(nonBlankSerialized.urltarget).toBeNull();
        expect(nonBlankSerialized.isTargetBlank).toBeUndefined();
    });

    test('serialize, URL and PHI case sensitivity fix', () => {
        const field = DomainField.create({
            name: 'foo',
            rangeURI: TEXT_TYPE.rangeURI,
            URL: 'https://example.com',
            PHI: PHILEVEL_LIMITED_PHI,
        });
        const serialized = DomainField.serialize(field);
        expect(serialized.url).toBe('https://example.com');
        expect(serialized.URL).toBeUndefined();
        expect(serialized.phi).toBe(PHILEVEL_LIMITED_PHI);
        expect(serialized.PHI).toBeUndefined();
    });

    test('serialize, fixCaseSensitivity=false skips URL and PHI rename', () => {
        const field = DomainField.create({
            name: 'foo',
            rangeURI: TEXT_TYPE.rangeURI,
            URL: 'https://example.com',
            PHI: PHILEVEL_LIMITED_PHI,
        });
        const serialized = DomainField.serialize(field, false);
        expect(serialized.URL).toBe('https://example.com');
        expect(serialized.url).toBeUndefined();
        expect(serialized.PHI).toBe(PHILEVEL_LIMITED_PHI);
        expect(serialized.phi).toBeUndefined();
    });

    test('serialize, USER_RANGE_URI rewritten to INT_RANGE_URI', () => {
        const field = DomainField.create({ name: 'foo', rangeURI: USER_RANGE_URI });
        const serialized = DomainField.serialize(field);
        expect(serialized.rangeURI).toBe(INT_RANGE_URI);
    });

    test('serialize, scale > MAX_TEXT_LENGTH becomes UNLIMITED_TEXT_LENGTH', () => {
        const overMax = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, scale: MAX_TEXT_LENGTH + 1 });
        expect(DomainField.serialize(overMax).scale).toBe(UNLIMITED_TEXT_LENGTH);

        const atMax = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI, scale: MAX_TEXT_LENGTH });
        expect(DomainField.serialize(atMax).scale).toBe(MAX_TEXT_LENGTH);
    });

    test('serialize, non-serializable fields are removed', () => {
        const field = DomainField.create({ name: 'foo', rangeURI: TEXT_TYPE.rangeURI });
        const serialized = DomainField.serialize(field);
        expect(serialized.dataType).toBeUndefined();
        expect(serialized.lookupQueryValue).toBeUndefined();
        expect(serialized.lookupType).toBeUndefined();
        expect(serialized.original).toBeUndefined();
        expect(serialized.updatedField).toBeUndefined();
        expect(serialized.visible).toBeUndefined();
        expect(serialized.rangeValidators).toBeUndefined();
        expect(serialized.regexValidators).toBeUndefined();
        expect(serialized.textChoiceValidator).toBeUndefined();
        expect(serialized.lookupValidator).toBeUndefined();
        expect(serialized.disablePhiLevel).toBeUndefined();
        expect(serialized.lockExistingField).toBeUndefined();
        expect(serialized.selected).toBeUndefined();
        expect(serialized.lookupIsValid).toBeUndefined();
        expect(serialized.uniqueConstraint).toBeUndefined();
        expect(serialized.nonUniqueConstraint).toBeUndefined();
    });

    test('serialize, validators collected into propertyValidators', () => {
        const rangeValidatorData = { type: 'Range', name: 'Range Validator 1', rowId: 1 };
        const regexValidatorData = { type: 'RegEx', name: 'RegEx Validator 1', rowId: 2 };
        const lookupValidatorData = { type: 'Lookup', name: 'Lookup Validator', rowId: 3 };
        const textChoiceValidatorData = {
            type: 'TextChoice',
            name: 'Text Choice Validator',
            rowId: 4,
            properties: { validValues: [] },
        };
        const field = DomainField.create({
            name: 'foo',
            rangeURI: TEXT_TYPE.rangeURI,
            propertyValidators: [rangeValidatorData, regexValidatorData, lookupValidatorData, textChoiceValidatorData],
        });
        const serialized = DomainField.serialize(field);
        expect(serialized.propertyValidators).toHaveLength(4);
        expect(serialized.propertyValidators.map(v => v.type)).toEqual(
            expect.arrayContaining(['Range', 'RegEx', 'Lookup', 'TextChoice'])
        );
    });

    test('getImportAliases', () => {
        const aliasesFor = (importAliases: string): string[] =>
            DomainField.create({ name: 'foo', importAliases }).getImportAliases();

        expect(DomainField.create({ name: 'foo' }).getImportAliases()).toEqual([]);
        expect(aliasesFor(undefined)).toEqual([]);
        expect(aliasesFor(null)).toEqual([]);
        expect(aliasesFor('')).toEqual([]);
        expect(aliasesFor('   ')).toEqual([]);
        expect(aliasesFor(',;')).toEqual([]);
        expect(aliasesFor('""')).toEqual([]);

        expect(aliasesFor('one')).toEqual(['one']);
        expect(aliasesFor('  one  ')).toEqual(['one']);
        expect(aliasesFor('one,two')).toEqual(['one', 'two']);
        expect(aliasesFor('one, two,   three')).toEqual(['one', 'two', 'three']);
        expect(aliasesFor('one,,two,')).toEqual(['one', 'two']);

        // aliases may also be delimited by whitespace or semicolons
        expect(aliasesFor('one two')).toEqual(['one', 'two']);
        expect(aliasesFor('one;two')).toEqual(['one', 'two']);
        expect(aliasesFor('one\ttwo\nthree')).toEqual(['one', 'two', 'three']);

        // double quotes preserve whitespace within an alias
        expect(aliasesFor('"one two"')).toEqual(['one two']);
        expect(aliasesFor('"one two", three')).toEqual(['one two', 'three']);
        expect(aliasesFor('zero,"one two" three,"four  five"')).toEqual(['zero', 'one two', 'three', 'four  five']);
        // whitespace within the quotes is not trimmed, matching convertToSet()
        expect(aliasesFor('" one "')).toEqual([' one ']);
        // unlike convertToSet(), a blank alias is dropped; convertToString() trims, so one never reaches the client
        expect(aliasesFor('" "')).toEqual([]);
        // a quoted alias may contain the delimiters
        expect(aliasesFor('"one,two";three')).toEqual(['one,two', 'three']);

        // casing is preserved and duplicates are removed
        expect(aliasesFor('One,ONE,one')).toEqual(['One', 'ONE', 'one']);
        expect(aliasesFor('One,two,One')).toEqual(['One', 'two']);

        // an unmatched quote does not swallow the remaining aliases
        expect(aliasesFor('one,"two,three')).toEqual(['one', 'two', 'three']);
    });
});

describe('DomainIndex', () => {
    test('isSingleFieldUniqueConstraint', () => {
        let index = DomainIndex.fromJS([{ columns: ['a'], type: 'unique' }]).get(0);
        expect(index.isSingleFieldUniqueConstraint()).toBe(true);
        index = DomainIndex.fromJS([{ columns: ['a'], type: 'nonunique' }]).get(0);
        expect(index.isSingleFieldUniqueConstraint()).toBe(false);
        index = DomainIndex.fromJS([{ columns: ['a', 'b'], type: 'unique' }]).get(0);
        expect(index.isSingleFieldUniqueConstraint()).toBe(false);
    });

    test('isSingleFieldNonUniqueConstraint', () => {
        let index = DomainIndex.fromJS([{ columns: ['a'], type: 'nonunique' }]).get(0);
        expect(index.isSingleFieldNonUniqueConstraint()).toBe(true);
        index = DomainIndex.fromJS([{ columns: ['a'], type: 'unique' }]).get(0);
        expect(index.isSingleFieldNonUniqueConstraint()).toBe(false);
        index = DomainIndex.fromJS([{ columns: ['a', 'b'], type: 'nonunique' }]).get(0);
        expect(index.isSingleFieldNonUniqueConstraint()).toBe(false);
    });
});

describe('PropertyValidator', () => {
    const validators = [
        { type: 'Range', name: 'Range Validator 1', rowId: 1 },
        { type: 'Range', name: 'Range Validator 2', rowId: 2 },
        { type: 'Range', name: 'Range Validator 3', rowId: 3 },
        { type: 'RegEx', name: 'RegEx Validator 1', rowId: 4 },
        { type: 'RegEx', name: 'RegEx Validator 2', rowId: 5 },
        { type: 'Lookup', name: 'Lookup Validator', rowId: 6 },
        { type: 'TextChoice', name: 'Text Choice Validator', rowId: 7, properties: { validValues: [] } },
        { type: 'Other', name: 'Text Choice Validator', rowId: 8 },
    ];

    test('expected validator types', () => {
        expect(PropertyValidator.fromJS(validators, 'Range').size).toBe(3);
        expect(PropertyValidator.fromJS(validators, 'RegEx').size).toBe(2);
        expect(PropertyValidator.fromJS(validators, 'Lookup').size).toBe(1);
        expect(PropertyValidator.fromJS(validators, 'TextChoice').size).toBe(1);
        expect(PropertyValidator.fromJS(validators, 'Other').size).toBe(0);
    });

    test('shouldShowWarning', () => {
        const pvs = PropertyValidator.fromJS(validators, 'TextChoice');
        expect(pvs.size).toBe(1);
        expect(pvs.get(0).shouldShowWarning).toBeTruthy();
    });

    test('isNewField', () => {
        let pvs = PropertyValidator.fromJS(validators, 'TextChoice');
        expect(pvs.size).toBe(1);
        expect(pvs.get(0).rowId).toBeDefined();

        pvs = PropertyValidator.fromJS(validators, 'TextChoice', true);
        expect(pvs.size).toBe(1);
        expect(pvs.get(0).rowId).toBeUndefined();
    });

    test('serialize', () => {
        const pvs = PropertyValidator.serialize(PropertyValidator.fromJS(validators, 'TextChoice').toJS());
        expect(pvs).toHaveLength(1);
        expect(pvs[0].properties.failOnMatch).toBeDefined();
        expect(pvs[0].properties.validValues).toBeUndefined();
        expect(pvs[0].shouldShowWarning).toBeUndefined();
    });

    test('TextChoice validValues', () => {
        let pvs = PropertyValidator.fromJS(validators, 'TextChoice');
        expect(pvs.size).toBe(1);
        expect(pvs.get(0).properties.validValues).toStrictEqual([]);

        pvs = PropertyValidator.fromJS(
            [{ type: 'TextChoice', name: 'Text Choice Validator', expression: 'a|b', properties: {} }],
            'TextChoice'
        );
        expect(pvs.size).toBe(1);
        expect(pvs.get(0).properties.validValues).toStrictEqual(['a', 'b']);
    });

    test('TextChoice joinValidValues', () => {
        expect(PropertyValidator.joinValidValues(undefined)).toBe('');
        expect(PropertyValidator.joinValidValues([])).toBe('');
        expect(PropertyValidator.joinValidValues(['a'])).toBe('a');
        expect(PropertyValidator.joinValidValues(['a/a'])).toBe('a/a');
        expect(PropertyValidator.joinValidValues(['a\\a'])).toBe('a\\\\a');
        expect(PropertyValidator.joinValidValues(['a\\\\a'])).toBe('a\\\\\\\\a');
        expect(PropertyValidator.joinValidValues(['a', 'b'])).toBe('a|b');
        expect(PropertyValidator.joinValidValues(['a\\', 'b'])).toBe('a\\\\|b');
        expect(PropertyValidator.joinValidValues(['a ', ' b'])).toBe('a|b');

        const joinedResult = PropertyValidator.joinValidValues(['a ', ' b | b ', '||c|c||']);
        expect(joinedResult).toBe('a|b \\| b|\\|\\|c\\|c\\|\\|');
        const splitResult = PropertyValidator.splitValidValues(joinedResult);
        expect(splitResult).toStrictEqual(['a', 'b | b', '||c|c||']);
    });

    test('TextChoice splitValidValues', () => {
        expect(PropertyValidator.splitValidValues(undefined)).toStrictEqual([]);
        expect(PropertyValidator.splitValidValues('')).toStrictEqual([]);
        expect(PropertyValidator.splitValidValues('a')).toStrictEqual(['a']);
        expect(PropertyValidator.splitValidValues('a/a')).toStrictEqual(['a/a']);
        expect(PropertyValidator.splitValidValues('a\\\\a')).toStrictEqual(['a\\a']);
        expect(PropertyValidator.splitValidValues('a\\\\\\\\a')).toStrictEqual(['a\\\\a']);
        expect(PropertyValidator.splitValidValues('a | b')).toStrictEqual(['a', 'b']);
        expect(PropertyValidator.splitValidValues('a\\\\ | b')).toStrictEqual(['a\\', 'b']);

        const splitResult = PropertyValidator.splitValidValues('a | b \\| b |\\|\\|c\\|c\\|\\|');
        expect(splitResult).toStrictEqual(['a', 'b | b', '||c|c||']);
        const joinResult = PropertyValidator.joinValidValues(splitResult);
        expect(joinResult).toBe('a|b \\| b|\\|\\|c\\|c\\|\\|');
    });
});

describe('PropertyValidatorProperties', () => {
    test('constructor default', () => {
        const props = new PropertyValidatorProperties({});
        expect(props.failOnMatch).toBe(false);
        expect(props.validValues).toBeUndefined();
    });

    test('constructor failOnMatch', () => {
        let props = new PropertyValidatorProperties({ failOnMatch: true });
        expect(props.failOnMatch).toBe(true);

        props = new PropertyValidatorProperties({ failOnMatch: false });
        expect(props.failOnMatch).toBe(false);

        props = new PropertyValidatorProperties({ failOnMatch: 'true' });
        expect(props.failOnMatch).toBe(true);

        props = new PropertyValidatorProperties({ failOnMatch: 'false' });
        expect(props.failOnMatch).toBe(false);
    });

    test('constructor validValues', () => {
        let props = new PropertyValidatorProperties({ validValues: ['a', 'b'] });
        expect(props.validValues).toStrictEqual(['a', 'b']);

        props = new PropertyValidatorProperties({ validValues: '' });
        expect(props.validValues).toStrictEqual([]);

        props = new PropertyValidatorProperties({ validValues: 'a|b' });
        expect(props.validValues).toStrictEqual(['a', 'b']);
    });
});

describe('getValidValuesDetailStr', () => {
    test('empty', () => {
        expect(getValidValuesDetailStr(undefined)).toBeUndefined();
        expect(getValidValuesDetailStr(null)).toBeUndefined();
        expect(getValidValuesDetailStr([])).toBeUndefined();
        expect(getValidValuesDetailStr([null, undefined, '', ' '])).toBeUndefined();
    });

    test('with values', () => {
        expect(getValidValuesDetailStr(['a'])).toBe('a');
        expect(getValidValuesDetailStr(['a', 'b'])).toBe('a, b');
        expect(getValidValuesDetailStr(['a', 'b', 'c'])).toBe('a, b, c');
        expect(getValidValuesDetailStr(['a', 'b', 'c', 'd'])).toBe('a, b, c, d');
        expect(getValidValuesDetailStr(['a', 'b', 'c', 'd', 'e'])).toBe('a, b, c, d (and 1 more)');
        expect(getValidValuesDetailStr(['a', 'b', 'c', 'd', 'e', 'f'])).toBe('a, b, c, d (and 2 more)');
    });

    test('with extra long values', () => {
        expect(
            getValidValuesDetailStr([
                'aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa a',
            ])
        ).toBe('1 value');

        expect(
            getValidValuesDetailStr([
                'aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa',
                'bbbbbbbbb bbbbbbbbb bbbbbbbbb bbbbbbbbb bbbbbbbbb',
            ])
        ).toBe('2 values');

        expect(
            getValidValuesDetailStr([
                'a',
                'b',
                'c',
                'd',
                'e',
                'f',
                'aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa aaaaaaaaa a',
            ])
        ).toBe('a, b, c, d (and 3 more)');
    });
});

describe('getValidValuesFromArray', () => {
    test('empty', () => {
        expect(getValidValuesFromArray(undefined)).toStrictEqual([]);
        expect(getValidValuesFromArray(null)).toStrictEqual([]);
        expect(getValidValuesFromArray([])).toStrictEqual([]);
    });

    test('filter', () => {
        expect(getValidValuesFromArray(['a', null, undefined, '', ' ', 'b'])).toStrictEqual(['a', 'b']);
    });

    test('remove duplicates', () => {
        expect(getValidValuesFromArray(['a', 'a', 'a', 'b'])).toStrictEqual(['a', 'b']);
    });
});

describe('isValidTextChoiceValue', () => {
    test('empty', () => {
        expect(isValidTextChoiceValue(undefined)).toBeFalsy();
        expect(isValidTextChoiceValue(null)).toBeFalsy();
        expect(isValidTextChoiceValue('')).toBeFalsy();
        expect(isValidTextChoiceValue(' ')).toBeFalsy();
    });

    test('valid', () => {
        expect(isValidTextChoiceValue('a')).toBeTruthy();
        expect(isValidTextChoiceValue(' a')).toBeTruthy();
        expect(isValidTextChoiceValue('a ')).toBeTruthy();
        expect(isValidTextChoiceValue(' a ')).toBeTruthy();
    });
});

describe('resolveBaseProperties', () => {
    test('infer SampleId', () => {
        let field = DomainField.resolveBaseProperties({ name: 'OtherId' });
        expect(field.dataType).toBe(TEXT_TYPE);
        expect(field.conceptURI).toBeUndefined();
        expect(field.rangeURI).toBeUndefined();
        expect(field.required).toBeUndefined();

        field = DomainField.resolveBaseProperties({
            propertyId: 1,
            name: 'SampleId',
        });
        expect(field.dataType).toBe(LOOKUP_TYPE);
        expect(field.conceptURI).toBeUndefined();
        expect(field.rangeURI).toBeUndefined();
        expect(field.required).toBeUndefined();

        field = DomainField.resolveBaseProperties({ name: 'SampleId' });
        expect(field.dataType).toBe(SAMPLE_TYPE);
        expect(field.conceptURI).toBe(SAMPLE_TYPE.conceptURI);
        expect(field.rangeURI).toBe(SAMPLE_TYPE.rangeURI);
        expect(field.required).toBe(true);

        // GitHub Issue #656
        field = DomainField.resolveBaseProperties({ name: 'SampleId', required: false });
        expect(field.dataType).toBe(SAMPLE_TYPE);
        expect(field.conceptURI).toBe(SAMPLE_TYPE.conceptURI);
        expect(field.rangeURI).toBe(SAMPLE_TYPE.rangeURI);
        expect(field.required).toBe(false);
    });

    test('lockType', () => {
        expect(DomainField.resolveBaseProperties({}).lockType).toBe(DOMAIN_FIELD_NOT_LOCKED);
        expect(DomainField.resolveBaseProperties({ lockType: DOMAIN_FIELD_PARTIALLY_LOCKED }).lockType).toBe(
            DOMAIN_FIELD_PARTIALLY_LOCKED
        );
        expect(DomainField.resolveBaseProperties({ lockType: DOMAIN_FIELD_FULLY_LOCKED }).lockType).toBe(
            DOMAIN_FIELD_FULLY_LOCKED
        );
        expect(DomainField.resolveBaseProperties({ name: 'test1' }, List(['test2'])).lockType).toBe(
            DOMAIN_FIELD_NOT_LOCKED
        );
        expect(DomainField.resolveBaseProperties({ name: 'test1' }, List(['test1'])).lockType).toBe(
            DOMAIN_FIELD_PARTIALLY_LOCKED
        );
        expect(DomainField.resolveBaseProperties({ name: 'TEST1' }, List(['test1'])).lockType).toBe(
            DOMAIN_FIELD_PARTIALLY_LOCKED
        );
    });

    test('isTargetBlank', () => {
        // the server sends the target as urltarget or URLTarget, neither of which IDomainField declares
        const isTargetBlank = (raw: Record<string, string>): boolean =>
            DomainField.resolveBaseProperties(raw as Partial<IDomainField>).isTargetBlank;

        expect(isTargetBlank({})).toBeUndefined();
        expect(isTargetBlank({ urltarget: '_self' })).toBeUndefined();
        expect(isTargetBlank({ URLTarget: '_self' })).toBeUndefined();
        expect(isTargetBlank({ urltarget: '_blank' })).toBe(true);
        expect(isTargetBlank({ URLTarget: '_blank' })).toBe(true);
    });
});

describe('resolveLookupQueryValue', () => {
    test('isSampleType', () => {
        expect(resolveLookupQueryValue(TEXT_TYPE, 'schema', 'query', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#string|query'
        );
        expect(resolveLookupQueryValue(TEXT_TYPE, 'schema', 'query', true)).toBe(
            'http://www.w3.org/2001/XMLSchema#string|query'
        );
        expect(resolveLookupQueryValue(TEXT_TYPE, 'exp', 'query', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#string|query'
        );
        expect(resolveLookupQueryValue(TEXT_TYPE, 'exp', 'query', true)).toBe(
            'http://www.w3.org/2001/XMLSchema#string|query'
        );
        expect(resolveLookupQueryValue(TEXT_TYPE, 'exp', 'Materials', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#string|Materials'
        );
        expect(resolveLookupQueryValue(TEXT_TYPE, 'exp', 'Materials', true)).toBe(
            'http://www.w3.org/2001/XMLSchema#int|all'
        );
    });

    test('lookupType', () => {
        expect(resolveLookupQueryValue(TEXT_TYPE, 'schema', 'query', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#string|query'
        );
        expect(resolveLookupQueryValue(INTEGER_TYPE, 'schema', 'query', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#int|query'
        );
        expect(resolveLookupQueryValue(DATETIME_TYPE, 'schema', 'query', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#dateTime|query'
        );
        expect(resolveLookupQueryValue(SAMPLE_TYPE, 'schema', 'query', false)).toBe(
            'http://www.w3.org/2001/XMLSchema#int|query'
        );
    });
});

describe('decodeLookup', () => {
    test('base', () => {
        let result = decodeLookup('http://www.w3.org/2001/XMLSchema#string|query');
        expect(result.rangeURI).toBe('http://www.w3.org/2001/XMLSchema#string');
        expect(result.queryName).toBe('query');

        result = decodeLookup('http://www.w3.org/2001/XMLSchema#int|anotherQuery');
        expect(result.rangeURI).toBe('http://www.w3.org/2001/XMLSchema#int');
        expect(result.queryName).toBe('anotherQuery');

        result = decodeLookup('http://www.w3.org/2001/XMLSchema#dateTime|dateQuery');
        expect(result.rangeURI).toBe('http://www.w3.org/2001/XMLSchema#dateTime');
        expect(result.queryName).toBe('dateQuery');
    });

    test('invalid', () => {
        let result = decodeLookup(undefined);
        expect(result.rangeURI).toBeUndefined();
        expect(result.queryName).toBeUndefined();

        result = decodeLookup('invalidStringWithoutDelimiter');
        expect(result.rangeURI).toBe('invalidStringWithoutDelimiter');
        expect(result.queryName).toBeUndefined();

        result = decodeLookup('');
        expect(result.rangeURI).toBe('');
        expect(result.queryName).toBeUndefined();

        result = decodeLookup('onlyDelimiter|');
        expect(result.rangeURI).toBe('onlyDelimiter');
        expect(result.queryName).toBe('');

        result = decodeLookup('|onlyQueryName');
        expect(result.rangeURI).toBe('');
        expect(result.queryName).toBe('onlyQueryName');
    });

    test('multipl | delimiters', () => {
        let result = decodeLookup('http://www.w3.org/2001/XMLSchema#string|query|extra');
        expect(result.rangeURI).toBe('http://www.w3.org/2001/XMLSchema#string');
        expect(result.queryName).toBe('query|extra');

        result = decodeLookup('http://www.w3.org/2001/XMLSchema#int|another|query|with|pipes');
        expect(result.rangeURI).toBe('http://www.w3.org/2001/XMLSchema#int');
        expect(result.queryName).toBe('another|query|with|pipes');
    });
});
