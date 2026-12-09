/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, useEffect } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditorView } from '@codemirror/view';
import { __setController, ActionURL } from '@labkey/api';

import { DataPreviewRendererProps, PREVIEW_DATA_TAB, QueryEditor, XML_METADATA_TAB } from './QueryEditor';
import { getQueryEditorTestAPIWrapper, QueryEditorAPIWrapper, SaveQueryResponse } from './APIWrapper';
import { QueryEditorDefinition, QueryParseError } from './models';

const SQL = 'SELECT "Cell Banks".Name FROM "Cell Banks"';
const XML = '<tables><table tableName="MyQuery"/></tables>';
const FROM_ERROR: QueryParseError = { col: 25, errorStr: 'FROM', line: 1, msg: 'Unknown field', type: 'sql' };

function definition(overrides: Partial<QueryEditorDefinition> = {}): QueryEditorDefinition {
    return {
        canDelete: true,
        canEdit: true,
        canEditMetadata: true,
        canEditSql: true,
        description: 'A description',
        hidden: false,
        inheritable: true,
        metadataText: XML,
        name: 'MyQuery',
        parseErrors: [],
        queryText: SQL,
        schemaName: 'samples',
        sqlEditable: true,
        userDefined: true,
        ...overrides,
    };
}

interface RenderOptions {
    /** Anything else is passed through to QueryEditor. */
    [prop: string]: unknown;
    api?: Partial<QueryEditorAPIWrapper>;
    def?: Partial<QueryEditorDefinition>;
    /** Rejects the load with this error instead of resolving a definition. */
    loadError?: Error;
}

/**
 * Renders the editor with every API call resolving to a success, since most tests care about only one of them.
 * The returned api is the wrapper the component was given, for asserting on the calls it made.
 */
