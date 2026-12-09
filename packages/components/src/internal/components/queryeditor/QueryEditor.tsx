/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, KeyboardEvent, memo, MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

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

/** Targets for each editor's aria-errormessage, so the error list is announced as that textbox's error. */
const SQL_ERRORS_ID = 'query-editor-sql-errors';
const XML_ERRORS_ID = 'query-editor-xml-errors';

export interface DataPreviewRendererProps {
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
    dataPreviewRenderer?: FC<DataPreviewRendererProps>;
    /**
     * Which tab to open on. The host decides, because the convention that selects it is the host's: LabKey Server
     * arrives from the metadata editor with a #metadata fragment.
     */
    initialTab?: QueryEditorTab;
    /**
     * Builds the "Edit Metadata" URL for the query's current name. A function rather than a string because a
     * rename changes the name under the host, which only learns the new one from onFinish.
     */
    metadataEditUrl?: (queryName: string) => string;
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
        dataPreviewRenderer: DataPreviewRenderer,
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
    // The name the query is saved under, which a rename changes out from under the queryName prop. The load
    // effect sets it; until then definition is undefined and the editor renders a spinner, so nothing can save.
    const [savedName, setSavedName] = useState<string>(queryName);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    // An error the user clicked, handled by an effect rather than inline: the jump has to switch tabs first, and a
    // select() into a pane that is still hidden can neither focus nor scroll.
    const [requestedError, setRequestedError] = useState<QueryParseError>(undefined);
    const [previewRun, setPreviewRun] = useState<PreviewRun>(undefined);
    const previewPaneRef = useRef<HTMLDivElement>(null);
    const [pendingPreviewFocus, setPendingPreviewFocus] = useState(false);
    const [errorSource, setErrorSource] = useState<'load' | 'preview' | 'save'>('load');
    const runIdRef = useRef(0);
    const jumpedToError = useRef<QueryParseError>(undefined);

    const onDirtyChangeRef = useRef(onDirtyChange);
    onDirtyChangeRef.current = onDirtyChange;

    const markDirty = useCallback((value: boolean) => {
        if (dirtyRef.current === value) return;
        dirtyRef.current = value;
        onDirtyChangeRef.current?.(value);
    }, []);

