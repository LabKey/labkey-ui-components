/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ReactNode, RefObject } from 'react';
import { Draggable } from '@hello-pangea/dnd';
import classNames from 'classnames';

import { naturalSortByProperty } from '../../../public/sort';

import { DeleteIcon } from '../base/DeleteIcon';

import { DragDropHandle } from '../base/DragDropHandle';

import { FieldExpansionToggle } from '../base/FieldExpansionToggle';

import { DomainDesignerCheckbox } from './DomainDesignerCheckbox';

import {
    DATETIME_CONVERT_URIS,
    DEFAULT_DOMAIN_FORM_DISPLAY_OPTIONS,
    DOMAIN_FIELD_ADV,
    DOMAIN_FIELD_CLIENT_SIDE_ERROR,
    DOMAIN_FIELD_DELETE,
    DOMAIN_FIELD_DETAILS,
    DOMAIN_FIELD_EXPAND,
    DOMAIN_FIELD_NAME,
    DOMAIN_FIELD_REQUIRED,
    DOMAIN_FIELD_ROW,
    DOMAIN_FIELD_SELECTED,
    DOMAIN_FIELD_TYPE,
    FIELD_NAME_CHAR_WARNING_INFO,
    FIELD_NAME_CHAR_WARNING_MSG,
    NUMBER_CONVERT_URIS,
    SEVERITY_LEVEL_ERROR,
    SEVERITY_LEVEL_WARN,
    STRING_CONVERT_URIS,
} from './constants';
import {
    DomainField,
    DomainFieldError,
    DomainOnChange,
    GetDomainFields,
    IDomainFormDisplayOptions,
    IFieldChange,
    resolveAvailableTypes,
} from './models';
import { PropDescType } from './PropDescType';
import { getCheckedValue } from './actions';
import { createFormInputId, createFormInputName } from './utils';
import {
    isFieldDeletable,
    isFieldFullyLocked,
    isFieldPartiallyLocked,
    isLegalName,
    isPrimaryKeyFieldLocked,
} from './propertiesUtil';
import { DomainRowExpandedOptions } from './DomainRowExpandedOptions';
import { AdvancedSettings } from './AdvancedSettings';
import { DomainRowWarning } from './DomainRowWarning';
import { ConfirmDataTypeChangeModal } from './ConfirmDataTypeChangeModal';
import { Collapsible } from './Collapsible';

export interface DomainRowProps {
    allowMultiChoiceField: boolean;
    allowTextChoiceValueRenames: boolean;
    allowUniqueConstraintProperties: boolean;
    appPropertiesOnly?: boolean;
    availableTypes: PropDescType[];
    defaultDefaultValueType: string;
    defaultValueOptions: string[];
    domainContainerPath?: string;
    domainFormDisplayOptions?: IDomainFormDisplayOptions;
    domainId?: number;
    domainIndex: number;
    dragging: boolean;
    expanded: boolean;
    field: DomainField;
    fieldDetailsInfo?: Record<string, string>;
    fieldError?: DomainFieldError;
    getDomainFields?: GetDomainFields;
    helpNoun: string;
    index: number;
    isDragDisabled?: boolean;
    maxPhiLevel: string;
    onChange: DomainOnChange;
    onDelete: (index?: number) => void;
    onExpand: (index?: number) => void;
    queryName?: string;
    schemaName?: string;
    showDefaultValueSettings: boolean;
}

interface DomainRowState {
    dataTypeChangeToConfirm: string;
    everExpanded: boolean;
    isDragDisabled: boolean;
    showAdv: boolean;
    showingModal: boolean;
}

/**
 * React component for one property in a domain
 */
export class DomainRow extends React.PureComponent<DomainRowProps, DomainRowState> {
    static defaultProps = {
        domainFormDisplayOptions: DEFAULT_DOMAIN_FORM_DISPLAY_OPTIONS,
    };

    ref: RefObject<HTMLDivElement>;

    constructor(props) {
        super(props);

        this.state = {
            showAdv: false,
            showingModal: false,
            dataTypeChangeToConfirm: undefined,
            isDragDisabled: props.isDragDisabled,
            everExpanded: props.expanded,
        };

        this.ref = React.createRef();
    }

