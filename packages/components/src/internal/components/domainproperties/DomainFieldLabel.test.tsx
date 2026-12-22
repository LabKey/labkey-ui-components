/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';

import { DomainFieldLabel } from './DomainFieldLabel';

describe('<DomainFieldLabel/>', () => {
    test('label only', () => {
        const component = <DomainFieldLabel label="Field Label" />;

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('label and required', () => {
        const component = <DomainFieldLabel label="Field Label" required />;

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('label and helpTip', () => {
        const component = <DomainFieldLabel helpTipBody="Help tip body" label="Field Label" />;

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });

    test('label, required, and helpTip', () => {
        const component = <DomainFieldLabel helpTipBody="Help tip body" label="Field Label" required />;

        const { container } = render(component);
        expect(container).toMatchSnapshot();
    });
});
