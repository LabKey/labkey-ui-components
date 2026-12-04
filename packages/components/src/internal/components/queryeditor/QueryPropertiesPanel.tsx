/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ChangeEvent, FC, memo, useCallback } from 'react';

import { LabelHelpTip } from '../base/LabelHelpTip';

export interface QueryProperties {
    description: string;
    hidden: boolean;
    inheritable: boolean;
    name: string;
}

interface QueryPropertiesPanelProps {
    disabled?: boolean;
    onChange: (properties: Partial<QueryProperties>) => void;
    properties: QueryProperties;
}

export const QueryPropertiesPanel: FC<QueryPropertiesPanelProps> = memo(props => {
    const { disabled = false, onChange, properties } = props;

    const onName = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange({ name: e.target.value }), [onChange]);
    const onDescription = useCallback(
        (e: ChangeEvent<HTMLTextAreaElement>) => onChange({ description: e.target.value }),
        [onChange]
    );
    const onInheritable = useCallback(
        (e: ChangeEvent<HTMLInputElement>) => onChange({ inheritable: e.target.checked }),
        [onChange]
    );
    const onHidden = useCallback(
        (e: ChangeEvent<HTMLInputElement>) => onChange({ hidden: e.target.checked }),
        [onChange]
    );

    return (
        <div className="panel panel-default query-properties-panel">
            <div className="panel-body">
                <div className="form-group row">
                    <label className="col-sm-2 control-label" htmlFor="query-properties-name">
                        Name
                        <LabelHelpTip title="Name">
                            The name of the query. Renaming a query breaks any other query, view or report that refers
                            to it by the old name.
                        </LabelHelpTip>
                    </label>
                    <div className="col-sm-10">
                        <input
                            className="form-control"
                            disabled={disabled}
                            id="query-properties-name"
                            onChange={onName}
                            type="text"
                            value={properties.name}
                        />
                    </div>
                </div>

                <div className="form-group row">
                    <label className="col-sm-2 control-label" htmlFor="query-properties-description">
                        Description
                        <LabelHelpTip title="Description">Shown to users wherever this query is listed.</LabelHelpTip>
                    </label>
                    <div className="col-sm-10">
                        <textarea
                            className="form-control"
                            disabled={disabled}
                            id="query-properties-description"
                            onChange={onDescription}
                            value={properties.description}
                        />
                    </div>
                </div>

                <div className="form-group row query-properties-panel__checkboxes">
                    {/* Full width, not offset to the input column: the mockup lines the checkboxes up with the
                        Name and Description labels. */}
                    <div className="col-sm-12">
                        <label className="checkbox-inline" htmlFor="query-properties-inheritable">
                            <input
                                checked={properties.inheritable}
                                disabled={disabled}
                                id="query-properties-inheritable"
                                onChange={onInheritable}
                                type="checkbox"
                            />
                            Available in child folders
                        </label>
                        <label className="checkbox-inline" htmlFor="query-properties-hidden">
                            <input
                                checked={properties.hidden}
                                disabled={disabled}
                                id="query-properties-hidden"
                                onChange={onHidden}
                                type="checkbox"
                            />
                            Hidden from users
                            <LabelHelpTip title="Hidden from users">
                                Hides the query from the schema browser and from query pickers. It can still be used by
                                name in SQL and by anything that already refers to it.
                            </LabelHelpTip>
                        </label>
                    </div>
                </div>
            </div>
        </div>
    );
});

QueryPropertiesPanel.displayName = 'QueryPropertiesPanel';
