/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Alert } from '../base/Alert';
import { LoadingSpinner } from '../base/LoadingSpinner';
import { Tab, Tabs } from '../../Tabs';
import { FormButtons } from '../../FormButtons';
import { resolveErrorMessage } from '../../util/messaging';
import { getHelpLink } from '../../util/helpLinks';
import { DropdownButton, MenuItem } from '../../dropdowns';
// A green submit is app styling; LabKey Server uses the themed primary button, as the domain designer does.
import { getSubmitButtonClass } from '../../app/utils';

import { CodeEditor, CodeEditorHandle } from './CodeEditor';
import { QueryProperties, QueryPropertiesPanel } from './QueryPropertiesPanel';
import { QueryEditorAPIWrapper, QueryEditorServerAPIWrapper } from './APIWrapper';
import { DeleteQueryModal } from './DeleteQueryModal';
import { QueryEditorDefinition, QueryParseError } from './models';

export const SQL_SOURCE_TAB = 'sqlSource';
export const PREVIEW_DATA_TAB = 'previewData';
export const XML_METADATA_TAB = 'xmlMetadata';

export type QueryEditorTab = typeof PREVIEW_DATA_TAB | typeof SQL_SOURCE_TAB | typeof XML_METADATA_TAB;

/** A stable empty array, so the memoized error splits don't produce a new reference each render. */
const EMPTY_ERRORS: QueryParseError[] = [];

/** The ExtJS editor cleared its save status after five seconds: setStatus(msg, autoClear) deferred clearStatus. */
const SAVED_BANNER_TIMEOUT_MS = 5000;

/** Shortcut keys, matching the ExtJS editor. */
const SAVE_KEY = 's';
const SOURCE_TAB_KEY = 'e';

/** The ids the ExtJS editor registered on LABKEY.CodeMirror, and that Selenium still drives the editor through. */
const SQL_EDITOR_ID = 'queryText';
const METADATA_EDITOR_ID = 'metadataText';

export interface PreviewRendererProps {
    definition: QueryEditorDefinition;
    metadataText: string;
    onErrors: (errors: QueryParseError[]) => void;
    queryText: string;
    /** Changes on every requested run, so an explicit Execute re-runs even when the source is unchanged. */
    runId: number;
}

/** A snapshot of what the preview was asked to run, so editing afterwards doesn't silently re-execute it. */
interface PreviewRun {
    metadataText: string;
    queryText: string;
    runId: number;
}

interface QueryEditorProps {
    api?: QueryEditorAPIWrapper;
    containerPath?: string;
    /**
     * Which tab to open on. The host decides, because the convention that selects it is the host's: LabKey Server
     * arrives from the metadata editor with a #metadata fragment.
     */
    initialTab?: QueryEditorTab;
    /** Where "Edit Metadata" goes; omitted by hosts that have no metadata editor of their own. */
    metadataEditUrl?: string;
    onCancel: () => void;
    /** Called after the query is deleted; the host decides where to go next. */
    onDeleted?: () => void;
    /**
     * Unsaved-changes signal for the host to guard navigation with: BeforeUnload in LKS, useRouteLeave in the apps.
     * The guard can't live here because those two mechanisms are mutually exclusive.
     */
    onDirtyChange?: (dirty: boolean) => void;
    /** Called after Save & Finish; the host decides where "finished" goes. */
    onFinish?: (queryName: string, executeUrl?: string) => void;
    previewRenderer?: FC<PreviewRendererProps>;
    queryName: string;
    schemaName: string;
    /** False where the host already titles the page, as LabKey Server does from its nav trail. */
    showTitle?: boolean;
}

