/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, {
    Component,
    CSSProperties,
    FC,
    FocusEvent,
    KeyboardEvent,
    ReactNode,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import ReactSelect, { components, MenuListProps, SelectInstance } from 'react-select';
import AsyncSelect from 'react-select/async';
import AsyncCreatableSelect from 'react-select/async-creatable';
import CreatableSelect from 'react-select/creatable';
import classNames from 'classnames';
import { Utils } from '@labkey/api';

import { FieldLabel } from '../FieldLabel';
import { FormsyInjectedProps, withFormsy } from '../formsy';
import {
    DELIMITER,
    INPUT_CONTAINER_CLASS_NAME,
    INPUT_LABEL_CLASS_NAME,
    INPUT_WRAPPER_CLASS_NAME,
    MIXED_VALUE_DISPLAY,
} from '../constants';
import { QueryColumn } from '../../../../public/QueryColumn';
import { generateId, joinMultiValueForExport } from '../../../util/utils';
import { naturalSortByProperty } from '../../../../public/sort';
import { RequiredSymbol } from './RequiredSymbol';

const WARN_COLOR = '#8A6D3B';
const WARN_BG_COLOR = '#FCF8E3';

const _customStyles = {
    control: (styles, props) => {
        if (props.isDisabled) {
            return { ...styles, backgroundColor: '#EEE', borderColor: '#CCC' };
        }
        return styles;
    },
    // ReactSelect v1 had a zIndex value of "1000" where as ReactSelect v4.3.1 has a value of "2"
    // which results in layout conflicts in our apps. This reverts to the v1 value.
    menu: provided => ({ ...provided, zIndex: 1000 }),
    menuPortal: provided => ({ ...provided, zIndex: 9999 }), // Issue 45958 Safari scrollbar renders over menu
    multiValue: (styles, state) => {
        let backgroundColor: string;
        if (state.isDisabled) {
            backgroundColor = '#E1E1E1';
        } else if (state.data?.notFound) {
            backgroundColor = WARN_BG_COLOR;
        } else {
            backgroundColor = '#F1F9FC';
        }

        return { ...styles, backgroundColor };
    },
    multiValueLabel: (styles, state) => {
        let color: string;
        if (state.isDisabled) {
            color = '#555';
        } else if (state.data?.notFound) {
            color = WARN_COLOR;
        } else {
            color = '#0B73B7';
        }

        return { ...styles, color };
    },
    multiValueRemove: (styles, state) => {
        const style: CSSProperties = {};

        if (state.isDisabled) {
            // Don't display the remove symbol for each option when the select is disabled.
            style.display = 'none';
        } else if (state.data?.notFound) {
            style.color = WARN_COLOR;
            style[':hover'] = { backgroundColor: WARN_COLOR, color: WARN_BG_COLOR };
        } else {
            style.color = '#0B73B7';
            style[':hover'] = { backgroundColor: '#2679AD', color: '#FFF' };
        }

        return { ...styles, ...style };
    },
    placeholder: (styles, props) => {
        if (props.isDisabled) {
            return { ...styles, color: '#8E8E8E' };
        }
        return { ...styles, color: '#767676' };
    },
};

const _customTheme = theme => ({
    ...theme,
    colors: {
        ...theme.colors,
        danger: '#D9534F',
        primary: '#2980B9',
        primary75: '#009BF9',
        primary50: '#F1F9FC',
        primary25: 'rgba(41, 128, 185, 0.1)',
    },
});

// Allows users to declare custom option rendering components without needing to redefine the base custom component
// wrapper. This is taken from the guide at https://react-select.com/styles#cx-and-custom-components.
const CustomOption = props => {
    const { className, cx, children, getStyles, innerProps, innerRef, isDisabled, isFocused, isSelected } = props;

    return (
        <div
            className={cx(
                {
                    option: true,
                    'option--is-disabled': isDisabled,
                    'option--is-focused': isFocused,
                    'option--is-selected': isSelected,
                },
                className
            )}
            ref={innerRef}
            style={getStyles('option', props)}
            {...innerProps}
        >
            {children}
        </div>
    );
};

interface MenuListWithFooterProps extends MenuListProps {
    footer: ReactNode;
}

// ReactSelect's <MenuPlacer/> computes a "maxHeight" for the menu by measuring the rendered menu element (which
// includes our footer); however, it only applies that value to the scrollable menu list. Anything rendered alongside
// the list, such as our footer, is additive which causes the menu to extend past the space that was budgeted for it
// (e.g., off the bottom of the viewport). Here we measure the footer and subtract its height from the "maxHeight"
// given to the list so the menu, as a whole, honors the computed budget.
const MenuListWithFooter: FC<MenuListWithFooterProps> = ({ footer, ...menuListProps }) => {
    const footerRef = useRef<HTMLDivElement>(null);
    const [footerHeight, setFooterHeight] = useState<number>(0);

    useLayoutEffect(() => {
        const el = footerRef.current;
        if (!el) return undefined;

        const measure = (): void => setFooterHeight(el.getBoundingClientRect().height);
        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(el);

        return () => observer.disconnect();
    }, []);

    return (
        <>
            <components.MenuList {...menuListProps} maxHeight={Math.max(menuListProps.maxHeight - footerHeight, 0)}>
                {menuListProps.children}
            </components.MenuList>
            <div className="select-input__menu-footer" ref={footerRef}>
                {footer}
            </div>
        </>
    );
};
MenuListWithFooter.displayName = 'MenuListWithFooter';

// Molded from @types/react-select/src/filter.d.ts
export interface SelectInputOption extends Record<string, any> {
    data?: any;
    label?: string;
    notFound?: boolean;
    options?: SelectInputOption[];
    value?: any;
}

export type SelectInputChange = (
    name: string,
    value: any,
    selectedOptions: SelectInputOption | SelectInputOption[],
    props: Partial<SelectInputProps>
) => void;

export type SelectInputOnFocus = (event: FocusEvent<HTMLElement>, select: SelectInstance) => void;
export type SelectInputOnKeyDown = (event: KeyboardEvent<HTMLElement>, select: SelectInstance) => void;

// Copied from @types/react-select/src/Select.d.ts
export type FilterOption = ((option: SelectInputOption, rawInput: string) => boolean) | null;

function initOptionFromPrimitive(value: number | string, props: SelectInputProps): SelectInputOption {
    const { labelKey = 'label', options, valueKey = 'value' } = props;
    const result = options?.find(o => o[valueKey] === value);
    if (result) return result;

    // if there are grouped options
    if (options?.[0]?.options?.length > 0) {
        let subResult;
        options.forEach(optionGroup => {
            if (subResult) return;
            subResult = optionGroup?.options?.find(o => o[valueKey] === value);
        });

        if (subResult) return subResult;
    }

    return { [labelKey]: value, [valueKey]: value };
}

// Used to initialize the selected options in `state` when `autoValue` is enabled.
// This will accept a primitive value (e.g., 5) and resolve it to an option (e.g., { label: 'Awesome', value: 5 })
// if the option is available. Supports mapping single or multiple values.
export function initOptions(props: SelectInputProps): SelectInputOption | SelectInputOption[] {
    const { value, options } = props;
    let selectedOptions;

    const allowBlank = options?.find(option => option.value === '');

    if (value !== undefined && value !== null && (value !== '' || !!allowBlank)) {
        if (Array.isArray(value)) {
            selectedOptions = [];
            value.forEach(v => {
                if (v !== undefined && v !== null) {
                    if (typeof v === 'string' || typeof v === 'number') {
                        selectedOptions.push(initOptionFromPrimitive(v, props));
                    } else {
                        selectedOptions.push(v);
                    }
                }
            });
        } else if (typeof value === 'string' || typeof value === 'number') {
            selectedOptions = initOptionFromPrimitive(value, props);
        } else {
            selectedOptions = value;
        }
    }

    return selectedOptions;
}

const nullComponent: FC = () => null;
const noOptions = (): boolean => false;

export interface SelectInputProps {
    addLabelAsterisk?: boolean;
    allowCreate?: boolean;
    allowDisable?: boolean;
    autoFocus?: boolean;
    autoValue?: boolean;
    backspaceRemovesValue?: boolean;
    /**
     * When the value of this prop changes, the underlying asynchronous React Select is remounted, clearing
     * its cached options and reloading the default options. Use this to invalidate previously loaded options
     * when the option set is known to have changed (e.g., a new option was created). Only applies to
     * asynchronous configurations (i.e., when "loadOptions" is provided).
     */
    cacheKey?: number | string;
    cacheOptions?: boolean;
    clearable?: boolean;
    clearCacheOnChange?: boolean;
    closeMenuOnSelect?: boolean;
    containerClass?: string;
    customStyles?: Record<string, any>;
    customTheme?: (theme) => Record<string, any>;
    defaultInputValue?: string;
    defaultOptions?: boolean | readonly any[];
    delimiter?: string;
    description?: string;
    disabled?: boolean;
    disableInput?: boolean;
    filterOption?: FilterOption;
    formatCreateLabel?: (inputValue: string) => ReactNode;
    formatGroupLabel?: (data: any) => ReactNode;
    formsy?: boolean;
    hasMixedValue?: boolean;
    help?: ReactNode;
    helpTipRenderer?: string;
    hideSelectedOptions?: boolean;
    id?: any;
    initiallyDisabled?: boolean;
    inputClass?: string;
    inputId?: string;
    isLoading?: boolean;
    isValidNewOption?: (inputValue: string) => boolean;
    label?: ReactNode;
    labelClass?: string;
    labelKey?: string;
    loadOptions?: (input: string) => Promise<SelectInputOption[]>;
    /** For a multi-select: once this many values are selected, typing and adding stop; removal still works. */
    maxSelection?: number;
    /** The menu text shown once maxSelection is reached. */
    maxSelectionMessage?: ReactNode;
    menuFooter?: ReactNode;
    menuPlacement?: string;
    menuPosition?: string;
    multiple?: boolean;
    name?: string;
    noResultsText?: ReactNode;
    onBlur?: (event: FocusEvent<HTMLElement>) => void;
    // TODO: this is getting confused with formsy on change, need to separate
    onChange?: SelectInputChange;
    onFocus?: SelectInputOnFocus;
    onKeyDown?: SelectInputOnKeyDown;
    onToggleDisable?: (disabled: boolean) => void;
    openMenuOnClick?: boolean;
    openMenuOnFocus?: boolean;
    optionRenderer?: any;
    options?: any[];
    placeholder?: ReactNode;
    renderFieldLabel?: (queryColumn: QueryColumn, label?: string, description?: string) => ReactNode;
    required?: boolean;
    resolveFormValue?: (selectedOptions: SelectInputOption | SelectInputOption[]) => any;
    saveOnBlur?: boolean;
    selectedOptions?: any;
    showDropdownIndicator?: boolean;
    showDropdownMenu?: boolean;
    showIndicatorSeparator?: boolean;
    showLabel?: boolean;
    skipJoinValues?: boolean;
    sortValues?: boolean;
    tabSelectsValue?: boolean;
    toggleDisabledTooltip?: string;
    value?: any;
    valueKey?: string;
    valueRenderer?: any;
    warning?: ReactNode;
}

export type SelectInputImplProps = FormsyInjectedProps<any> & SelectInputProps;

interface State {
    // This state property is used in conjunction with the prop "clearCacheOnChange", which when true,
    // is intended to clear the underlying asynchronous React Select's cache.
    // See https://github.com/JedWatson/react-select/issues/1879
    asyncKey: number;
    initialLoad: boolean;
    isDisabled: boolean;
    menuShouldScrollIntoView: boolean;
    originalOptions: SelectInputOption | SelectInputOption[];
    selectedOptions: SelectInputOption | SelectInputOption[];
}

// Implementation exported only for tests
export class SelectInputImpl extends Component<SelectInputImplProps, State> {
    static defaultProps = {
        allowCreate: false,
        allowDisable: false,
        hasMixedValue: false,
        autoValue: true,
        clearable: true,
        clearCacheOnChange: false,
        closeMenuOnSelect: true,
        containerClass: INPUT_CONTAINER_CLASS_NAME,
        defaultOptions: true,
        delimiter: DELIMITER,
        hideSelectedOptions: false,
        initiallyDisabled: false,
        inputClass: INPUT_WRAPPER_CLASS_NAME,
        labelClass: INPUT_LABEL_CLASS_NAME,
        menuPlacement: 'auto',
        // Default to 'fixed' because 'absolute' causes issues in several scenarios (Modals, EditableGrid) but it's too
        // difficult to manually set it to fixed in all of these situations (e.g., we don't always know we're in a modal)
        menuPosition: 'fixed',
        openMenuOnFocus: false,
        saveOnBlur: false,
        showDropdownIndicator: true,
        showDropdownMenu: true,
        showIndicatorSeparator: true,
        tabSelectsValue: false, // Issue 52310
        valueKey: 'value',
        sortValues: false,
    };

    private readonly _id: string;
    private _isMounted: boolean;
    private _defaultValueLoaded = false;
    private CHANGE_LOCK = false;
    private reactSelect: React.RefObject<SelectInstance>;

    constructor(props: SelectInputImplProps) {
        super(props);

        this._id = generateId('selectinput-');
        const selectedOptions = props.autoValue === true ? initOptions(props) : undefined;

        this.state = {
            asyncKey: 0,
            initialLoad: true,
            isDisabled: !!props.initiallyDisabled,
            menuShouldScrollIntoView: false,
            originalOptions: selectedOptions,
            selectedOptions,
        };

        this.reactSelect = React.createRef();
    }

    componentDidMount(): void {
        this._isMounted = true;
    }

    componentDidUpdate(prevProps: SelectInputImplProps): void {
        if (!this.CHANGE_LOCK && this.props.autoValue && !this.isAsync() && prevProps.value !== this.props.value) {
            // If "autoValue" is enabled and the value has changed for a non-async configuration, then we need
            // to reinitialize "selectedOptions" from the latest props. The async case is handled in this.loadOptions().
            const selectedOptions = initOptions(this.props);
            this.setState({ originalOptions: selectedOptions, selectedOptions });
        }

        if (this.isAsync() && prevProps.cacheKey !== this.props.cacheKey) {
            this.setState(state => ({ asyncKey: state.asyncKey + 1 }));
        }

        // GH Issue 1583: A disabled react-select renders a non-focusable dummy input, so an initial "autoFocus" is dropped while the control
        // is disabled (e.g. QuerySelect disables during preload).
        if (this.props.autoFocus && prevProps.disabled && !this.props.disabled) {
            this.reactSelect.current?.focus();
        }

        this.CHANGE_LOCK = false;
    }

    componentWillUnmount(): void {
        this._isMounted = false;
    }

    onToggleChange = (): void => {
        this.setState(
            state => ({
                isDisabled: !state.isDisabled,
                selectedOptions: state.isDisabled ? state.selectedOptions : state.originalOptions,
            }),
            () => {
                this.props.onToggleDisable?.(this.state.isDisabled);
            }
        );
    };

    getId = (): string => {
        return this.props.id ?? this._id;
    };

    handleBlur = (event: FocusEvent<HTMLElement>): void => {
        const { onBlur, saveOnBlur } = this.props;

        // Issue 33774: fields should be able to preserve input onBlur
        if (saveOnBlur) {
            const select = this.reactSelect.current;

            if (select?.selectOption && select.state?.focusedOption) {
                select.selectOption(select.state.focusedOption);
            }
        }

        onBlur?.(event);
    };

    handleChange = (selectedOptions: any, context?: any): void => {
        const { clearCacheOnChange, closeMenuOnSelect, multiple, name, onChange, openMenuOnFocus } = this.props;

        this.CHANGE_LOCK = true;

        if (clearCacheOnChange && this.isAsync()) {
            this.setState(state => ({ asyncKey: state.asyncKey + 1 }));
        }

        const formValue = this._setOptionsAndValue(selectedOptions);

        onChange?.(name, formValue, selectedOptions, this.props);

        // ReactSelect does not currently support (or it is just broken) the configuration of:
        // openMenuOnFocus={true}, closeMenuOnSelect={true} and isMulti={true}
        // The menu remains open due to focus. This does not occur when isMulti={false}.
        // Here we do a deferred call to the internal onMenuClose().
        if (openMenuOnFocus && closeMenuOnSelect && multiple && context?.action === 'select-option') {
            setTimeout(() => {
                if (this._isMounted) {
                    this.reactSelect.current.onMenuClose();
                }
            }, 10);
        }
    };

    handleFocus = (event: FocusEvent<HTMLElement>): void => {
        this.props.onFocus?.(event, this.reactSelect.current);
    };

    handleKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
        this.props.onKeyDown?.(event, this.reactSelect.current);
    };

    isAsync = (): boolean => {
        return !!this.props.loadOptions;
    };

    isCreatable = (): boolean => {
        return this.props.allowCreate === true;
    };

    loadOptions = async (input: string): Promise<SelectInputOption[]> => {
        // We don't support the older callback-based variant
        const options = await this.props.loadOptions(input);

        // If "autoValue" is enabled, then this will ensure the "selectedOptions" are mapped
        // from the specified "value" once the initial "loadOptions" call has been made.
        if (this.state.initialLoad) {
            if (this.props.autoValue) {
                const selectedOptions = initOptions({ ...this.props, options });
                this.setState({
                    initialLoad: false,
                    originalOptions: selectedOptions,
                    selectedOptions,
                });
            }

            // Issue 48259: ReactSelect menu positioning is currently broken when set to menuPosition="auto"
            // and the menu is asynchronously loaded. As a result the menu can end up rendering off the bottom of the
            // page upon initial load instead of "flipping" up to render above the select. This is due to the
            // underlying implementation not respecting the "isLoaded" bit when adjusting the layout via
            // useLayoutEffect() in <MenuPlacer/>.
            // This timeout operation works by flipping the "menuShouldScrollIntoView" bit, which is respected by
            // the underlying useLayoutEffect(), after a render cycle has been completed for the load out. We don't
            // currently support overriding the "menuShouldScrollIntoView" prop AND we always use "fixed" position
            // which results in ReactSelect never attempting to scroll regardless of if this prop is true or false.
            // ReactSelect Issue: https://github.com/JedWatson/react-select/issues/5733
            setTimeout(() => {
                if (this._isMounted) {
                    this.setState({ menuShouldScrollIntoView: true });
                }
            }, 1);
        }

        return options;
    };

    _setOptionsAndValue(options: any): any {
        const { sortValues, autoValue, delimiter, formsy, skipJoinValues, multiple, setValue, valueKey } = this.props;
        let selectedOptions;

        if (options === undefined || options === null || (Array.isArray(options) && options.length === 0)) {
            selectedOptions = undefined;
        } else {
            selectedOptions = options;
        }

        if (autoValue) {
            if (sortValues && Array.isArray(selectedOptions))
                selectedOptions.sort(naturalSortByProperty(valueKey ?? 'value', true));

            this.setState({ selectedOptions });
        }

        let formValue;

        if (this.props.resolveFormValue) {
            formValue = this.props.resolveFormValue(selectedOptions);
        } else if (selectedOptions !== undefined) {
            if (multiple) {
                if (Array.isArray(selectedOptions)) {
                    formValue = selectedOptions.map(option => (valueKey ? option[valueKey] : option.value));

                    if (!skipJoinValues) {
                        // consider removing altogether?
                        formValue = joinMultiValueForExport(formValue, delimiter);
                    }
                } else {
                    formValue = selectedOptions;
                }
            } else {
                formValue = selectedOptions.value;
            }
        }

        if (formsy) {
            setValue?.(formValue);
        }

        return formValue;
    }

    renderLabel = (): ReactNode => {
        const {
            allowDisable,
            description,
            label,
            labelClass,
            multiple,
            name,
            required,
            showLabel,
            addLabelAsterisk,
            renderFieldLabel,
            helpTipRenderer,
            toggleDisabledTooltip,
        } = this.props;
        const { isDisabled } = this.state;

        if (showLabel !== false && label !== undefined) {
            if (Utils.isString(label)) {
                const description_ = description ?? `Select ${multiple ? 'one or more values for' : 'a'} ${label}`;

                if (renderFieldLabel) {
                    return (
                        <span className={labelClass} data-fieldkey={name}>
                            {renderFieldLabel(undefined, label, description_)}
                            <RequiredSymbol required={required || addLabelAsterisk} />
                        </span>
                    );
                }

                return (
                    <FieldLabel
                        fieldName={name}
                        id={this.getId()}
                        isDisabled={isDisabled}
                        labelOverlayProps={{
                            dataKey: name,
                            description: description_,
                            label,
                            addLabelAsterisk,
                            isFormsy: false,
                            required,
                            labelClass: !allowDisable ? labelClass : undefined,
                            helpTipRenderer,
                        }}
                        showLabel={showLabel}
                        showToggle={allowDisable}
                        toggleProps={{
                            onClick: toggleDisabledTooltip ? undefined : this.onToggleChange,
                            toolTip: toggleDisabledTooltip,
                        }}
                    />
                );
            }

            return label;
        }

        return null;
    };

    getOptionLabel = (option: SelectInputOption): string => option[this.props.labelKey];

    getOptionValue = (option: SelectInputOption): any => option[this.props.valueKey];

    Input = inputProps => {
        // React-select in an async configuration has a bug where when a defaultInputValue prop is supplied, it
        // does not fire an onChange event on the underlying input which results in loadOptions() never being called
        // with the supplied value. Here we simulate an onChange() event ourselves to induce the expected loading logic.
        // See https://github.com/JedWatson/react-select/issues/3047
        if (!this._defaultValueLoaded) {
            this._defaultValueLoaded = true;
            if (this.props.defaultInputValue && this.isAsync()) {
                // To avoid performing updates during the render cycle, utilize a setTimeout() to defer execution.
                // Normally, this could be done in componentDidMount(), however, we need access to the inputProps.
                setTimeout(() => {
                    const inputEl = document.getElementById(inputProps.id);
                    if (inputEl) {
                        // If the input element has a different value than the defaultInputValue, then skip simulating
                        // the event as the react-select will induce loadOption() appropriately. This only really occurs
                        // when someone types exceedingly fast into the input.
                        if ((inputEl as HTMLInputElement).value === this.props.defaultInputValue) {
                            inputProps.onChange?.({ currentTarget: { value: this.props.defaultInputValue } });
                        }
                    }
                }, 0);
            }
        }

        // Marking input as "required" is not natively supported by react-select post-v1. Here we can mark
        // the underlying input as required, however, this is not the value input but rather the user visible
        // input, so we manually check if a value is set.
        return <components.Input {...inputProps} required={!!this.props.required && !inputProps.selectProps?.value} />;
    };

    MenuList = (menuListProps: MenuListProps) => {
        return <MenuListWithFooter {...menuListProps} footer={this.props.menuFooter} />;
    };

    Option = optionProps => <CustomOption {...optionProps}>{this.props.optionRenderer(optionProps)}</CustomOption>;

    noOptionsMessage = (): ReactNode => this.props.noResultsText;

    maxSelectionMessage = (): ReactNode =>
        this.props.maxSelectionMessage || `At most ${this.props.maxSelection.toLocaleString()} values can be selected.`;

    renderSelect = (): ReactNode => {
        const {
            autoFocus,
            backspaceRemovesValue,
            cacheOptions,
            clearable,
            closeMenuOnSelect,
            customTheme,
            customStyles,
            defaultInputValue,
            defaultOptions,
            delimiter,
            disabled,
            filterOption,
            formatCreateLabel,
            formatGroupLabel,
            inputId,
            isLoading,
            isValidNewOption,
            labelKey,
            maxSelection,
            menuFooter,
            menuPlacement,
            menuPosition,
            multiple,
            name,
            openMenuOnClick,
            openMenuOnFocus,
            optionRenderer,
            options,
            placeholder,
            showDropdownIndicator,
            showDropdownMenu,
            showIndicatorSeparator,
            tabSelectsValue,
            valueKey,
            valueRenderer,
            hasMixedValue,
        } = this.props;

        const components: any = { Input: this.Input };

        if (!showDropdownIndicator) {
            components.DropdownIndicator = nullComponent;
        }

        if (!showIndicatorSeparator) {
            components.IndicatorSeparator = nullComponent;
        }

        if (!showDropdownMenu) {
            components.Menu = nullComponent;
        } else if (menuFooter) {
            components.MenuList = this.MenuList;
        }

        if (optionRenderer) {
            components.Option = this.Option;
        }

        if (valueRenderer) {
            if (multiple) {
                components.MultiValue = valueRenderer;
            } else {
                components.SingleValue = valueRenderer;
            }
        }

        const isDisabled = disabled || this.state.isDisabled || this.props.disableInput;
        const placeholderText = hasMixedValue && isDisabled ? MIXED_VALUE_DISPLAY : placeholder;
        const ariaLabel = inputId ? undefined : name ? 'Select ' + name : undefined;
        const selectProps: any = {
            autoFocus,
            backspaceRemovesValue,
            blurInputOnSelect: false,
            className: 'select-input',
            classNamePrefix: 'select-input',
            closeMenuOnSelect,
            components,
            defaultInputValue,
            delimiter,
            filterOption,
            formatCreateLabel,
            formatGroupLabel,
            getOptionLabel: labelKey && labelKey !== 'label' ? this.getOptionLabel : undefined,
            getOptionValue: valueKey && valueKey !== 'value' ? this.getOptionValue : undefined,
            id: this.getId(),
            inputId,
            isClearable: clearable,
            isDisabled,
            isLoading,
            isMulti: multiple,
            isValidNewOption,
            menuPlacement,
            menuPosition,
            // See comment in loadOptions() about how this is set and why it is utilized
            menuShouldScrollIntoView: this.state.menuShouldScrollIntoView,
            name,
            noOptionsMessage: this.noOptionsMessage,
            onBlur: this.handleBlur,
            onChange: this.handleChange,
            onFocus: this.handleFocus,
            onKeyDown: this.handleKeyDown,
            openMenuOnClick,
            openMenuOnFocus,
            options,
            placeholder: placeholderText,
            ref: this.reactSelect,
            styles: { ..._customStyles, ...customStyles },
            tabSelectsValue,
            theme: customTheme || _customTheme,
            // ReactSelect only supports null for clearing the value (as opposed to undefined).
            // See https://stackoverflow.com/a/50417171.
            value: (this.props.autoValue ? this.state.selectedOptions : this.props.selectedOptions) ?? null,
        };

        if (
            multiple &&
            maxSelection !== undefined &&
            (Array.isArray(selectProps.value) ? selectProps.value.length : 0) >= maxSelection
        ) {
            selectProps.filterOption = noOptions;
            selectProps.isSearchable = false;
            selectProps.noOptionsMessage = this.maxSelectionMessage;
        }

        if (Array.isArray(selectProps.value) && selectProps.value.length === 0) {
            selectProps.value = null;
        } else if (!selectProps.isMulti && Array.isArray(selectProps.value)) {
            console.warn(
                'SelectInput: value is of type "array" but this component is NOT in "multiple" mode.' +
                    ' Consider either putting in "multiple" mode or fix value to not be an array.'
            );
        }

        if (this.isAsync()) {
            const asyncProps = {
                ...selectProps,
                cacheOptions,
                defaultOptions,
                key: this.state.asyncKey,
                loadOptions: this.loadOptions,
            };

            if (this.isCreatable()) {
                return <AsyncCreatableSelect aria-label={ariaLabel} {...asyncProps} />;
            }

            return <AsyncSelect aria-label={ariaLabel} {...asyncProps} />;
        } else if (this.isCreatable()) {
            return <CreatableSelect aria-label={ariaLabel} {...selectProps} />;
        }

        return <ReactSelect aria-label={ariaLabel} {...selectProps} />;
    };

    render() {
        const { containerClass, errorMessage, formsy, help, inputClass, warning } = this.props;
        const hasError = formsy && !!errorMessage;
        const hasWarning = !hasError && !!warning;

        const className = classNames('select-input-container', containerClass, {
            'has-error': hasError,
            'has-warning': hasWarning,
        });

        return (
            <div className={className}>
                {this.renderLabel()}
                <div className={inputClass}>
                    {this.renderSelect()}
                    {hasError && <span className="help-block">{errorMessage}</span>}
                    {!hasError && (hasWarning || !!help) && <span className="help-block">{warning ?? help}</span>}
                </div>
            </div>
        );
    }
}

/**
 * This class is a wrapper around ReactSelect to be able to bind formsy-react. It uses
 * the Formsy.Decorator to bind formsy-react so the element can be validated, submitted, etc.
 */
const SelectInputFormsy = withFormsy<SelectInputProps, any>(SelectInputImpl);

export const SelectInput: FC<SelectInputProps> = props => {
    const { formsy = false } = props;
    if (formsy) {
        return <SelectInputFormsy name={undefined} {...props} formsy />;
    }
    return <SelectInputImpl {...(props as SelectInputImplProps)} formsy={false} />;
};

SelectInput.displayName = 'SelectInput';