function renderEditor({ api: apiOverrides = {}, def = {}, loadError, ...props }: RenderOptions = {}) {
    const api = getQueryEditorTestAPIWrapper(jest.fn, {
        deleteQuery: jest.fn().mockResolvedValue(undefined),
        getQueryDependents: jest.fn().mockResolvedValue([]),
        getQueryEditorDefinition: jest
            .fn()
            .mockImplementation(() => (loadError ? Promise.reject(loadError) : Promise.resolve(definition(def)))),
        saveSourceQuery: jest.fn().mockResolvedValue({ success: true }),
        ...apiOverrides,
    });
    return {
        ...render(<QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" {...props} />),
        api,
    };
}

/** The save tests differ mostly in what the server answers back, so that is the first argument. */
function renderSaving(response: Partial<SaveQueryResponse>, options: RenderOptions = {}) {
    const api = { saveSourceQuery: jest.fn().mockResolvedValue(response), ...options.api };
    return renderEditor({ ...options, api });
}

/** The editor renders a spinner until the definition arrives, so every test waits for the SQL pane first. */
async function ready() {
    await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
}

function sqlEditorValue(): string {
    return window['LABKEY'].CodeMirror.queryText.getValue();
}

function setSql(value: string): void {
    act(() => {
        window['LABKEY'].CodeMirror.queryText.setValue(value);
    });
}

async function clickSave(): Promise<void> {
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
}

/** The text selected in the SQL editor, which is where a jump to a parse error lands. */
function selectedText(): string {
    const view = EditorView.findFromDOM(document.querySelector('.cm-editor'));
    const { from, to } = view.state.selection.main;
    return view.state.doc.sliceString(from, to);
}

/** Records what the host was asked to render, so the tests assert on the contract rather than on a grid. */
function previewSpy() {
    const runs: { metadataText: string; queryText: string; runId: number }[] = [];
    const Renderer: FC<DataPreviewRendererProps> = ({ metadataText, queryText, runId }) => {
        useEffect(() => {
            runs.push({ metadataText, queryText, runId });
            // runId is the trigger, as it is for the real renderer: the text is a snapshot taken with it.
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [runId]);
        return null;
    };
    return { Renderer, runs };
}

/** A preview that reports the given errors as soon as it runs. */
function errorPreview(errors: QueryParseError[]): FC<DataPreviewRendererProps> {
    return ({ onErrors }) => {
        useEffect(() => {
            onErrors(errors);
        }, [onErrors]);
        return null;
    };
}

afterEach(() => {
    delete window['LABKEY'].CodeMirror;
});

describe('QueryEditor', () => {
    test('loads the query and populates source, metadata and properties', async () => {
        renderEditor();
        await ready();

        expect(sqlEditorValue()).toBe(SQL);
        expect(window['LABKEY'].CodeMirror.metadataText.getValue()).toBe(XML);
        expect(screen.getByLabelText(/Name/).closest('input')).toHaveValue('MyQuery');
        expect(screen.getByRole('checkbox', { name: /Available in child folders/ })).toBeChecked();
        expect(screen.getByRole('checkbox', { name: /Hidden from users/ })).not.toBeChecked();
    });

    test('surfaces a load failure instead of an empty editor', async () => {
        renderEditor({ loadError: new Error('boom') });

        await waitFor(() => expect(screen.getByText(/boom|Failed to load the query/)).toBeInTheDocument());
        expect(screen.queryByLabelText('SQL source')).not.toBeInTheDocument();
    });

    test('warns and disables editing when the user lacks permission', async () => {
        renderEditor({ def: { canEdit: false, canEditMetadata: false, canEditSql: false, sqlEditable: true } });

        await waitFor(() =>
            expect(screen.getByText('You do not have permission to edit this query')).toBeInTheDocument()
        );
        expect(screen.queryByText('This query is not editable')).not.toBeInTheDocument();
        expect(screen.getByLabelText(/Name/)).toBeDisabled();
        expect(document.querySelector('.cm-content').getAttribute('aria-readonly')).toBe('true');
    });

    // A query the server marks un-editable gets a different message: the limit is the query, not the user. The
    // ExtJS editor explained a read-only pane in that pane. The top banner only fires when nothing is saveable,
    // so a built-in table -- metadata editable, SQL not -- would otherwise show no reason at all.
    test('explains a read-only SQL pane on a query whose metadata is still editable', async () => {
        renderEditor({ def: { canEdit: false, canEditMetadata: true, canEditSql: false, sqlEditable: false } });
        await ready();

        expect(screen.getByText('This query is not editable')).toBeInTheDocument();
        // Still saveable, so the page-level no-permission banner must not fire and Save must stay.
        expect(screen.queryByText('You do not have permission to edit this query')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    });

    // The pair with the test above: same permissions, and only isSqlEditable decides which reason the banner
    // gives. Asserting the other message is absent is what makes either one a test of the distinction.
    test('distinguishes a non-editable query from a permission problem', async () => {
        // A module-defined query is the real example of one: its SQL lives in a file, and editing it there
        // changes every folder on the server, which the second banner says.
        renderEditor({
            def: {
                canEdit: false,
                canEditMetadata: false,
                canEditSql: false,
                moduleName: 'mymodule',
                moduleSqlDirectory: '/queries/samples',
                sqlEditable: false,
            },
        });
        await waitFor(() => expect(screen.getByText('This query is not editable')).toBeInTheDocument());

        expect(screen.queryByText('You do not have permission to edit this query')).not.toBeInTheDocument();
        expect(screen.getByText(/defined in the 'mymodule' module/)).toBeInTheDocument();
        expect(screen.getByText(/\/queries\/samples/)).toBeInTheDocument();
    });

    test('offers only Cancel to a user who can edit neither the SQL nor the metadata', async () => {
        renderEditor({ def: { canDelete: false, canEdit: false, canEditMetadata: false, canEditSql: false } });
        await ready();

        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Save & Finish' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Delete Query' })).not.toBeInTheDocument();
    });

    // The save path is gated on canSave in the buttons; the shortcut has to honour the same gate or a read-only
    // user can still post a save with nothing in it.
    test('ignores Ctrl+S when the user cannot save', async () => {
        const { api } = renderEditor({ def: { canEdit: false, canEditMetadata: false, canEditSql: false } });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await userEvent.keyboard('{Control>}s{/Control}');

        expect(api.saveSourceQuery).not.toHaveBeenCalled();
    });

    test('hands the host the server execute URL on Save & Finish', async () => {
        const onFinish = jest.fn();
        renderSaving(
            { name: 'MyQuery', success: true },
            { def: { executeUrl: '/labkey/experiment-showSampleType.view?rowId=7' }, onFinish }
        );
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save & Finish' }));

        await waitFor(() =>
            expect(onFinish).toHaveBeenCalledWith('MyQuery', '/labkey/experiment-showSampleType.view?rowId=7')
        );
    });

    // Error text comes from the server; one with no location has nothing to jump to, so it is not a button.
    test('lists each error under the editor it belongs to', async () => {
        renderEditor({
            def: {
                parseErrors: [
                    { col: 1, line: 3, msg: 'Syntax error near "."', type: 'sql' },
                    { line: 1, msg: 'Unexpected element', type: 'xml' },
                    { msg: 'Something went wrong' },
                ],
            },
        });
        await waitFor(() => expect(screen.getByText('Syntax error near "."')).toBeInTheDocument());

        const sqlPane = screen.getByText('Syntax error near "."').closest('.tab-pane');
        expect(screen.getByText('Unexpected element').closest('.tab-pane')).not.toBe(sqlPane);
        expect(screen.getByText('Something went wrong').closest('button')).toBeNull();
    });

    // The ExtJS editor's showErrors() jumped to errors[0] itself; the clickable list is additional. Two errors,
    // so the click lands on the one the load-time jump did not take -- with a single error the editor has
    // already selected it, and the assertion would hold with no click handler at all.
    test('selects the first error on open, and a clicked one on demand', async () => {
        renderEditor({
            // The fixture SQL is one line, so both errors reference line 1.
            def: {
                parseErrors: [{ col: 0, errorStr: 'SELECT', line: 1, msg: 'Unknown table', type: 'sql' }, FROM_ERROR],
            },
        });
        await ready();

        await waitFor(() => expect(selectedText()).toBe('SELECT'));
        // The user did not ask for the load-time jump, so it must not pull focus out from under them mid-page.
        expect(document.activeElement).not.toHaveClass('cm-content');

        await userEvent.click(screen.getByRole('button', { name: 'Go to Unknown field' }));

        await waitFor(() => expect(selectedText()).toBe('FROM'));
    });

    test('switches to XML Metadata when the first error is in the metadata', async () => {
        renderEditor({
            def: {
                metadataText: '<tables></tables>',
                parseErrors: [{ col: 1, errorStr: 'tables', line: 1, msg: 'Bad element', type: 'xml' }],
            },
        });

        await waitFor(() =>
            expect(screen.getByRole('tab', { name: 'XML Metadata' })).toHaveAttribute('aria-selected', 'true')
        );
    });

    // The ExtJS jump is a default, not an override: #metadata and #data say where the user chose to land, and a
    // parse error in the SQL must not bounce them off that tab before they have seen it.
    test('keeps the tab the host asked for when the loaded query has a parse error', async () => {
        renderEditor({ def: { parseErrors: [FROM_ERROR] }, initialTab: XML_METADATA_TAB });
        await waitFor(() => expect(screen.getByLabelText('XML metadata')).toBeInTheDocument());

        expect(screen.getByRole('tab', { name: 'XML Metadata' })).toHaveAttribute('aria-selected', 'true');
        // Still selected underneath, so the error is marked when the user does open SQL Source.
        await waitFor(() => expect(selectedText()).toBe('FROM'));
    });

    // The preview reports its errors on the Preview Data tab, where the SQL editor's pane is mounted but hidden:
    // selecting into it without switching first can neither focus nor scroll, so the click does nothing visible.
    test('clicking a preview error switches to SQL Source and selects it', async () => {
        renderEditor({ dataPreviewRenderer: errorPreview([FROM_ERROR]), initialTab: PREVIEW_DATA_TAB });
        await waitFor(() => expect(screen.getByRole('button', { name: 'Go to Unknown field' })).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Go to Unknown field' }));

        await waitFor(() =>
            expect(screen.getByRole('tab', { name: /SQL Source/ })).toHaveAttribute('aria-selected', 'true')
        );
        await waitFor(() => expect(selectedText()).toBe('FROM'));
    });
});

describe('QueryEditor save', () => {
    test('sends the edited source and properties, and reports success', async () => {
        const { api } = renderEditor();
        await ready();

        setSql('SELECT 1');
        await clickSave();

        await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
        expect(api.saveSourceQuery).toHaveBeenCalledWith(
            expect.objectContaining({ queryName: 'MyQuery', queryText: 'SELECT 1', schemaName: 'samples' })
        );
        // Only a rename needs a reload; doing it on every save would cost a round trip per Save.
        expect(api.getQueryEditorDefinition).toHaveBeenCalledTimes(1);
    });

    // The load effect re-runs on a queryName change, so a host that routes between queries without remounting
    // reloads in place. Anything left over from the previous query would be saved against the wrong name, and
    // its banner and dirty flag would describe a query that is no longer on screen.
    test('leaves nothing of the previous query behind when another one loads', async () => {
        const onDirtyChange = jest.fn();
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest
                .fn()
                .mockImplementation(({ queryName }) =>
                    Promise.resolve(definition({ name: queryName, queryText: `SELECT '${queryName}'` }))
                ),
            saveSourceQuery,
        });
        const props = { api, onCancel: jest.fn(), onDirtyChange, schemaName: 'samples' };
        const { rerender } = render(<QueryEditor {...props} queryName="QueryA" />);
        await waitFor(() => expect(sqlEditorValue()).toBe("SELECT 'QueryA'"));

        // Save to raise the banner, then edit again so the editor is dirty with the banner still up.
        await clickSave();
        await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
        setSql('SELECT 1');
        await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));

        rerender(<QueryEditor {...props} queryName="QueryB" />);

        // Assert only once QueryB has rendered: while the definition is loading the whole editor is a spinner,
        // so a banner check before that would pass no matter what the state held.
        await waitFor(() => expect(sqlEditorValue()).toBe("SELECT 'QueryB'"));
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
        expect(onDirtyChange).toHaveBeenLastCalledWith(false);

        await clickSave();
        await waitFor(() => expect(saveSourceQuery).toHaveBeenCalled());
        expect(saveSourceQuery).toHaveBeenCalledWith(expect.objectContaining({ queryName: 'QueryB' }));
    });

    // Renaming rewrites <table tableName=...> server-side. Keeping the XML the editor loaded would make the next
    // save fail validation against a name the user never typed, with no way out but a page reload.
    test('reloads the metadata after a rename, so the next save still validates', async () => {
        const getQueryEditorDefinition = jest
            .fn()
            .mockResolvedValueOnce(definition())
            .mockResolvedValueOnce(
                definition({ metadataText: '<tables><table tableName="RenamedQuery"/></tables>', name: 'RenamedQuery' })
            );
        const { api } = renderSaving({ name: 'RenamedQuery', success: true }, { api: { getQueryEditorDefinition } });
        await ready();

        await userEvent.clear(screen.getByLabelText(/Name/));
        await userEvent.type(screen.getByLabelText(/Name/), 'RenamedQuery');
        await clickSave();

        await waitFor(() =>
            expect(getQueryEditorDefinition).toHaveBeenLastCalledWith(
                expect.objectContaining({ queryName: 'RenamedQuery' })
            )
        );
        await waitFor(() =>
            expect(window['LABKEY'].CodeMirror.metadataText.getValue()).toContain('tableName="RenamedQuery"')
        );
        // The next save has to go to the new name, not the one the editor mounted with.
        await clickSave();
        expect(api.saveSourceQuery).toHaveBeenLastCalledWith(expect.objectContaining({ queryName: 'RenamedQuery' }));
    });

    // The ExtJS editor cleared its save status after 5s; leaving it up forever is a regression, and the
    // parse-error list under the code is separate and must survive.
    test('clears the saved banner after five seconds, leaving the error list', async () => {
        jest.useFakeTimers();
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        try {
            renderSaving({ parseErrors: [{ line: 1, msg: 'Syntax error', type: 'sql' }], success: true });
            await ready();

            await user.click(screen.getByRole('button', { name: 'Save' }));
            await waitFor(() => expect(screen.getByText('Saved with parse errors')).toBeInTheDocument());

            act(() => {
                jest.advanceTimersByTime(5000);
            });

            expect(screen.queryByText('Saved with parse errors')).not.toBeInTheDocument();
            expect(screen.getByRole('button', { name: /Syntax error/ })).toBeInTheDocument();
        } finally {
            jest.useRealTimers();
        }
    });

    test('reports a save that parsed badly, and jumps to the first error', async () => {
        renderSaving({ parseErrors: [FROM_ERROR], success: true });
        await ready();

        await clickSave();

        await waitFor(() => expect(screen.getByText('Saved with parse errors')).toBeInTheDocument());
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
        await waitFor(() => expect(selectedText()).toBe('FROM'));
        // The save is a user action, so unlike the load-time jump this one does take focus.
        await waitFor(() => expect(document.activeElement).toHaveClass('cm-content'));
    });

    // Both ways a rename can be refused. The rejection is how it actually arrives -- the API returns 400 with
    // the server's own message -- while success:false carries no message and is the one easy to read as a save.
    test('reports a refused save rather than reporting it saved', async () => {
        const taken = 'A query or table with the name "Taken" already exists.';
        const { unmount } = renderEditor({
            api: { saveSourceQuery: jest.fn().mockRejectedValue({ exception: taken }) },
        });
        await ready();
        await clickSave();
        await waitFor(() => expect(screen.getByText(taken)).toBeInTheDocument());
        unmount();

        renderSaving({ success: false });
        await ready();
        await clickSave();

        await waitFor(() => expect(screen.getByText('The query could not be saved.')).toBeInTheDocument());
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    });

    // The server rejects the whole save if it is asked to touch anything the user can't edit, so each save has to
    // carry only their editable fields: sending the properties turned every metadata edit on a built-in table
    // into "Edit permissions are required".
    test('sends only the fields the user may edit', async () => {
        const cases = [
            { absent: ['queryText', 'metadataText'], def: { canEditMetadata: false, canEditSql: false } },
            {
                absent: ['name', 'description', 'inheritable', 'hidden'],
                def: { canEdit: false, canEditMetadata: true, canEditSql: false },
                present: ['metadataText'],
            },
        ];

        for (const { absent, def, present = [] } of cases) {
            const { api, unmount } = renderEditor({ def });
            await ready();

            await clickSave();

            await waitFor(() => expect(api.saveSourceQuery).toHaveBeenCalled());
            const sent = (api.saveSourceQuery as jest.Mock).mock.calls[0][0];
            absent.forEach(field => expect(sent[field]).toBeUndefined());
            present.forEach(field => expect(sent[field]).toBeDefined());
            unmount();
        }
    });

    // The host navigates from onFinish/onDeleted in the same tick, so it has to have been told the editor is
    // clean before that call lands, or its unload guard warns about changes that were just saved.
    test('reports dirty state, and clears it before the host navigates', async () => {
        const calls: string[] = [];
        renderSaving(
            { name: 'MyQuery', success: true },
            {
                onDirtyChange: jest.fn((dirty: boolean) => calls.push(`dirty:${dirty}`)),
                onFinish: jest.fn(() => calls.push('finish')),
            }
        );
        await ready();
        setSql('SELECT 2');

        await userEvent.click(screen.getByRole('button', { name: 'Save & Finish' }));

        await waitFor(() => expect(calls).toContain('finish'));
        expect(calls).toEqual(['dirty:true', 'dirty:false', 'finish']);
    });
});