    // GH Issue 1521: the expanded options load data on mount, so don't mount them until the row is first expanded.
    // They stay mounted after that, so reopening doesn't re-query. A saved calculated field is the exception: its
    // options validate the stored expression on mount, and that warning has to reach the collapsed row.
    static getDerivedStateFromProps(props: DomainRowProps, state: DomainRowState): Partial<DomainRowState> {
        if (state.everExpanded) return null;
        const mount = props.expanded || (!props.field.isNew() && props.field.isCalculatedField());
        return mount ? { everExpanded: true } : null;
    }

    // Used in DomainPropertiesGrid
    scrollIntoView = (): void => {
        this.ref.current.scrollIntoView({ behavior: 'smooth' });
    };

    componentDidUpdate(prevProps: DomainRowProps): void {
        // if there was a prop change to isDragDisabled, need to call setDragDisabled
        if (prevProps.isDragDisabled !== this.props.isDragDisabled) {
            this.setDragDisabled(this.props.isDragDisabled, false);
        }
    }

    getDetails = (): ReactNode => {
        const { field, fieldDetailsInfo, fieldError, index, expanded, domainIndex } = this.props;
        const details = field.getDetailsArray(fieldDetailsInfo);

        if (fieldError) {
            details.push(details.length > 0 ? '. ' : '');
            details.push(<DomainRowWarning fieldError={fieldError} key="domain-row-field-error" />);
        }

        return (
            <div
                className={expanded ? 'domain-field-details-expanded' : 'domain-field-details'}
                id={createFormInputId(DOMAIN_FIELD_DETAILS, domainIndex, index)}
            >
                {details}
            </div>
        );
    };

    getFieldBorderClass = (fieldError: DomainFieldError, selected: boolean): string => {
        if (!fieldError) {
            return selected ? 'domain-row-border-selected' : 'domain-row-border-default';
        } else if (fieldError.severity === SEVERITY_LEVEL_ERROR) {
            return 'domain-row-border-error';
        } else {
            return 'domain-row-border-warning';
        }
    };

    getRowCssClasses = (
        expanded: boolean,
        dragging: boolean,
        selected: boolean,
        fieldError: DomainFieldError
    ): string => {
        const classes = [];
        classes.push('domain-field-row');

        if (selected) {
            classes.push('selected');
        }

        if (!dragging) {
            classes.push(this.getFieldBorderClass(fieldError, selected));
        } else {
            classes.push('domain-row-border-dragging');
        }

        if (expanded) {
            classes.push('domain-row-expanded');
        }

        return classes.join(' ');
    };

    onFieldChange = (evt: any, expand?: boolean): void => {
        const { index } = this.props;

        let value = getCheckedValue(evt);
        if (value === undefined) {
            value = evt.target.value;
        }

        this.onSingleFieldChange(evt.target.id, value, index, expand);
    };

    onSingleFieldChange = (
        id: string,
        value: any,
        index?: number,
        expand?: boolean,
        skipDirtyCheck?: boolean
    ): void => {
        this.props.onChange([{ id, value }], index, expand === true, skipDirtyCheck);
    };

    onMultiFieldChange = (changes: IFieldChange[]): void => {
        this.props.onChange(changes, this.props.index, true);
    };

    onNameChange = (evt: any): void => {
        const { index, domainIndex } = this.props;

        const value = evt.target.value;
        // set value for the field
        const nameAndErrorList: IFieldChange[] = [
            { id: createFormInputId(DOMAIN_FIELD_NAME, domainIndex, index), value },
        ];

        // TODO: Why don't we make isLegalName return false if there is a space?
        if (isLegalName(value) && !value.includes(' ')) {
            // set value to undefined for field error
            nameAndErrorList.push({
                id: createFormInputId(DOMAIN_FIELD_CLIENT_SIDE_ERROR, domainIndex, index),
                value: undefined,
            });
        } else {
            const domainFieldError = new DomainFieldError({
                message: FIELD_NAME_CHAR_WARNING_MSG,
                extraInfo: FIELD_NAME_CHAR_WARNING_INFO,
                fieldName: value,
                propertyId: undefined,
                severity: SEVERITY_LEVEL_WARN,
                rowIndexes: [index],
            });

            // set value for field error
            nameAndErrorList.push({
                id: createFormInputId(DOMAIN_FIELD_CLIENT_SIDE_ERROR, domainIndex, index),
                value: domainFieldError,
            });
        }

        this.props.onChange(nameAndErrorList, index, false);
    };

