/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';

import { PageDetailHeader } from './PageDetailHeader';

describe('PageDetailHeader', () => {
    test('default props', () => {
        const { container } = render(<PageDetailHeader iconSrc="default" title="Title" />);
        expect(container).toMatchSnapshot();
    });

    test('with additional props', () => {
        const { container } = render(
            <PageDetailHeader
                description="Description"
                iconDir="iconDir"
                iconSrc="iconSrc"
                leftColumns={5}
                subTitle="Subtitle"
                title="Title"
            >
                <div>Something off to the right</div>
            </PageDetailHeader>
        );
        expect(container).toMatchSnapshot();
    });

    test('prefer iconUrl', () => {
        render(<PageDetailHeader iconDir="iconDir" iconSrc="iconSrc" iconUrl="iconUrl" title="Title" />);
        expect(document.querySelector('img').getAttribute('src')).toBe('iconUrl');
    });

    test('without icon', () => {
        const { container } = render(<PageDetailHeader title="Title" />);
        expect(container).toMatchSnapshot();
    });
});