describe('QueryEditor preview', () => {
    // A #data fragment opens the tab without anything having switched to it, so the run has to be kicked off on
    // load or the pane sits empty.
    test('runs the preview when it opens directly on Preview Data', async () => {
        const { Renderer, runs } = previewSpy();
        renderEditor({ dataPreviewRenderer: Renderer, initialTab: PREVIEW_DATA_TAB });
        await ready();

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(screen.getByRole('tab', { name: 'Preview Data' })).toHaveAttribute('aria-selected', 'true');
    });

    test('Execute previews the edited source and switches to Preview Data', async () => {
        const { Renderer, runs } = previewSpy();
        renderEditor({ dataPreviewRenderer: Renderer });
        await ready();
        // Nothing has asked for a preview yet, so the editor must not have run the query on load.
        expect(runs).toHaveLength(0);

        setSql('SELECT 42');
        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(runs[0].queryText).toBe('SELECT 42');
        expect(screen.getByRole('tab', { name: 'Preview Data' })).toHaveAttribute('aria-selected', 'true');
    });

    // The ExtJS editor skipped the round trip unless an editor was dirty; switching tabs should not re-query.
    test('re-runs on switching to Preview Data only when the query changed', async () => {
        const { Renderer, runs } = previewSpy();
        renderEditor({ dataPreviewRenderer: Renderer });
        await ready();

        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));
        await waitFor(() => expect(runs).toHaveLength(1));
        await userEvent.click(screen.getByRole('tab', { name: 'SQL Source' }));
        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));
        expect(runs).toHaveLength(1);

        await userEvent.click(screen.getByRole('tab', { name: 'SQL Source' }));
        setSql('SELECT 7');
        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));

        await waitFor(() => expect(runs).toHaveLength(2));
        expect(runs[1].queryText).toBe('SELECT 7');
    });

    test('Execute re-runs even when nothing changed', async () => {
        const { Renderer, runs } = previewSpy();
        renderEditor({ dataPreviewRenderer: Renderer });
        await ready();

        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);
        await waitFor(() => expect(runs).toHaveLength(1));
        await userEvent.click(screen.getByRole('tab', { name: 'SQL Source' }));
        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(runs).toHaveLength(2));
        expect(runs[1].runId).not.toBe(runs[0].runId);
    });

    // A failed preview must say why on the tab the user is looking at, not leave it blank. These are the one case
    // that must not jump to the source: that would undo the Execute the user just asked for.
    test('surfaces preview errors on the Preview Data tab', async () => {
        const { container } = renderEditor({
            dataPreviewRenderer: errorPreview([{ line: 3, msg: 'Syntax error near "."', type: 'sql' }]),
        });
        await ready();

        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        // Scoped to each pane: the routing that puts preview errors here and nowhere else is the behaviour, and
        // an unscoped getAllByText would pass just as well with them listed under the SQL editor.
        const preview = within(container.querySelector('[id$="-pane-previewData"]') as HTMLElement);
        const source = within(container.querySelector('[id$="-pane-sqlSource"]') as HTMLElement);
        await waitFor(() => expect(preview.getByText('Syntax error near "."')).toBeInTheDocument());
        expect(source.queryByText('Syntax error near "."')).toBeNull();
        expect(screen.getByRole('tab', { name: 'Preview Data' })).toHaveAttribute('aria-selected', 'true');
    });
});