    handleDataTypeChange = (targetId: string, value: any): void => {
        const { field, index } = this.props;

        // warn for a saved field changing from any non-string -> string OR int/long -> double/float/decimal
        if (field.isSaved()) {
            const typeConvertingTo = PropDescType.fromName(value);
            if (
                shouldShowConfirmDataTypeChange(
                    field.original.conceptURI ?? field.original.rangeURI,
                    typeConvertingTo.conceptURI ?? typeConvertingTo.rangeURI
                )
            ) {
                this.onShowConfirmTypeChange(value);
                return;
            }
        }

        const expand =
            PropDescType.isLookup(value) ||
            PropDescType.isTextChoice(value) ||
            PropDescType.isUser(value) ||
            PropDescType.isCalculation(value);

        this.onSingleFieldChange(targetId, value, index, expand);
    };

    onDataTypeChange = (evt: any): void => {
        this.handleDataTypeChange(evt.target.id, evt.target.value);
    };

    onShowConfirmTypeChange = (dataTypeChangeToConfirm: string): void => {
        this.setState({ dataTypeChangeToConfirm });
        this.setDragDisabled(this.props.isDragDisabled, true);
    };

    onConfirmTypeChange = (): void => {
        const { domainIndex, index } = this.props;
        const { dataTypeChangeToConfirm } = this.state;
        const evt = {
            target: {
                id: createFormInputId(DOMAIN_FIELD_TYPE, domainIndex, index),
                value: dataTypeChangeToConfirm,
            },
        };
        this.onFieldChange(
            evt,
            PropDescType.isLookup(dataTypeChangeToConfirm) || PropDescType.isTextChoice(dataTypeChangeToConfirm)
        );
        this.onHideConfirmTypeChange();
    };

    onHideConfirmTypeChange = (): void => {
        this.setState({ dataTypeChangeToConfirm: undefined });
        this.setDragDisabled(this.props.isDragDisabled, false);
    };

    onShowAdvanced = (): void => {
        this.setState({ showAdv: true });
        this.setDragDisabled(this.props.isDragDisabled, true);
    };

    onHideAdvanced = (): void => {
        this.setState({ showAdv: false });
        this.setDragDisabled(this.props.isDragDisabled, false);
    };

    onDelete = (): void => {
        this.props.onDelete(this.props.index);
    };

    onExpand = (): void => {
        this.props.onExpand(this.props.index);
    };

    setDragDisabled = (propDragDisabled: boolean, disabled: boolean): void => {
        this.setState({ isDragDisabled: disabled || propDragDisabled });
    };

    showingModal = (showingModal: boolean): void => {
        this.setState({ showingModal });
    };

    disableNameInput = (field: DomainField): boolean => {
        const lockNameForPK = !field.isNew() && isPrimaryKeyFieldLocked(field.lockType);

        return (
            isFieldPartiallyLocked(field.lockType) ||
            isFieldFullyLocked(field.lockType) ||
            lockNameForPK ||
            field.lockExistingField // existingField defaults to false. used for query metadata editor
        );
    };

    disableTypeInput = (field: DomainField): boolean => {
        return (
            (!field.isNew() && (field.isPrimaryKey || field.isCalculatedField())) ||
            isFieldPartiallyLocked(field.lockType) ||
            isFieldFullyLocked(field.lockType) ||
            isPrimaryKeyFieldLocked(field.lockType)
        );
    };

