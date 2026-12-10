/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { fireEvent, render } from '@testing-library/react';

import { FileAttachmentArea } from './FileAttachmentArea';

describe('FileAttachmentArea', () => {
    const dropFile = (): void => {
        fireEvent.drop(document.querySelector('.file-upload__container label'), {
            dataTransfer: { files: [new File(['x'], 'a.txt')] },
        });
    };

    test('enabled', () => {
        const onAttach = jest.fn();
        render(<FileAttachmentArea onAttach={onAttach} />);
        const container = document.querySelector('.file-upload__container');
        expect(container).not.toHaveClass('file-upload__container--disabled');
        expect(container.querySelector('label')).toHaveTextContent('Select file or drag and drop here');
        expect(container.querySelector('input')).toBeEnabled();

        dropFile();
        expect(onAttach).toHaveBeenCalledTimes(1);
    });

    test('disabled', () => {
        const onAttach = jest.fn();
        render(<FileAttachmentArea disabledMessage="At most 10 files can be attached" onAttach={onAttach} />);
        const container = document.querySelector('.file-upload__container');
        expect(container).toHaveClass('file-upload__container--disabled');
        expect(container.querySelector('label')).toHaveTextContent('At most 10 files can be attached');
        expect(container.querySelector('input')).toBeDisabled();

        dropFile();
        expect(onAttach).not.toHaveBeenCalled();
    });
});