describe('QueryEditor delete', () => {
    test('deletes after confirmation and tells the host', async () => {
        const calls: string[] = [];
        const { api } = renderEditor({
            onDeleted: jest.fn(() => calls.push('deleted')),
            onDirtyChange: jest.fn((dirty: boolean) => calls.push(`dirty:${dirty}`)),
        });
        await ready();
        setSql('SELECT 2');

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        expect(screen.getByText("Are you sure you want to delete the query 'MyQuery'?")).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Yes, Delete' }));

        await waitFor(() => expect(calls).toContain('deleted'));
        expect(api.deleteQuery).toHaveBeenCalledWith(
            expect.objectContaining({ queryName: 'MyQuery', schemaName: 'samples' })
        );
        // Clean before the host navigates, or its unload guard warns about a query that no longer exists.
        expect(calls).toEqual(['dirty:true', 'dirty:false', 'deleted']);
    });

    test('Cancel closes the modal without deleting', async () => {
        const onDeleted = jest.fn();
        const { api } = renderEditor({ onDeleted });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        // The sticky footer has a Cancel too, so scope to the modal.
        const modal = within(document.querySelector('.modal-content') as HTMLElement);
        await userEvent.click(modal.getByRole('button', { name: 'Cancel' }));

        await waitFor(() =>
            expect(screen.queryByText("Are you sure you want to delete the query 'MyQuery'?")).not.toBeInTheDocument()
        );
        expect(api.deleteQuery).not.toHaveBeenCalled();
        expect(onDeleted).not.toHaveBeenCalled();
    });

    test('warns about what depends on the query', async () => {
        renderEditor({ api: { getQueryDependents: jest.fn().mockResolvedValue(['samples.Derived', 'A grid view']) } });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));

        await waitFor(() => expect(screen.getByText('samples.Derived')).toBeInTheDocument());
        expect(screen.getByText('The following depend upon this query:')).toBeInTheDocument();
    });

    // The dependents list is advisory; failing to load it must not block a delete the user is entitled to make.
    test('still allows deleting when the dependents lookup fails', async () => {
        const onDeleted = jest.fn();
        const { api } = renderEditor({
            api: { getQueryDependents: jest.fn().mockRejectedValue(new Error('boom')) },
            onDeleted,
        });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        await userEvent.click(screen.getByRole('button', { name: 'Yes, Delete' }));

        await waitFor(() => expect(onDeleted).toHaveBeenCalled());
        expect(api.deleteQuery).toHaveBeenCalled();
    });

    test('reports a failed delete and keeps the modal open', async () => {
        const onDeleted = jest.fn();
        renderEditor({
            api: { deleteQuery: jest.fn().mockRejectedValue({ exception: 'This query can not be deleted.' }) },
            onDeleted,
        });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        await userEvent.click(screen.getByRole('button', { name: 'Yes, Delete' }));

        await waitFor(() => expect(screen.getByText('This query can not be deleted.')).toBeInTheDocument());
        expect(onDeleted).not.toHaveBeenCalled();
    });
});

