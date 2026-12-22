/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';
import { CommentTextArea } from './CommentTextArea';

describe('CommentTextArea', () => {
    test('not required', () => {
        render(<CommentTextArea actionName="Action" onChange={jest.fn()} />);
        expect(document.querySelector('textarea').getAttribute('placeholder')).toBe('Enter reason (optional)');
        expect(document.querySelector('label').textContent).toBe('Reason for Action');
    });

    test('not required, disabled', () => {
        render(<CommentTextArea actionName="Action" containerClassName="my-spacing" disabled onChange={jest.fn()} />);
        expect(document.querySelector('textarea').getAttribute('placeholder')).toBe('Enter reason (optional)');
        expect(document.querySelector('textarea').getAttribute('disabled')).toBe('');
        expect(document.querySelector('label').textContent).toBe('Reason for Action');
        expect(document.querySelector('.my-spacing')).not.toBeNull();
    });

    test('is required', () => {
        render(<CommentTextArea actionName="Action" onChange={jest.fn()} requiresUserComment />);
        expect(document.querySelector('textarea').getAttribute('placeholder')).toBe('Enter reason (required)');
        expect(document.querySelector('label').textContent).toBe('Reason for Action *');
    });

    test('inline', () => {
        render(<CommentTextArea actionName="Update" inline onChange={jest.fn()} />);
        expect(document.querySelector('label').getAttribute('class')).toContain('inline-comment-label');
        expect(document.querySelector('textarea').getAttribute('rows')).toBe('1');
    });

    test('pass-through props', () => {
        render(<CommentTextArea actionName="Update" maxLength={41} onChange={jest.fn()} value="initial" />);
        const textarea = document.querySelector('textarea');
        expect(textarea.getAttribute('maxLength')).toBe('42');
        expect(textarea.value).toBe('initial');
    });
});