    render() {
        const { everExpanded, isDragDisabled, showAdv, showingModal, dataTypeChangeToConfirm } = this.state;
        const {
            availableTypes,
            index,
            field,
            expanded,
            fieldError,
            maxPhiLevel,
            dragging,
            domainId,
            domainIndex,
            helpNoun,
            showDefaultValueSettings,
            allowUniqueConstraintProperties,
            defaultDefaultValueType,
            defaultValueOptions,
            appPropertiesOnly,
            domainFormDisplayOptions,
            allowMultiChoiceField,
            allowTextChoiceValueRenames,
            getDomainFields,
            domainContainerPath,
            schemaName,
            queryName,
        } = this.props;
        const { selected } = field;
        const draggableId = createFormInputId('domaindrag', domainIndex, index);
        // Use undefined instead of false to allow for css to handle the highlight color for hover
        const highlighted = dragging ? true : isDragDisabled ? false : undefined;
        const showAdvancedSettingsButton =
            expanded &&
            !isFieldFullyLocked(field.lockType) &&
            (!appPropertiesOnly || domainFormDisplayOptions?.showAdvancedSettingsForApp); // GitHub Issue #974

        return (
            <Draggable
                draggableId={draggableId}
                index={index}
                isDragDisabled={showingModal || isDragDisabled}
                key={draggableId}
            >
                {provided => (
                    <div
                        className={this.getRowCssClasses(expanded, dragging, selected, fieldError)}
                        {...provided.draggableProps}
                        ref={provided.innerRef}
                    >
                        <div
                            className="row domain-row-container"
                            key={createFormInputId('domainrow', domainIndex, index)}
                        >
                            {showAdv && (
                                <AdvancedSettings
                                    allowUniqueConstraintProperties={allowUniqueConstraintProperties}
                                    defaultDefaultValueType={defaultDefaultValueType}
                                    defaultValueOptions={defaultValueOptions}
                                    domainFormDisplayOptions={domainFormDisplayOptions}
                                    domainId={domainId}
                                    domainIndex={domainIndex}
                                    field={field}
                                    helpNoun={helpNoun}
                                    index={index}
                                    label={field.name}
                                    maxPhiLevel={maxPhiLevel}
                                    onApply={this.onMultiFieldChange}
                                    onHide={this.onHideAdvanced}
                                    showDefaultValueSettings={showDefaultValueSettings}
                                />
                            )}
                            <div
                                className={classNames('domain-row-handle', { disabled: isDragDisabled })}
                                {...provided.dragHandleProps}
                            >
                                <DragDropHandle
                                    highlighted={highlighted}
                                    tooltip={
                                        field.isCalculatedField()
                                            ? 'Field reordering is disabled for calculated fields.'
                                            : undefined
                                    }
                                />
                            </div>
                            <div className="domain-row-action-section">
                                <DomainDesignerCheckbox
                                    checked={selected}
                                    className="domain-field-check-icon"
                                    disabled={false}
                                    id={createFormInputId(DOMAIN_FIELD_SELECTED, domainIndex, index)}
                                    name={createFormInputName(DOMAIN_FIELD_SELECTED)}
                                    onChange={this.onFieldChange}
                                >
                                    <span className="sr-only">Select field</span>
                                </DomainDesignerCheckbox>
                                <FieldExpansionToggle
                                    cls="domain-field-expand-icon"
                                    collapsedTitle="Show additional field properties"
                                    expanded={expanded}
                                    expandedTitle="Hide additional field properties"
                                    id={createFormInputId(DOMAIN_FIELD_EXPAND, domainIndex, index)}
                                    onClick={this.onExpand}
                                />
                            </div>
                            <div className="domain-row-main">
                                <div className="col-xs-6 domain-row-base-fields domain-row-base-fields-position">
                                    <div id={createFormInputId(DOMAIN_FIELD_ROW, domainIndex, index)} ref={this.ref}>
                                        <div className="col-xs-6">
                                            <input
                                                aria-label="Field name"
                                                className="form-control"
                                                disabled={this.disableNameInput(field)}
                                                id={createFormInputId(DOMAIN_FIELD_NAME, domainIndex, index)}
                                                name={createFormInputName(DOMAIN_FIELD_NAME)}
                                                onChange={this.onNameChange}
                                                type="text"
                                                value={field.name || ''}
                                            />
                                        </div>
                                        <div className="col-xs-4">
                                            <select
                                                aria-label="Field type"
                                                className="form-control"
                                                disabled={this.disableTypeInput(field)}
                                                id={createFormInputId(DOMAIN_FIELD_TYPE, domainIndex, index)}
                                                name={createFormInputName(DOMAIN_FIELD_TYPE)}
                                                onChange={this.onDataTypeChange}
                                                value={field.dataType.selectName}
                                            >
                                                {isPrimaryKeyFieldLocked(field.lockType) ? (
                                                    <option value={field.dataType.selectName}>
                                                        {field.dataType.display}
                                                    </option>
                                                ) : (
                                                    resolveAvailableTypes(
                                                        field,
                                                        availableTypes,
                                                        appPropertiesOnly,
                                                        !domainFormDisplayOptions.hideStudyPropertyTypes,
                                                        !domainFormDisplayOptions.hideFilePropertyType
                                                    )
                                                        .sort(naturalSortByProperty('display'))
                                                        .map(type => (
                                                            <option key={type.selectName} value={type.selectName}>
                                                                {type.display}
                                                            </option>
                                                        ))
                                                )}
                                            </select>
                                        </div>
                                        <div className="col-xs-2">
                                            <div className="domain-field-checkbox-container">
                                                {!domainFormDisplayOptions.hideRequired &&
                                                    !field.isCalculatedField() && (
                                                        <DomainDesignerCheckbox
                                                            checked={field.required}
                                                            className="domain-field-checkbox"
                                                            disabled={
                                                                isFieldFullyLocked(field.lockType) ||
                                                                isPrimaryKeyFieldLocked(field.lockType)
                                                            }
                                                            id={createFormInputId(
                                                                DOMAIN_FIELD_REQUIRED,
                                                                domainIndex,
                                                                index
                                                            )}
                                                            name={createFormInputName(DOMAIN_FIELD_REQUIRED)}
                                                            onChange={this.onFieldChange}
                                                        >
                                                            <span className="sr-only">Required</span>
                                                        </DomainDesignerCheckbox>
                                                    )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-xs-6 domain-row-details-container">
                                    {this.getDetails()}
                                    <div
                                        className={expanded ? 'domain-field-buttons-expanded' : 'domain-field-buttons'}
                                    >
                                        {showAdvancedSettingsButton && (
                                            <button
                                                className="domain-row-button btn btn-default"
                                                disabled={isFieldFullyLocked(field.lockType)}
                                                id={createFormInputId(DOMAIN_FIELD_ADV, domainIndex, index)}
                                                name={createFormInputName(DOMAIN_FIELD_ADV)}
                                                onClick={this.onShowAdvanced}
                                                type="button"
                                            >
                                                Advanced Settings
                                            </button>
                                        )}
                                        {isFieldDeletable(field) && (
                                            <DeleteIcon
                                                iconCls="domain-field-delete-icon"
                                                id={createFormInputId(DOMAIN_FIELD_DELETE, domainIndex, index)}
                                                onDelete={this.onDelete}
                                                title="Remove field"
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <Collapsible expanded={expanded}>
                            {everExpanded && (
                                <div>
                                    <DomainRowExpandedOptions
                                        allowMultiChoiceField={allowMultiChoiceField}
                                        allowTextChoiceValueRenames={allowTextChoiceValueRenames}
                                        appPropertiesOnly={appPropertiesOnly}
                                        domainContainerPath={domainContainerPath}
                                        domainFormDisplayOptions={domainFormDisplayOptions}
                                        domainIndex={domainIndex}
                                        field={field}
                                        getDomainFields={getDomainFields}
                                        handleDataTypeChange={this.handleDataTypeChange}
                                        index={index}
                                        onChange={this.onSingleFieldChange}
                                        onMultiChange={this.onMultiFieldChange}
                                        queryName={queryName}
                                        schemaName={schemaName}
                                        showingModal={this.showingModal}
                                    />
                                </div>
                            )}
                        </Collapsible>
                        {dataTypeChangeToConfirm && (
                            <ConfirmDataTypeChangeModal
                                newDataType={PropDescType.fromName(dataTypeChangeToConfirm)}
                                onCancel={this.onHideConfirmTypeChange}
                                onConfirm={this.onConfirmTypeChange}
                                original={field.original}
                            />
                        )}
                    </div>
                )}
            </Draggable>
        );
    }
}

export const shouldShowConfirmDataTypeChange = (originalRangeURI: string, newRangeURI: string): boolean => {
    if (newRangeURI && originalRangeURI !== newRangeURI) {
        const newTextChoice = PropDescType.isTextChoice(newRangeURI);
        const oldTextChoice = PropDescType.isTextChoice(originalRangeURI);
        const wasString = STRING_CONVERT_URIS.indexOf(originalRangeURI) > -1 || oldTextChoice;
        const toString = STRING_CONVERT_URIS.indexOf(newRangeURI) > -1 || newTextChoice;
        const toNumber = NUMBER_CONVERT_URIS.indexOf(newRangeURI) > -1;
        const toDate = DATETIME_CONVERT_URIS.indexOf(newRangeURI) > -1;
        const wasMultiChoice = PropDescType.isMultiChoice(originalRangeURI);
        const toMultiChoice = PropDescType.isMultiChoice(newRangeURI);
        return toNumber || wasMultiChoice || (toString && !wasString) || toDate || toMultiChoice;
    }
    return false;
};