    useEffect(() => {
        let cancelled = false;

        (async () => {
            setLoadError(undefined);
            setDefinition(undefined);
            // This effect re-runs when queryName or schemaName changes, so everything below belongs to the query
            // being replaced. Leaving savedName behind would post the newly loaded text under the old name.
            setSavedName(queryName);
            setSaveError(undefined);
            setSaved(false);
            setParseWarnings([]);
            setPreviewRun(undefined);
            setConfirmingDelete(false);
            setRequestedError(undefined);
            jumpedToError.current = undefined;
            markDirty(false);
            try {
                const loaded = await api.getQueryEditorDefinition({ containerPath, queryName, schemaName });
                if (cancelled) return;
                setDefinition(loaded);
                // The server's spelling, which a case-insensitive lookup can differ from.
                setSavedName(loaded.name ?? queryName);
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
    }, [api, containerPath, markDirty, queryName, schemaName]);

    // Selecting in a hidden pane cannot scroll it into view, so with takeTab this switches instead and returns
    // false, leaving the caller's effect to run again on the new tab.
    const selectError = useCallback(
        (error: QueryParseError, focus: boolean, takeTab: boolean): boolean => {
            const tab = error.type === 'xml' ? XML_METADATA_TAB : SQL_SOURCE_TAB;
            if (takeTab && activeTab !== tab) {
                setActiveTab(tab);
                return false;
            }
            const editorRef = error.type === 'xml' ? metadataEditorRef : sqlEditorRef;
            editorRef.current?.select(error.line, error.col ?? 0, error.errorStr?.length ?? 0, focus);
            return true;
        },
        [activeTab]
    );

    // The ExtJS editor's showErrors() called gotoError(errors[0]) whenever it displayed any, switching to the
    // offending editor and selecting the text. Preview errors are the exception: the spec keeps those on the
    // Preview Data tab rather than jumping away from the grid the user just asked for.
    useEffect(() => {
        if (errorSource === 'preview') return;

        const error = parseErrors.find(e => e.line);
        if (!error || jumpedToError.current === error) return;

        // A save is the user asking for the jump, so it takes both the tab and the focus. On load the host's
        // choice wins instead: arriving on #metadata or #data means the user said where to land, and only the
        // default tab means they expressed no preference. Either way the error is still selected underneath, so
        // it is marked when they do visit, and focus stays where they left it.
        const fromSave = errorSource !== 'load';
        if (selectError(error, fromSave, fromSave || initialTab === SQL_SOURCE_TAB)) jumpedToError.current = error;
    }, [errorSource, initialTab, parseErrors, selectError]);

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
        setPendingPreviewFocus(true);
        setActiveTab(PREVIEW_DATA_TAB);
    }, [runPreview]);

    // Executing hides the pane holding the Execute button (or the editor Ctrl+Enter came from), and a focused
    // element that becomes display:none is blurred, dropping focus to the body. Move it to the results instead,
    // once the pane they live in is the active one. Self-clearing, so a later manual tab click doesn't steal it.
    useEffect(() => {
        if (!pendingPreviewFocus || activeTab !== PREVIEW_DATA_TAB) return;
        setPendingPreviewFocus(false);
        previewPaneRef.current?.focus();
    }, [activeTab, pendingPreviewFocus]);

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
                const renamed = name !== savedName;
                setSavedName(name);
                setParseErrors(response.parseErrors ?? []);
                setErrorSource('save');
                setParseWarnings(response.parseWarnings ?? []);
                setSaved(true);
                markDirty(false);
                if (finish) {
                    onFinish?.(name, definition.executeUrl);
                } else if (renamed) {
                    // A rename rewrites <table tableName=...> server-side. Keeping the old XML here would fail the
                    // next save against a name the user never typed, with no way out but a reload.
                    // Its own catch: the save already succeeded, so a failure here must not read as a failed save.
                    try {
                        const reloaded = await api.getQueryEditorDefinition({
                            containerPath,
                            queryName: name,
                            schemaName,
                        });
                        setMetadataText(reloaded.metadataText ?? '');
                        setDefinition(reloaded);
                        setProperties(current => ({ ...current, name: reloaded.name }));
                    } catch {
                        setSaveError(
                            'The query was saved under its new name, but the editor could not be refreshed. Reload the page before saving again.'
                        );
                    }
                }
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

    const canSave = !!definition && (definition.canEdit || definition.canEditMetadata);

    const onSave = useCallback(() => {
        save(false);
    }, [save]);

    const onSaveAndFinish = useCallback(() => {
        save(true);
    }, [save]);

    // Scoped to the editor rather than the document: these would otherwise intercept Ctrl+S and Ctrl+E anywhere
    // on the page, and Ctrl+E is a text-navigation binding on some platforms.
    const onKeyDown = useCallback(
        (event: KeyboardEvent<HTMLDivElement>) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
            const key = event.key.toLowerCase();
            // CodeMirror's default keymap binds Ctrl+E to cursorLineEnd and preventDefaults it, but lets it bubble,
            // so without this a caret move inside either editor would also switch tabs.
            const inCodeEditor = !!(event.target as HTMLElement).closest?.('.cm-content');

            if (event.key === 'Enter') {
                event.preventDefault();
                onExecute();
            } else if (key === SAVE_KEY) {
                event.preventDefault();
                if (canSave && !saving) onSave();
            } else if (key === SOURCE_TAB_KEY && !inCodeEditor) {
                event.preventDefault();
                setActiveTab(SQL_SOURCE_TAB);
            }
        },
        [canSave, onExecute, onSave, saving]
    );

    const onDeleteClick = useCallback(() => setConfirmingDelete(true), []);
    const onDeleteCancel = useCallback(() => setConfirmingDelete(false), []);
    const onDeleteConfirmed = useCallback(() => {
        setConfirmingDelete(false);
        markDirty(false);
        onDeleted?.();
    }, [markDirty, onDeleted]);

