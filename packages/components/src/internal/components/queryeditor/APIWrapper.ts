/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { ActionURL, Utils } from '@labkey/api';

import { request } from '../../request';

import { QueryEditorDefinition, QueryParseError } from './models';

/**
 * SourceForm wafDecodes both text fields, so both have to be wafEncoded on the way out or the SQL saves mangled.
 * @labkey/api ships wafEncode but omits it from its bundled typings, hence the cast.
 */
function wafEncode(value: string): string {
    return (Utils as unknown as { wafEncode: (v: string) => string }).wafEncode(value);
}

interface QueryEditorDefinitionOptions {
    containerPath?: string;
    queryName: string;
    schemaName: string;
}

interface SaveQueryOptions {
    containerPath?: string;
    description?: string;
    hidden?: boolean;
    inheritable?: boolean;
    metadataText?: string;
    /** The new name, when renaming. Omit to leave the name alone. */
    name?: string;
    queryName: string;
    queryText?: string;
    schemaName: string;
}

export interface SaveQueryResponse {
    /** The query's name after the save, which differs from the request when it carried a rename. */
    name?: string;
    parseErrors?: QueryParseError[];
    parseWarnings?: QueryParseError[];
    success: boolean;
}

export interface QueryEditorAPIWrapper {
    deleteQuery: (options: QueryEditorDefinitionOptions) => Promise<void>;
    getQueryDependents: (options: QueryEditorDefinitionOptions) => Promise<string[]>;
    getQueryEditorDefinition: (options: QueryEditorDefinitionOptions) => Promise<QueryEditorDefinition>;
    saveSourceQuery: (options: SaveQueryOptions) => Promise<SaveQueryResponse>;
}

export const QueryEditorServerAPIWrapper: QueryEditorAPIWrapper = {
    deleteQuery: async (options: QueryEditorDefinitionOptions): Promise<void> => {
        const { containerPath, queryName, schemaName } = options;

        await request({
            url: ActionURL.buildURL('query', 'deleteQueryApi.api', containerPath),
            method: 'POST',
            jsonData: { queryName, schemaName },
            errorLogMsg: 'Failed to delete the query',
        });
    },
    getQueryDependents: async (options: QueryEditorDefinitionOptions): Promise<string[]> => {
        const { containerPath, queryName, schemaName } = options;

        const response = await request<{ dependents: string[] }>({
            url: ActionURL.buildURL('query', 'getQueryDependents.api', containerPath),
            method: 'GET',
            params: { queryName, schemaName },
            errorLogMsg: 'Failed to load what depends on the query',
        });
        return response.dependents ?? [];
    },
    getQueryEditorDefinition: (options: QueryEditorDefinitionOptions): Promise<QueryEditorDefinition> => {
        const { containerPath, queryName, schemaName } = options;

        return request<QueryEditorDefinition>({
            url: ActionURL.buildURL('query', 'getQueryEditorDefinition.api', containerPath),
            method: 'GET',
            params: { queryName, schemaName },
            errorLogMsg: 'Failed to load the query',
        });
    },
    saveSourceQuery: (options: SaveQueryOptions): Promise<SaveQueryResponse> => {
        const {
            containerPath,
            description,
            hidden,
            inheritable,
            metadataText,
            name,
            queryName,
            queryText,
            schemaName,
        } = options;

        return request<SaveQueryResponse>({
            url: ActionURL.buildURL('query', 'saveSourceQuery.api', containerPath),
            method: 'POST',
            jsonData: {
                description,
                ff_metadataText: metadataText === undefined ? undefined : wafEncode(metadataText),
                ff_queryText: queryText === undefined ? undefined : wafEncode(queryText),
                hidden,
                inheritable,
                name,
                queryName,
                schemaName,
            },
            errorLogMsg: 'Failed to save the query',
        });
    },
};

export function getQueryEditorTestAPIWrapper(
    mockFn = (): any => () => {},
    overrides: Partial<QueryEditorAPIWrapper> = {}
): QueryEditorAPIWrapper {
    return {
        deleteQuery: mockFn(),
        getQueryDependents: mockFn(),
        getQueryEditorDefinition: mockFn(),
        saveSourceQuery: mockFn(),
        ...overrides,
    };
}
