/*
 * Copyright (c) 2025-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { initOptions, SelectInputImpl, SelectInputImplProps } from './SelectInput';

describe('SelectInput', () => {
    function defaultProps(): SelectInputImplProps {
        return {
            errorMessage: undefined,
            errorMessages: undefined,
            formsy: true,
            hasValue: true,
            isFormDisabled: false,
            isFormSubmitted: false,
            isPristine: true,
            isRequired: false,
            isValid: true,
            isValidValue: jest.fn(),
            name: 'select-input-field',
            resetValue: jest.fn(),
            setValue: jest.fn(),
            setValidations: jest.fn(),
            showError: false,
            showRequired: false,
        };
    }

    test('Should apply css classes', () => {
        const containerCls = 'container-class-test';
        const inputCls = 'input-class-test';

        render(<SelectInputImpl {...defaultProps()} containerClass={containerCls} inputClass={inputCls} />);
        expect(document.querySelectorAll('.' + containerCls)).toHaveLength(1);
        expect(document.querySelectorAll('.' + inputCls)).toHaveLength(1);
    });

    // TODO convert those 2 tests?
    // test('Should saveOnBlur - creatable', async () => {
    //     const expectedInputValue = 'Hello';
    //     const selectProps = getDefaultProps();
    //
    //     const component = mount<SelectInputImpl>(<SelectInputImpl {...selectProps} allowCreate saveOnBlur />);
    //     setSelectInputText(component, expectedInputValue, true);
    //     await waitForLifecycle(component);
    //
    //     expect(selectProps.setValue).toHaveBeenCalledTimes(1);
    //     expect(component.state().selectedOptions).toHaveProperty('value', expectedInputValue);
    // });
    //
    // test('Should saveOnBlur - async', async () => {
    //     const selectProps = getDefaultProps();
    //     const filterOption = jest.fn((option, rawValue: string) => option.label === rawValue);
    //     const loadOptions = jest.fn().mockResolvedValue([
    //         { value: 'one', label: 'One' },
    //         { value: 'two', label: 'Two' },
    //     ]);
    //
    //     const component = render<SelectInputImpl>(
    //         <SelectInputImpl
    //             {...selectProps}
    //             filterOption={filterOption}
    //             loadOptions={loadOptions}
    //             multiple
    //             saveOnBlur
    //         />
    //     );
    //     setSelectInputText(component, 'Two');
    //     await waitForLifecycle(component);
    //     blurSelectInputInput(component);
    //
    //     expect(selectProps.setValue).toHaveBeenCalledTimes(1);
    //     expect(component.state().selectedOptions).toHaveLength(1);
    //     expect(component.state().selectedOptions[0].value).toEqual('two');
    // });

    function validateFieldLabel(labelText?: string): void {
        if (labelText !== undefined) {
            expect(document.querySelector('.control-label')).toHaveTextContent(labelText);
        } else {
            expect(document.querySelectorAll('.control-label')).toHaveLength(0);
        }
    }

    describe('renderFieldLabel', () => {
        const defaultLabel = 'Jest Label Test';
        const customLabel = 'Jest Custom Label Test';

        test('renderFieldLabel', () => {
            render(<SelectInputImpl {...defaultProps()} label={defaultLabel} showLabel />);
            validateFieldLabel(defaultLabel);
        });
        test('renderFieldLabel, customLabel', () => {
            render(
                <SelectInputImpl
                    {...defaultProps()}
                    label={defaultLabel}
                    renderFieldLabel={() => <div>{customLabel}</div>}
                    showLabel
                />
            );
            validateFieldLabel(customLabel);
        });

        test('renderFieldLabel, required', () => {
            render(<SelectInputImpl {...defaultProps()} label={defaultLabel} required showLabel />);
            validateFieldLabel(defaultLabel + ' *');
        });

        test('renderFieldLabel, showLabel=false', () => {
            render(<SelectInputImpl {...defaultProps()} label={defaultLabel} required showLabel={false} />);
            validateFieldLabel();
        });
    });

    describe('cacheKey', () => {
        test('reloads async options when changed', async () => {
            const loadOptions = jest.fn().mockResolvedValue([]);
            const props = defaultProps();

            const { rerender } = render(<SelectInputImpl {...props} cacheKey={0} loadOptions={loadOptions} />);
            await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(1));

            // Re-rendering with an unchanged cacheKey should not reload options
            rerender(<SelectInputImpl {...props} cacheKey={0} loadOptions={loadOptions} />);
            expect(loadOptions).toHaveBeenCalledTimes(1);

            // Changing the cacheKey remounts the underlying async select, reloading the default options
            rerender(<SelectInputImpl {...props} cacheKey={1} loadOptions={loadOptions} />);
            await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(2));
        });

        test('ignored for non-async configurations', () => {
            const props = defaultProps();

            const { rerender } = render(<SelectInputImpl {...props} cacheKey={0} options={[]} />);
            rerender(<SelectInputImpl {...props} cacheKey={1} options={[]} />);

            expect(document.querySelectorAll('.select-input')).toHaveLength(1);
        });
    });

    describe('maxSelection', () => {
        const options = [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
            { label: 'C', value: 'c' },
        ];

        async function openMenu(value: string[], maxSelectionMessage?: string): Promise<void> {
            render(
                <SelectInputImpl
                    {...defaultProps()}
                    maxSelection={2}
                    maxSelectionMessage={maxSelectionMessage}
                    multiple
                    options={options}
                    value={value}
                />
            );
            await userEvent.click(document.querySelector('.select-input__control'));
        }

        test('below the max', async () => {
            await openMenu(['a']);
            // the selected option isn't listed
            expect(document.querySelectorAll('.select-input__option')).toHaveLength(2);
            expect(document.querySelector('input.select-input__input')).not.toBeNull();
        });

        test.each([
            ['custom message', 'Two only.', 'Two only.'],
            ['default message', undefined, 'At most 2 values can be selected.'],
        ])('at the max, %s', async (_, maxSelectionMessage, expected) => {
            await openMenu(['a', 'b'], maxSelectionMessage);
            expect(document.querySelectorAll('.select-input__option')).toHaveLength(0);
            expect(document.querySelector('.select-input__menu-notice--no-options').textContent).toBe(expected);
            // not searchable, so there's no text input to type into
            expect(document.querySelector('input.select-input__input')).toBeNull();
            // removal still works
            expect(document.querySelectorAll('.select-input__multi-value__remove')).toHaveLength(2);
        });
    });

    describe('initOptions', () => {
        test('empty values', () => {
            expect(initOptions({ value: undefined })).toBeUndefined();
            expect(initOptions({ value: null })).toBeUndefined();
            expect(initOptions({ value: '' })).toBeUndefined();
            expect(initOptions({ value: [] })).toHaveLength(0);
        });
        test('primitive values', () => {
            expect(initOptions({ value: 5 })).toEqual({ label: 5, value: 5 });
            expect(initOptions({ value: 'word' })).toEqual({ label: 'word', value: 'word' });
            expect(initOptions({ value: [5, 'word'] })).toEqual([
                { label: 5, value: 5 },
                { label: 'word', value: 'word' },
            ]);

            // labelKey / valueKey
            expect(initOptions({ labelKey: 'display', value: 5, valueKey: 'key' })).toEqual({ display: 5, key: 5 });
            expect(initOptions({ labelKey: 'display', value: 'word', valueKey: 'key' })).toEqual({
                display: 'word',
                key: 'word',
            });
        });
        test('options', () => {
            const option1 = { label: 'Five', value: 5 };
            const option2 = { label: 'Word', value: 'word' };
            const options = [option1, option2];

            expect(initOptions({ options, value: 5 })).toEqual(option1);
            expect(initOptions({ options, value: 'word' })).toEqual(option2);
            expect(initOptions({ options, value: 99 })).toEqual({ label: 99, value: 99 });

            // labelKey / valueKey
            const option3 = { name: 'Jackie Robinson', number: 42 };
            const option4 = { name: 'Ken Griffey Jr', number: 24 };
            const customOptions = [option3, option4];
            expect(initOptions({ labelKey: 'name', options: customOptions, value: 42, valueKey: 'number' })).toEqual(
                option3
            );
            expect(initOptions({ labelKey: 'name', options: customOptions, value: 99, valueKey: 'number' })).toEqual({
                name: 99,
                number: 99,
            });
        });

        test('grouped options', () => {
            const options = [
                {
                    label: 'Project Groups',
                    options: [
                        { label: 'group1', value: 1008 },
                        { label: 'groupLimitedPerm', value: 1017 },
                    ],
                },
                {
                    label: 'Users',
                    options: [
                        { label: 'editorjob', value: 1016 },
                        { label: 'readerjob', value: 1015 },
                        { label: 'user1', value: 1006 },
                    ],
                },
            ];

            expect(initOptions({ options, value: 1008 })).toEqual({ label: 'group1', value: 1008 });
            expect(initOptions({ options, value: 1015 })).toEqual({ label: 'readerjob', value: 1015 });
            expect(initOptions({ options, value: 99 })).toEqual({ label: 99, value: 99 });
            expect(initOptions({ options, value: 1008, labelKey: 'name' })).toEqual({ label: 'group1', value: 1008 });
        });
    });
});
