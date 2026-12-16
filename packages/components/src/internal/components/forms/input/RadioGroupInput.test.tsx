/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';

import { render, screen } from '@testing-library/react';

import { RadioGroupInput, RadioGroupOption } from './RadioGroupInput';

describe('RadioGroupInput', () => {
    function validateOptionDisplay(
        element: HTMLElement,
        option: RadioGroupOption,
        selected: boolean,
        hidden?: boolean,
        showDescription = false
    ) {
        if (hidden) {
            expect(element.textContent).toBe('');
        } else {
            expect(element.textContent).toContain(option.label);
        }
        const input = element.querySelector('input');
        expect(input.getAttribute('value')).toBe(option.value);
        expect(input.hasAttribute('checked')).toBe(selected);
        expect(input.hasAttribute('disabled')).toBe(option.disabled === true);
        if (showDescription) {
            expect(element.querySelectorAll('.label-help-target')).toHaveLength(0);
            expect(element.querySelectorAll('.radioinput-description')).toHaveLength(
                !hidden && option.description ? 1 : 0
            );
        } else {
            expect(element.querySelectorAll('.label-help-target')).toHaveLength(!hidden && option.description ? 1 : 0);
            expect(element.querySelectorAll('.radioinput-description')).toHaveLength(0);
        }
    }

    test('no options', () => {
        render(<RadioGroupInput formsy={false} options={undefined} name="testRadio" />);
        expect(document.querySelectorAll('.radio-input-wrapper')).toHaveLength(0);
        expect(document.querySelectorAll('input')).toHaveLength(0);
    });

    test('one option', () => {
        const option = {
            value: 'only',
            label: 'only me',
            description: "It's only me here",
        };
        render(<RadioGroupInput formsy={false} options={[option]} name="testRadio" />);
        const divs = document.querySelectorAll('.radio-input-wrapper');
        expect(divs).toHaveLength(1);
        validateOptionDisplay(divs[0], option, true, true);
    });

    test('with options', () => {
        const options = [
            {
                value: 'one',
                label: 'one label',
                description: 'describe one',
            },
            {
                value: 'two',
                label: 'two label',
                description: <span className="two-description">Two description</span>,
                selected: true,
            },
            {
                value: 'three',
                label: 'three label',
                disabled: true,
            },
        ];

        render(<RadioGroupInput formsy={false} options={options} name="testRadio" />);
        const divs = document.querySelectorAll('.radio-input-wrapper');
        expect(divs).toHaveLength(3);
        validateOptionDisplay(divs[0], options[0], false, false);
        validateOptionDisplay(divs[1], options[1], true, false);
        validateOptionDisplay(divs[2], options[2], false, false);
    });

    test('showDescriptions', () => {
        const options = [
            {
                value: 'one',
                label: 'one label',
                description: 'describe one',
            },
            {
                value: 'two',
                label: 'two label',
                description: <span className="two-description">Two description</span>,
                selected: true,
            },
            {
                value: 'three',
                label: 'three label',
            },
        ];

        render(<RadioGroupInput formsy={false} options={options} name="testRadio" showDescriptions />);
        const divs = document.querySelectorAll('.radio-input-wrapper');
        expect(divs).toHaveLength(3);
        validateOptionDisplay(divs[0], options[0], false, false, true);
        validateOptionDisplay(divs[1], options[1], true, false, true);
        validateOptionDisplay(divs[2], options[2], false, false, true);
    });

    test('radios are named by their visible label', () => {
        const options = [
            { value: 'AminoAcid', label: 'Protein' },
            { value: 'Nucleotide', label: 'Nucleotide sequence' },
        ];
        render(<RadioGroupInput formsy={false} name="testRadio" options={options} />);
        expect(screen.getByRole('radio', { name: 'Protein' })).toHaveAttribute('value', 'AminoAcid');
        expect(screen.getByRole('radio', { name: 'Nucleotide sequence' })).toHaveAttribute('value', 'Nucleotide');
        expect(screen.queryByRole('radio', { name: 'AminoAcid' })).toBeNull();
    });

    test('inline descriptions describe their radios', () => {
        const options = [
            { value: 'AminoAcid', label: 'Protein', description: 'Amino acid sequence' },
            { value: 'Nucleotide', label: 'Nucleotide', description: 'Coding DNA, if available' },
        ];
        render(<RadioGroupInput formsy={false} name="testRadio" options={options} showDescriptions />);
        expect(screen.getByRole('radio', { name: 'Protein' })).toHaveAccessibleDescription('Amino acid sequence');
        expect(screen.getByRole('radio', { name: 'Nucleotide' })).toHaveAccessibleDescription(
            'Coding DNA, if available'
        );
    });

    test('help tip descriptions are not linked', () => {
        const options = [
            { value: 'AminoAcid', label: 'Protein', description: 'Amino acid sequence' },
            { value: 'Nucleotide', label: 'Nucleotide' },
        ];
        render(<RadioGroupInput formsy={false} name="testRadio" options={options} />);
        screen.getAllByRole('radio').forEach(radio => expect(radio).not.toHaveAttribute('aria-describedby'));
    });
});
