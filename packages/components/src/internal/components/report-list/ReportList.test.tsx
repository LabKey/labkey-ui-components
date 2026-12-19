/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { fireEvent, render } from '@testing-library/react';

import exampleData from '../../../test/data/example_browse_data_tree_api.json';

import { AppURL } from '../../url/AppURL';
import { flattenBrowseDataTreeResponse } from '../../query/reports';

import { ReportItemModal, ReportList, ReportListItem } from './ReportList';

const noop = () => {};
const messageSelector = '.report-list__message';
const createdBySelector = '.report-list-item__person';
const urlMapper = report => {
    const { schemaName, queryName, viewName } = report;

    if (!queryName) {
        return null;
    }

    const parts = ['q', schemaName, queryName];

    if (viewName) {
        parts.push(viewName);
    }

    return AppURL.create(...parts);
};

describe('<ReportList />', () => {
    test('flattenBrowseDataTreeResponse works with valid data', () => {
        flattenBrowseDataTreeResponse(exampleData, urlMapper);
    });

    test('Render with no data', () => {
        const { container } = render(<ReportList loading={false} reports={[]} onReportClicked={noop} />);
        expect(container.querySelectorAll('.fa-spinner')).toHaveLength(0);
        expect(container.querySelector(messageSelector).textContent).toContain('No reports');
    });

    test('Render loading', () => {
        const { container } = render(<ReportList loading={true} reports={[]} onReportClicked={noop} />);
        expect(container.querySelectorAll('.fa-spinner')).toHaveLength(1);
    });

    test('Render with data', () => {
        const reports = flattenBrowseDataTreeResponse(exampleData, urlMapper);
        const { container } = render(<ReportList loading={false} reports={reports} onReportClicked={noop} />);
        expect(container.querySelectorAll('.fa-spinner')).toHaveLength(0);
        expect(container.querySelectorAll('.report-list-item')).toHaveLength(reports.length);
    });

    test('onReportClicked should execute on click', () => {
        const reports = flattenBrowseDataTreeResponse(exampleData, urlMapper).slice(0, 1);
        const onReportClicked = jest.fn();
        const { container } = render(
            <ReportList loading={false} reports={reports} onReportClicked={onReportClicked} />
        );
        fireEvent.click(container.querySelector('.report-list-item'));
        expect(onReportClicked).toHaveBeenCalledTimes(1);
    });
});

describe('<ReportListItem />', () => {
    test('ReportListItem renders', () => {
        const report = flattenBrowseDataTreeResponse(exampleData, urlMapper)[1];
        const onClick = jest.fn();
        const { container } = render(<ReportListItem report={report} onClick={onClick} />);
        expect(container.querySelectorAll(createdBySelector)).toHaveLength(1);
        expect(container.textContent).toContain(report.createdBy);
        expect(container.textContent).toContain(report.name);
        // jsdom resolves the hash-only href against the test page's URL
        const pageUrl = 'http://localhost/labkey/DefaultTestContainer/samplemanager-app.view';
        const expectedHref = `${pageUrl}#${report.appUrl.toString()}`;
        expect(container.querySelector('a')).toHaveProperty('href', expectedHref);
    });

    test('ReportListItem does not render non-existent createdBy', () => {
        const reports = flattenBrowseDataTreeResponse(exampleData, urlMapper);
        const report = reports[1];
        report.createdBy = undefined;
        const { container } = render(<ReportListItem report={report} onClick={noop} />);
        expect(container.querySelectorAll(createdBySelector)).toHaveLength(0);
    });

    test('ReportListItem calls onClick when clicked', () => {
        const report = flattenBrowseDataTreeResponse(exampleData, urlMapper)[0];
        const onClick = jest.fn();
        const { container } = render(<ReportListItem report={report} onClick={onClick} />);
        fireEvent.click(container.querySelector('.report-list-item'));
        expect(onClick).toHaveBeenCalledTimes(1);
        // Test that we pass the report to onClick. If this test fails that means we'll need to fix any callbacks that
        // expect a report to be passed to the callback.
        expect(onClick.mock.calls[0][0]).toBe(report);
    });
});

describe('<ReportItemModal />', () => {
    test('ReportItemModal renders', () => {
        // Arrange
        const report = flattenBrowseDataTreeResponse(exampleData, urlMapper)[0];
        const onClose = jest.fn();

        // Act
        render(<ReportItemModal report={report} onClose={onClose} />);

        // Assert
        // Verify modal displays properly (Modal uses a portal, so use document.querySelector)
        expect(document.querySelector('.modal-title').textContent).toEqual(report.name);

        // Verify report items are listed
        const reportItems = document.querySelectorAll('.report-item__metadata-item span');
        expect(reportItems.length).toEqual(3);
        expect(reportItems[0].textContent).toEqual(report.createdBy);
        expect(reportItems[1].textContent).toEqual(report.type);
        expect(reportItems[2].textContent).toEqual(report.description);
    });
});
