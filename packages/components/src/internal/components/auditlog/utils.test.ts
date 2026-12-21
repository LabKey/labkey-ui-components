/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced in
 * any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { ReactElement } from 'react';

import { ASSAYS_KEY, ProductFeature, SAMPLES_KEY, USER_KEY, WORKFLOW_KEY } from '../../app/constants';

import {
    TEST_LKS_STARTER_MODULE_CONTEXT,
    TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT,
    TEST_LKSM_STARTER_MODULE_CONTEXT,
} from '../../productFixtures';

import { getAuditDetailMap, getAuditQueries, getEventDataValueDisplay, getTimelineEntityUrl } from './utils';
import {
    ASSAY_AUDIT_QUERY,
    ASSAY_RESULT_AUDIT_QUERY,
    AUDIT_DETAIL_FIELD_VALUE_INHERITED,
    DATACLASS_DATA_UPDATE_AUDIT_QUERY,
    INVENTORY_AUDIT_QUERY,
    NOTEBOOK_AUDIT_QUERY,
    NOTEBOOK_REVIEW_AUDIT_QUERY,
    REGISTRY_AUDIT_QUERY,
    SOURCE_AUDIT_QUERY,
    SYSTEM_UPGRADE_AUDIT_QUERY,
    WORKFLOW_AUDIT_QUERY,
} from './constants';

