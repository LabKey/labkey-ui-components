/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';
import { fromJS } from 'immutable';

import { EntityDetailsForm } from './EntityDetailsForm';
import { IEntityDetails } from './models';

describe('<EntityDetailsForm/>', () => {
    test('default properties', () => {
        const component = <EntityDetailsForm noun="Entity" onFormChange={jest.fn()} />;

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('nameExpression properties', () => {
        const component = (
            <EntityDetailsForm
                nameExpressionInfoUrl="www.labkey.org"
                nameExpressionPlaceholder="Enter a name expression"
                noun="Entity"
                onFormChange={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('initial data', () => {
        const component = (
            <EntityDetailsForm
                data={fromJS({
                    rowId: 1,
                    name: 'Test Entity Name',
                    description: 'Test Entity Description',
                    nameExpression: 'Test Name Expression',
                })}
                noun="Entity"
                onFormChange={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('with formValues', () => {
        const component = (
            <EntityDetailsForm
                formValues={
                    {
                        'entity-name': 'Test Entity Name',
                        'entity-description': 'Test Entity Description',
                        'entity-nameExpression': 'Test Name Expression',
                    } as IEntityDetails
                }
                noun="Entity"
                onFormChange={jest.fn()}
            />
        );

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('with previewName', () => {
        const onNameFieldHover = jest.fn();

        const component = (
            <EntityDetailsForm
                data={fromJS({
                    rowId: 1,
                    name: 'Test Entity Name',
                    description: 'Test Entity Description',
                    nameExpression: 'Test Name Expression',
                })}
                noun="Entity"
                onFormChange={jest.fn()}
                onNameFieldHover={onNameFieldHover}
                previewName="abc"
                showPreviewName
            />
        );

        const { container } = render(component);

        expect(document.querySelectorAll('.name-expression-label-div span.domain-no-wrap')).toHaveLength(1);

        expect(container).toMatchSnapshot();
    });
});