describe('QueryEditor chrome', () => {
    // isApp() reads the controller, so the footer test below sets it. Put it back, or it changes how every later
    // test renders.
    const defaultController = ActionURL.getController();
    afterEach(() => {
        __setController(defaultController);
    });

    // One Help menu, in the page header beside Delete Query, per the spec's "move to the top right". rel is
    // required with target="_blank": without it the opened page keeps a window.opener handle back to this one,
    // and Crawler fails any link that omits it.
    test('offers one Help menu with both references, opening them safely', async () => {
        const { container } = renderEditor();
        await ready();
        const header = container.querySelector('.query-editor__header');
        expect(header.textContent).toContain('Help');

        await userEvent.click(screen.getByRole('button', { name: /Help/ }));

        expect(screen.getByText('LabKey SQL Reference')).toBeInTheDocument();
        expect(screen.getByText('XML Metadata Reference')).toBeInTheDocument();
        const external = Array.from(container.querySelectorAll('a[target="_blank"]'));
        expect(external).toHaveLength(2);
        external.forEach(a => {
            const rel = (a.getAttribute('rel') ?? '').split(/\s+/);
            expect(rel).toContain('noopener');
            expect(rel).toContain('noreferrer');
        });
    });

    // Green is app styling; LabKey Server's themed primary class is the orange button in the mockup. The footer
    // is sticky in both, per the spec -- only the submit button's class varies, via getSubmitButtonClass().
    test('uses the themed submit button outside an app and the app one inside', async () => {
        __setController('query');
        const { container, unmount } = renderEditor();
        await ready();
        expect(screen.getByRole('button', { name: 'Save & Finish' })).toHaveClass('btn-primary');
        expect(container.querySelector('.form-buttons')).toHaveClass('form-buttons--sticky');
        unmount();

        __setController('sampleManager');
        renderEditor();
        await ready();
        expect(screen.getByRole('button', { name: 'Save & Finish' })).toHaveClass('btn-success');
    });

    // The metadata editor sends users back here with #metadata, and the host maps that to a tab. Landing on SQL
    // Source instead strands anyone editing a built-in table, whose SQL is read-only.
    test('opens on the tab the host asks for, and on SQL Source when it asks for nothing', async () => {
        const { unmount } = renderEditor({ initialTab: XML_METADATA_TAB });
        await ready();
        expect(screen.getByRole('tab', { name: 'XML Metadata' })).toHaveAttribute('aria-selected', 'true');
        unmount();

        renderEditor();
        await ready();
        expect(screen.getByRole('tab', { name: 'SQL Source' })).toHaveAttribute('aria-selected', 'true');
    });

    // Both the visible tooltip and the announced shortcut, on each control that has one: a shortcut nobody can
    // discover is as good as missing.
    test('shows and announces each shortcut on the control it runs', async () => {
        const { container } = renderEditor();
        await ready();
        // Execute belongs on the tabs you run *from*, not on the one it lands on.
        expect(container.querySelectorAll('.query-editor__execute')).toHaveLength(2);
        expect(container.querySelector('[id$="-pane-previewData"]').querySelector('.query-editor__execute')).toBeNull();

        const controls: [HTMLElement, string, string][] = [
            [screen.getAllByRole('button', { name: 'Execute' })[0], 'Execute (Ctrl+Enter)', 'Control+Enter'],
            [screen.getByRole('button', { name: 'Save' }), 'Save (Ctrl+S)', 'Control+S'],
            [screen.getByText('SQL Source'), 'SQL Source (Ctrl+E)', 'Control+E'],
            [screen.getByText('Preview Data'), 'Preview Data (Ctrl+Enter)', 'Control+Enter'],
        ];

        controls.forEach(([control, title, keys]) => {
            expect(control).toHaveAttribute('title', title);
            expect(control).toHaveAttribute('aria-keyshortcuts', keys);
        });
    });

    // The host builds this URL from a name it cannot refresh on its own, so a rename has to flow back into it or
    // Edit Metadata points at a query that no longer exists.
    test('shows Edit Metadata on every tab, rebuilt after a rename', async () => {
        const { container } = renderSaving(
            { name: 'RenamedQuery', success: true },
            { metadataEditUrl: (name: string) => `/labkey/query-metadataQuery.view?queryName=${name}` }
        );
        await ready();
        const links = container.querySelectorAll('.query-editor__edit-metadata');
        expect(links).toHaveLength(3);
        expect(links[0]).toHaveAttribute('href', '/labkey/query-metadataQuery.view?queryName=MyQuery');

        await clickSave();

        await waitFor(() =>
            expect(container.querySelector('.query-editor__edit-metadata')).toHaveAttribute(
                'href',
                '/labkey/query-metadataQuery.view?queryName=RenamedQuery'
            )
        );
    });

    // CodeMirror's defaultKeymap binds Mod-Enter to insertBlankLine and only preventDefaults, so without the
    // higher-precedence binding that consumes it, running the query would edit the SQL on the way past.
    test('Ctrl+Enter inside the editor executes without touching the document', async () => {
        const { Renderer, runs } = previewSpy();
        renderEditor({ dataPreviewRenderer: Renderer });
        await ready();
        const before = sqlEditorValue();

        await userEvent.click(screen.getByLabelText('SQL source'));
        await userEvent.keyboard('{Control>}{Enter}{/Control}');

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(sqlEditorValue()).toBe(before);
        expect(screen.getByRole('tab', { name: /Preview Data/ })).toHaveAttribute('aria-selected', 'true');
    });

    // Executing hides the pane the Execute button lives in, and the browser blurs an element that becomes
    // display:none, so without somewhere to put focus the user is dumped back at the top of the page.
    test('moves focus to the results instead of dropping it when Execute hides the pane', async () => {
        renderEditor({ dataPreviewRenderer: () => null });
        await ready();

        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(document.activeElement).toHaveClass('query-editor__results'));
    });

    // Driven from the Name field rather than the code editor, which has its own keymap.
    test('Ctrl+E returns to SQL Source and Ctrl+S saves', async () => {
        const { api } = renderEditor();
        await ready();
        await userEvent.click(screen.getByRole('tab', { name: /XML Metadata/ }));
        expect(screen.getByRole('tab', { name: /XML Metadata/ })).toHaveAttribute('aria-selected', 'true');

        await userEvent.click(screen.getByLabelText(/Name/));
        await userEvent.keyboard('{Control>}e{/Control}');
        expect(screen.getByRole('tab', { name: /SQL Source/ })).toHaveAttribute('aria-selected', 'true');

        await userEvent.keyboard('{Control>}s{/Control}');

        await waitFor(() => expect(api.saveSourceQuery).toHaveBeenCalled());
    });
});