describe('getAuditQueries', () => {
    test('LKS starter', () => {
        const auditQueries = getAuditQueries(TEST_LKS_STARTER_MODULE_CONTEXT);
        expect(auditQueries).toHaveLength(16);
        expect(auditQueries.findIndex(entry => entry === ASSAY_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === ASSAY_RESULT_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === INVENTORY_AUDIT_QUERY)).toBe(13);
        expect(auditQueries.findIndex(entry => entry === SYSTEM_UPGRADE_AUDIT_QUERY)).toBe(14);
        expect(auditQueries.findIndex(entry => entry === WORKFLOW_AUDIT_QUERY)).toBe(-1);
        expect(auditQueries.findIndex(entry => entry === SOURCE_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
    });

    test('LKSM starter', () => {
        const auditQueries = getAuditQueries(TEST_LKSM_STARTER_MODULE_CONTEXT);
        expect(auditQueries).toHaveLength(14);
        expect(auditQueries.findIndex(entry => entry === INVENTORY_AUDIT_QUERY)).toBe(11);
        expect(auditQueries.findIndex(entry => entry === ASSAY_AUDIT_QUERY)).toBe(-1);
        expect(auditQueries.findIndex(entry => entry === ASSAY_RESULT_AUDIT_QUERY)).toBe(-1);
        expect(auditQueries.findIndex(entry => entry === WORKFLOW_AUDIT_QUERY)).toBe(-1);
        expect(auditQueries.findIndex(entry => entry === SOURCE_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
    });

    test('LKSM professional', () => {
        const auditQueries = getAuditQueries(TEST_LKSM_PROFESSIONAL_MODULE_CONTEXT);
        expect(auditQueries).toHaveLength(19);
        expect(auditQueries.findIndex(entry => entry === INVENTORY_AUDIT_QUERY)).toBe(15);
        expect(auditQueries.findIndex(entry => entry === ASSAY_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === WORKFLOW_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === SOURCE_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === NOTEBOOK_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === NOTEBOOK_REVIEW_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === REGISTRY_AUDIT_QUERY)).toBe(-1);
    });

    test('LKB', () => {
        const moduleContext = {
            api: {
                moduleNames: ['biologics', 'samplemanagement', 'inventory', 'assay', 'labbook'],
            },
            samplemanagement: {},
            inventory: {},
            biologics: {},
            core: {
                productFeatures: [
                    ProductFeature.Workflow,
                    ProductFeature.ELN,
                    ProductFeature.Assay,
                    ProductFeature.BiologicsRegistry,
                ],
            },
        };
        const auditQueries = getAuditQueries(moduleContext);
        expect(auditQueries).toHaveLength(20);
        expect(auditQueries.findIndex(entry => entry === INVENTORY_AUDIT_QUERY)).toBe(16);
        expect(auditQueries.findIndex(entry => entry === ASSAY_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === ASSAY_RESULT_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === WORKFLOW_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === NOTEBOOK_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === NOTEBOOK_REVIEW_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === REGISTRY_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === DATACLASS_DATA_UPDATE_AUDIT_QUERY)).toBeGreaterThanOrEqual(0);
        expect(auditQueries.findIndex(entry => entry === SOURCE_AUDIT_QUERY)).toBe(-1);
    });
});

describe('utils', () => {
    test('getEventDataValueDisplay', () => {
        expect(getEventDataValueDisplay(undefined)).toEqual(null);
        expect(getEventDataValueDisplay('asAString')).toEqual('asAString');
        expect(getEventDataValueDisplay(15)).toEqual(15);
        expect(getEventDataValueDisplay(true)).toEqual('true');

        const data: any = { value: 'RawValue' };

        // Respects "value"
        expect(getEventDataValueDisplay(data, false)).toEqual(data.value);

        data.displayValue = 'DefaultValue';

        // Respects "displayValue"
        expect(getEventDataValueDisplay(data, false)).toEqual(data.displayValue);

        data.formattedValue = 'NiceFormatValue';

        // Respects "formattedValue"
        expect(getEventDataValueDisplay(data, false)).toEqual(data.formattedValue);

        // showLink -- without a URL
        expect(getEventDataValueDisplay(data, true)).toEqual(data.formattedValue);

        data.urlType = SAMPLES_KEY;

        // showLink -- without a URL
        let node = getEventDataValueDisplay(data, true) as ReactElement;
        expect(node.type).toEqual('a');
        expect(node.props).toEqual({
            children: data.formattedValue,
            href: getTimelineEntityUrl(data).toHref(),
        });

        data.url = '#/some/location';

        // showLink -- with a URL
        node = getEventDataValueDisplay(data, true) as ReactElement;
        expect(node.type).toEqual('a');
        expect(node.props).toEqual({ children: data.formattedValue, href: data.url });

        data.hideLink = true;

        // hide url
        expect(getEventDataValueDisplay(data, true)).toEqual(data.formattedValue);
    });
    test('getTimelineEntityUrl', () => {
        expect(getTimelineEntityUrl(undefined)).toEqual(undefined);
        expect(getTimelineEntityUrl({})).toEqual(undefined);
        expect(getTimelineEntityUrl({ urlType: SAMPLES_KEY, value: 42 }).toHref()).toEqual(`#/rd/${SAMPLES_KEY}/42`);
        expect(getTimelineEntityUrl({ urlType: WORKFLOW_KEY, value: 77 }).toHref()).toEqual(`#/${WORKFLOW_KEY}/77`);
        expect(getTimelineEntityUrl({ urlType: 'workflowTemplate', value: 101 }).toHref()).toEqual(
            `#/${WORKFLOW_KEY}/template/101`
        );
        expect(getTimelineEntityUrl({ urlType: USER_KEY, value: 24 })).toBeUndefined();
        expect(getTimelineEntityUrl({ urlType: 'assayRun', value: ['myassay', 13] }).toHref()).toEqual(
            `#/${ASSAYS_KEY}/general/myassay/runs/13`
        );

        expect(getTimelineEntityUrl({})).toEqual(undefined);
        expect(getTimelineEntityUrl({ urlType: 'assayRun', value: ['myassay', 44] }).toHref()).toEqual(
            `#/${ASSAYS_KEY}/general/myassay/runs/44`
        );

        expect(getTimelineEntityUrl({ urlType: 'inventoryLocation', value: ['freezer1', 101] }).toHref()).toEqual(
            '#/rd/freezerLocation/101'
        );
        expect(getTimelineEntityUrl({ urlType: 'inventoryBox', value: 101 }).toHref()).toEqual(
            '/labkey/DefaultTestContainer/freezermanager-app.view#/boxes/101'
        );
    });

    describe('getAuditDetailMap', () => {
        it('data is empty', () => {
            expect(getAuditDetailMap(null).size).toBe(0);
            expect(getAuditDetailMap(undefined).size).toBe(0);
            expect(getAuditDetailMap({}).size).toBe(0);
            expect(getAuditDetailMap({}, ['field1']).size).toBe(0);
        });

        it('when no inherited fields are provided', () => {
            const data = { field1: 'value1', field2: 'value2' };
            const result = getAuditDetailMap(data);
            expect(Object.fromEntries(result)).toEqual(data);
        });

        it('moves inherited fields to the bottom of the map', () => {
            const data = { field1: 'value1', field2: null, field3: 'value3' };
            const inheritedFields = ['field2'];
            const result = getAuditDetailMap(data, inheritedFields);
            expect(Array.from(result)).toEqual([
                ['field1', 'value1'],
                ['field3', 'value3'],
                ['field2', AUDIT_DETAIL_FIELD_VALUE_INHERITED],
            ]);
        });

        it('case-insensitive inherited fields', () => {
            const data = { Field1: 'value1', FIELD2: null, field3: 'value3' };
            const inheritedFields = ['field2'];
            const result = getAuditDetailMap(data, inheritedFields);
            expect(Array.from(result)).toEqual([
                ['Field1', 'value1'],
                ['field3', 'value3'],
                ['FIELD2', AUDIT_DETAIL_FIELD_VALUE_INHERITED],
            ]);
        });

        it('absent inherited fields', () => {
            const data = { field1: 'value1', field2: 'value2' };
            const inheritedFields = ['field3'];
            const result = getAuditDetailMap(data, inheritedFields);
            expect(Object.fromEntries(result)).toEqual(data);
        });
    });
});
