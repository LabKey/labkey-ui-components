/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */

/** Mirrors QueryParseException.toJSON / MetadataParseException.toJSON. */
export interface QueryParseError {
    col?: number;
    /** The offending source line, used to size the selection when jumping to the error. */
    errorStr?: string;
    line?: number;
    msg: string;
    /** 'sql' for a SQL parse error, 'xml' for one in the metadata. Absent for errors with no source position. */
    type?: 'sql' | 'xml';
}

/** The response from query-getQueryEditorDefinition.api. Every can* flag is advisory; the server re-checks on save. */
export interface QueryEditorDefinition {
    canDelete: boolean;
    canEdit: boolean;
    canEditMetadata: boolean;
    canEditSql: boolean;
    description?: string;
    executeUrl?: string;
    hidden: boolean;
    inheritable: boolean;
    metadataEditable: boolean;
    /** Not currently sent by the server; the Help menu resolves its links client-side. */
    metadataHelpUrl?: string;
    metadataText: string;
    /** Set only for a module-defined query the user can edit; the editor warns that edits are server-wide. */
    moduleName?: string;
    moduleSqlDirectory?: string;
    name: string;
    parseErrors: QueryParseError[];
    queryText: string;
    schemaName: string;
    sqlEditable: boolean;
    sqlHelpUrl?: string;
    userDefined: boolean;
}