    useEffect(() => {
        if (requestedError && selectError(requestedError, true, true)) setRequestedError(undefined);
    }, [requestedError, selectError]);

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
    // Built from the saved name, so a rename flows through to every tab's link.
    const editMetadataUrl = metadataEditUrl?.(savedName);
    // isSqlEditable is a property of the query, canEdit of the user; the spec's banner distinguishes them.
    const sqlReadOnly = !canEditSql;

    return (
        <div aria-busy={saving} className="query-editor" onKeyDown={onKeyDown}>
            <Alert className="query-editor__save-error" role="alert">
                {saveError}
            </Alert>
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
                            <EditorToolbar metadataEditUrl={editMetadataUrl} onExecute={onExecute} />
                            <CodeEditor
                                aria-errormessage={SQL_ERRORS_ID}
                                aria-label="SQL source"
                                editorId={SQL_EDITOR_ID}
                                handleRef={sqlEditorRef}
                                invalid={sqlErrors.length > 0}
                                mode="sql"
                                onChange={onQueryText}
                                readOnly={sqlReadOnly}
                                value={queryText}
                            />
                            <QueryEditorErrors errors={sqlErrors} id={SQL_ERRORS_ID} onSelect={setRequestedError} />
                        </Tab>
                        <Tab
                            eventKey={PREVIEW_DATA_TAB}
                            title={<TabTitle keys="Control+Enter" label="Preview Data" shortcut="Ctrl+Enter" />}
                        >
                            <EditorToolbar metadataEditUrl={editMetadataUrl} />
                            <div
                                aria-label="Query results"
                                className="query-editor__results"
                                ref={previewPaneRef}
                                tabIndex={-1}
                            >
                                <QueryEditorErrors errors={previewErrors} onSelect={setRequestedError} />
                                {DataPreviewRenderer && previewRun && (
                                    <DataPreviewRenderer
                                        definition={definition}
                                        metadataText={previewRun.metadataText}
                                        onErrors={onPreviewErrors}
                                        queryText={previewRun.queryText}
                                        runId={previewRun.runId}
                                    />
                                )}
                            </div>
                        </Tab>
                        <Tab eventKey={XML_METADATA_TAB} title="XML Metadata">
                            {canSave && !canEditMetadata && (
                                <Alert bsStyle="warning" className="query-editor__pane-message">
                                    This query metadata is not editable
                                </Alert>
                            )}
                            <EditorToolbar metadataEditUrl={editMetadataUrl} onExecute={onExecute} />
                            <CodeEditor
                                aria-errormessage={XML_ERRORS_ID}
                                aria-label="XML metadata"
                                editorId={METADATA_EDITOR_ID}
                                handleRef={metadataEditorRef}
                                invalid={xmlErrors.length > 0}
                                mode="xml"
                                onChange={onMetadataText}
                                readOnly={!canEditMetadata}
                                value={metadataText}
                            />
                            <QueryEditorErrors errors={xmlErrors} id={XML_ERRORS_ID} onSelect={setRequestedError} />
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
    errors: QueryParseError[];
    id?: string;
    /** Reports the clicked error up to the owner, which switches to its tab before selecting it. */
    onSelect: (error: QueryParseError) => void;
}

// Error text comes from the server and is rendered as text, never as markup; the ExtJS editor built this list with
// innerHTML.
const QueryEditorErrors: FC<QueryEditorErrorsProps> = memo(({ errors, id, onSelect }) => {
    const onClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const error = errors[Number(event.currentTarget.dataset.index)];
            if (error?.line) onSelect(error);
        },
        [errors, onSelect]
    );

    if (!errors?.length) return null;

    return (
        <Alert className="query-editor__errors-alert">
            <ul className="query-editor__errors" id={id}>
                {errors.map((error, i) => (
                    <li key={`${error.type}-${error.line}-${error.col}-${error.msg}`}>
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