export const QueryEditor: FC<QueryEditorProps> = memo(props => {
    const {
        api = QueryEditorServerAPIWrapper,
        containerPath,
        initialTab = SQL_SOURCE_TAB,
        metadataEditUrl,
        onCancel,
        onDeleted,
        onDirtyChange,
        onFinish,
        previewRenderer: PreviewRenderer,
        queryName,
        schemaName,
        showTitle = true,
    } = props;
    const [definition, setDefinition] = useState<QueryEditorDefinition>(undefined);
    const [loadError, setLoadError] = useState<string>(undefined);
    const [activeTab, setActiveTab] = useState<string>(initialTab);
    const [queryText, setQueryText] = useState<string>('');
    const [metadataText, setMetadataText] = useState<string>('');
    const [properties, setProperties] = useState<QueryProperties>(undefined);
    const [parseErrors, setParseErrors] = useState<QueryParseError[]>([]);
    const [parseWarnings, setParseWarnings] = useState<QueryParseError[]>([]);
    const [saveError, setSaveError] = useState<string>(undefined);
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);
    const dirtyRef = useRef(false);
    const sqlEditorRef = useRef<CodeEditorHandle>(undefined);
    const metadataEditorRef = useRef<CodeEditorHandle>(undefined);
    // The name the query is saved under, which a rename changes out from under the queryName prop.
    const [savedName, setSavedName] = useState<string>(queryName);
    const [confirmingDelete, setConfirmingDelete] = useState(false);

    useEffect(() => {
        let cancelled = false;

        (async () => {
            setLoadError(undefined);
            setDefinition(undefined);
            try {
                const loaded = await api.getQueryEditorDefinition({ containerPath, queryName, schemaName });
                if (cancelled) return;
                setDefinition(loaded);
                setQueryText(loaded.queryText ?? '');
                setMetadataText(loaded.metadataText ?? '');
                setProperties({
                    description: loaded.description ?? '',
                    hidden: loaded.hidden,
                    inheritable: loaded.inheritable,
                    name: loaded.name,
                });
                setParseErrors(loaded.parseErrors ?? []);
                setErrorSource('load');
            } catch (e) {
                if (!cancelled) setLoadError(resolveErrorMessage(e) ?? 'Failed to load the query.');
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [api, containerPath, queryName, schemaName]);

    const [previewRun, setPreviewRun] = useState<PreviewRun>(undefined);
    // Where the current parse errors came from decides which pane shows them: a failed preview reports on the
    // Preview Data tab, while load and save errors belong under the code they refer to.
    const [errorSource, setErrorSource] = useState<'load' | 'preview' | 'save'>('load');
    const runIdRef = useRef(0);

    // Notify synchronously rather than from an effect: onFinish and onDeleted navigate in the same tick, and a
    // state update would not have flushed before the host's unload guard reads the flag.
    const markDirty = useCallback(
        (value: boolean) => {
            if (dirtyRef.current === value) return;
            dirtyRef.current = value;
            onDirtyChange?.(value);
        },
        [onDirtyChange]
    );

    // The ExtJS editor's showErrors() called gotoError(errors[0]) whenever it displayed any, switching to the
    // offending editor and selecting the text. Preview errors are the exception: the spec keeps those on the
    // Preview Data tab rather than jumping away from the grid the user just asked for.
    const jumpedToError = useRef<QueryParseError>(undefined);
    useEffect(() => {
        if (errorSource === 'preview') return;

        const error = parseErrors.find(e => e.line);
        if (!error || jumpedToError.current === error) return;

        const tab = error.type === 'xml' ? XML_METADATA_TAB : SQL_SOURCE_TAB;
        // Selecting in a hidden pane cannot scroll it into view, so switch first and let this run again.
        if (activeTab !== tab) {
            setActiveTab(tab);
            return;
        }

        jumpedToError.current = error;
        const editorRef = error.type === 'xml' ? metadataEditorRef : sqlEditorRef;
        editorRef.current?.select(error.line, error.col ?? 0, error.errorStr?.length ?? 0);
    }, [activeTab, errorSource, parseErrors]);

    // Only the banner goes; the parse-error list under the code is driven by parseErrors and stays, as it did.
    useEffect(() => {
        if (!saved) return undefined;
        const timeoutId = window.setTimeout(() => setSaved(false), SAVED_BANNER_TIMEOUT_MS);
        return () => window.clearTimeout(timeoutId);
    }, [saved]);

    const onProperties = useCallback(
        (update: Partial<QueryProperties>) => {
            setProperties(current => ({ ...current, ...update }));
            markDirty(true);
        },
        [markDirty]
    );

    const onQueryText = useCallback(
        (value: string) => {
            setQueryText(value);
            markDirty(true);
        },
        [markDirty]
    );

    const onMetadataText = useCallback(
        (value: string) => {
            setMetadataText(value);
            markDirty(true);
        },
        [markDirty]
    );

    const onPreviewErrors = useCallback((errors: QueryParseError[]) => {
        setParseErrors(errors);
        setErrorSource('preview');
    }, []);

    const runPreview = useCallback(() => {
        runIdRef.current += 1;
        setParseErrors([]);
        setErrorSource('preview');
        setPreviewRun({ metadataText, queryText, runId: runIdRef.current });
    }, [metadataText, queryText]);

    const onExecute = useCallback(() => {
        runPreview();
        setActiveTab(PREVIEW_DATA_TAB);
    }, [runPreview]);

    // Opening straight onto Preview Data has to run the query itself: nothing switched to the tab, so onSelectTab
    // never fired, and the pane would sit empty.
    useEffect(() => {
        if (definition && initialTab === PREVIEW_DATA_TAB && !previewRun) runPreview();
    }, [definition, initialTab, previewRun, runPreview]);

    // Switching to the tab runs the query only when there is nothing current to show, matching the ExtJS editor,
    // which skipped the round trip unless an editor was dirty.
    const onSelectTab = useCallback(
        (key: string) => {
            if (
                key === PREVIEW_DATA_TAB &&
                (!previewRun || previewRun.queryText !== queryText || previewRun.metadataText !== metadataText)
            ) {
                runPreview();
            }
            setActiveTab(key);
        },
        [metadataText, previewRun, queryText, runPreview]
    );

    const save = useCallback(
        async (finish: boolean): Promise<void> => {
            setSaving(true);
            setSaveError(undefined);
            setSaved(false);
            try {
                // Send only what this user may change. The server rejects the whole save if it is asked to touch
                // something they can't edit, so a metadata-only save must not carry the properties.
                const editableProperties = definition.canEdit
                    ? {
                          description: properties.description,
                          hidden: properties.hidden,
                          inheritable: properties.inheritable,
                          name: properties.name,
                      }
                    : {};
                const response = await api.saveSourceQuery({
                    ...editableProperties,
                    containerPath,
                    metadataText: definition.canEditMetadata ? metadataText : undefined,
                    queryName: savedName,
                    queryText: definition.canEditSql ? queryText : undefined,
                    schemaName,
                });

                // A rejected save (a duplicate rename, say) comes back without success rather than as an error.
                if (!response.success) {
                    setSaveError('The query could not be saved.');
                    return;
                }

                const name = response.name ?? savedName;
                setSavedName(name);
                setParseErrors(response.parseErrors ?? []);
                setErrorSource('save');
                setParseWarnings(response.parseWarnings ?? []);
                setSaved(true);
                markDirty(false);
                if (finish) onFinish?.(name, definition.executeUrl);
            } catch (e) {
                setSaveError(resolveErrorMessage(e) ?? 'The query could not be saved.');
            } finally {
                setSaving(false);
            }
        },
        [
            api,
            containerPath,
            definition,
            markDirty,
            metadataText,
            onFinish,
            properties,
            queryText,
            savedName,
            schemaName,
        ]
    );

    const onSave = useCallback(() => {
        save(false);
    }, [save]);

    const onSaveAndFinish = useCallback(() => {
        save(true);
    }, [save]);

    // Scoped to the editor rather than the document: these would otherwise intercept Ctrl+S and Ctrl+E anywhere
    // on the page, and Ctrl+E is a text-navigation binding on some platforms.
    const onKeyDown = useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
            const key = event.key.toLowerCase();

            if (event.key === 'Enter') {
                event.preventDefault();
                onExecute();
            } else if (key === SAVE_KEY) {
                event.preventDefault();
                onSave();
            } else if (key === SOURCE_TAB_KEY) {
                event.preventDefault();
                setActiveTab(SQL_SOURCE_TAB);
            }
        },
        [onExecute, onSave]
    );

    const onDeleteClick = useCallback(() => setConfirmingDelete(true), []);
    const onDeleteCancel = useCallback(() => setConfirmingDelete(false), []);
    const onDeleteConfirmed = useCallback(() => {
        setConfirmingDelete(false);
        markDirty(false);
        onDeleted?.();
    }, [markDirty, onDeleted]);

    const previewErrors = useMemo(
        () => (errorSource === 'preview' ? parseErrors : EMPTY_ERRORS),
        [errorSource, parseErrors]
    );
    const editorErrors = useMemo(
        () => (errorSource === 'preview' ? EMPTY_ERRORS : parseErrors),
        [errorSource, parseErrors]
    );
    const sqlErrors = useMemo(() => editorErrors.filter(e => e.type !== 'xml'), [editorErrors]);
    const xmlErrors = useMemo(() => editorErrors.filter(e => e.type === 'xml'), [editorErrors]);

    if (loadError) return <Alert>{loadError}</Alert>;
    if (!definition) return <LoadingSpinner />;

    const { canEdit, canEditMetadata, canEditSql, moduleName, moduleSqlDirectory, sqlEditable } = definition;
    // Metadata is editable independently of the SQL, so a user who can only edit metadata still needs to save.
    const canSave = canEdit || canEditMetadata;
    // isSqlEditable is a property of the query, canEdit of the user; the spec's banner distinguishes them.
    const sqlReadOnly = !canEditSql;

    return (
        <div aria-busy={saving} className="query-editor" onKeyDown={onKeyDown}>
            <Alert role="alert">{saveError}</Alert>
            {saved && parseErrors.length > 0 && <Alert role="alert">Saved with parse errors</Alert>}
            {saved && parseErrors.length === 0 && parseWarnings.length > 0 && (
                <Alert bsStyle="warning" role="status">
                    Saved with warnings
                </Alert>
            )}
            {saved && parseErrors.length === 0 && parseWarnings.length === 0 && (
                <Alert bsStyle="success" role="status">
                    Saved
                </Alert>
            )}
            {!canSave && (
                <Alert bsStyle="warning">
                    {sqlEditable ? 'You do not have permission to edit this query' : 'This query is not editable'}
                </Alert>
            )}
            {moduleName && (
                <Alert bsStyle="warning">
                    This SQL query is defined in the &apos;{moduleName}&apos; module in directory &apos;
                    {moduleSqlDirectory}&apos;. Changes to this query will be reflected in all usages across different
                    folders on the server.
                </Alert>
            )}

            <div className="query-editor__header">
                {showTitle && <h3 className="query-editor__title">Edit {savedName}</h3>}
                <div className="query-editor__header-buttons">
                    {definition.canDelete && (
                        <button className="btn btn-default query-editor__delete" onClick={onDeleteClick} type="button">
                            Delete Query
                        </button>
                    )}
                    <DropdownButton pullRight title="Help">
                        {/* rel is required with target="_blank": without it the opened page keeps a window.opener
                            handle back to this one, and Crawler fails any link that omits it. */}
                        <MenuItem href={getHelpLink('labkeySql')} rel="noopener noreferrer" target="_blank">
                            LabKey SQL Reference
                        </MenuItem>
                        <MenuItem href={getHelpLink('metadataSql')} rel="noopener noreferrer" target="_blank">
                            XML Metadata Reference
                        </MenuItem>
                    </DropdownButton>
                </div>
            </div>

            <QueryPropertiesPanel disabled={!canEdit} onChange={onProperties} properties={properties} />

            <div className="panel panel-default query-editor__panel">
                <div className="panel-body">
                    <Tabs activeKey={activeTab} onSelect={onSelectTab}>
                        <Tab
                            eventKey={SQL_SOURCE_TAB}
                            title={<TabTitle keys="Control+E" label="SQL Source" shortcut="Ctrl+E" />}
                        >
                            {canSave && sqlReadOnly && (
                                <Alert bsStyle="warning" className="query-editor__pane-message">
                                    This query is not editable
                                </Alert>
                            )}
                            <EditorToolbar metadataEditUrl={metadataEditUrl} onExecute={onExecute} />
                            <CodeEditor
                                aria-label="SQL source"
                                editorId={SQL_EDITOR_ID}
                                handleRef={sqlEditorRef}
                                mode="sql"
                                onChange={onQueryText}
                                readOnly={sqlReadOnly}
                                value={queryText}
                            />
                            <QueryEditorErrors editorRef={sqlEditorRef} errors={sqlErrors} />
                        </Tab>
                        <Tab
                            eventKey={PREVIEW_DATA_TAB}
                            title={<TabTitle keys="Control+Enter" label="Preview Data" shortcut="Ctrl+Enter" />}
                        >
                            <EditorToolbar metadataEditUrl={metadataEditUrl} />
                            <QueryEditorErrors editorRef={sqlEditorRef} errors={previewErrors} />
                            {PreviewRenderer && previewRun && (
                                <PreviewRenderer
                                    definition={definition}
                                    metadataText={previewRun.metadataText}
                                    onErrors={onPreviewErrors}
                                    queryText={previewRun.queryText}
                                    runId={previewRun.runId}
                                />
                            )}
                        </Tab>
                        <Tab eventKey={XML_METADATA_TAB} title="XML Metadata">
                            {canSave && !canEditMetadata && (
                                <Alert bsStyle="warning" className="query-editor__pane-message">
                                    This query metadata is not editable
                                </Alert>
                            )}
                            <EditorToolbar metadataEditUrl={metadataEditUrl} onExecute={onExecute} />
                            <CodeEditor
                                aria-label="XML metadata"
                                editorId={METADATA_EDITOR_ID}
                                handleRef={metadataEditorRef}
                                mode="xml"
                                onChange={onMetadataText}
                                readOnly={!canEditMetadata}
                                value={metadataText}
                            />
                            <QueryEditorErrors editorRef={metadataEditorRef} errors={xmlErrors} />
                        </Tab>
                    </Tabs>
                </div>
            </div>

            {confirmingDelete && (
                <DeleteQueryModal
                    api={api}
                    containerPath={containerPath}
                    onCancel={onDeleteCancel}
                    onDeleted={onDeleteConfirmed}
                    queryName={savedName}
                    schemaName={schemaName}
                />
            )}

            {/* Sticky in both hosts, per the spec. Only the submit button's styling differs. */}
            <FormButtons sticky>
                <button className="btn btn-default" onClick={onCancel} type="button">
                    Cancel
                </button>
                {canSave && (
                    <button
                        aria-keyshortcuts="Control+S"
                        className="btn btn-default"
                        disabled={saving}
                        onClick={onSave}
                        title="Save (Ctrl+S)"
                        type="button"
                    >
                        Save
                    </button>
                )}
                {canSave && (
                    <button
                        className={`btn btn-${getSubmitButtonClass()}`}
                        disabled={saving}
                        onClick={onSaveAndFinish}
                        type="button"
                    >
                        Save &amp; Finish
                    </button>
                )}
            </FormButtons>
        </div>
    );
});

QueryEditor.displayName = 'QueryEditor';

interface TabTitleProps {
    keys: string;
    label: string;
    shortcut: string;
}

const TabTitle: FC<TabTitleProps> = memo(({ keys, label, shortcut }) => (
    <span aria-keyshortcuts={keys} title={`${label} (${shortcut})`}>
        {label}
    </span>
));

TabTitle.displayName = 'TabTitle';

interface EditorToolbarProps {
    metadataEditUrl?: string;
    /** Omitted on Preview Data, which is where Execute lands rather than something you run from. */
    onExecute?: () => void;
}

const EditorToolbar: FC<EditorToolbarProps> = memo(({ metadataEditUrl, onExecute }) => (
    <div className="query-editor__toolbar">
        {onExecute && (
            <button
                aria-keyshortcuts="Control+Enter"
                className="btn btn-default query-editor__execute"
                onClick={onExecute}
                title="Execute (Ctrl+Enter)"
                type="button"
            >
                Execute
            </button>
        )}
        <div className="query-editor__toolbar-right">
            {metadataEditUrl && (
                <a className="btn btn-default query-editor__edit-metadata" href={metadataEditUrl}>
                    Edit Metadata
                </a>
            )}
        </div>
    </div>
));

EditorToolbar.displayName = 'EditorToolbar';

interface QueryEditorErrorsProps {
    editorRef: React.MutableRefObject<CodeEditorHandle>;
    errors: QueryParseError[];
}

// Error text comes from the server and is rendered as text, never as markup; the ExtJS editor built this list with
// innerHTML.
const QueryEditorErrors: FC<QueryEditorErrorsProps> = memo(({ editorRef, errors }) => {
    const onClick = useCallback(
        (event: React.MouseEvent<HTMLButtonElement>) => {
            const error = errors[Number(event.currentTarget.dataset.index)];
            if (error?.line) editorRef.current?.select(error.line, error.col ?? 0, error.errorStr?.length ?? 0);
        },
        [editorRef, errors]
    );

    if (!errors?.length) return null;

    return (
        <Alert className="query-editor__errors-alert">
            <ul className="query-editor__errors">
                {errors.map((error, i) => (
                    <li key={i}>
                        {error.line ? (
                            <button
                                aria-label={`Go to ${error.msg}`}
                                className="btn btn-link query-editor__error"
                                data-index={i}
                                onClick={onClick}
                                type="button"
                            >
                                {error.msg}
                            </button>
                        ) : (
                            error.msg
                        )}
                    </li>
                ))}
            </ul>
        </Alert>
    );
});

QueryEditorErrors.displayName = 'QueryEditorErrors';
