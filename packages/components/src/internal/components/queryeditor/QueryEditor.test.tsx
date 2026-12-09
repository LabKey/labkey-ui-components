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
import { getQueryEditorTestAPIWrapper, QueryEditorAPIWrapper } from './APIWrapper';
import { QueryEditorDefinition } from './models';

const SQL = 'SELECT "Cell Banks".Name FROM "Cell Banks"';
const XML = '<tables><table tableName="MyQuery"/></tables>';

function definition(overrides: Partial<QueryEditorDefinition> = {}): QueryEditorDefinition {
    return {
        canDelete: true,
        canEdit: true,
        canEditMetadata: true,
        canEditSql: true,
        description: 'A description',
        hidden: false,
        inheritable: true,
        metadataEditable: true,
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

function renderEditor(def: Partial<QueryEditorDefinition> = {}, loadError?: Error) {
    const api = getQueryEditorTestAPIWrapper(jest.fn, {
        getQueryEditorDefinition: jest
            .fn()
            .mockImplementation(() => (loadError ? Promise.reject(loadError) : Promise.resolve(definition(def)))),
    });
    return render(<QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" />);
}

function sqlEditorValue(): string {
    return window['LABKEY'].CodeMirror.queryText.getValue();
}

/** The text selected in the SQL editor, which is where a jump to a parse error lands. */
function selectedText(): string {
    const view = EditorView.findFromDOM(document.querySelector('.cm-editor'));
    const { from, to } = view.state.selection.main;
    return view.state.doc.sliceString(from, to);
}

describe('QueryEditor', () => {
    afterEach(() => {
        delete window['LABKEY'].CodeMirror;
    });

    test('loads the query and populates source, metadata and properties', async () => {
        renderEditor();

        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
        expect(sqlEditorValue()).toBe(SQL);
        expect(window['LABKEY'].CodeMirror.metadataText.getValue()).toBe(XML);
        expect(screen.getByLabelText(/Name/).closest('input')).toHaveValue('MyQuery');
        expect(screen.getByRole('checkbox', { name: /Available in child folders/ })).toBeChecked();
        expect(screen.getByRole('checkbox', { name: /Hidden from users/ })).not.toBeChecked();
    });

    test('renders the three tabs with the spec names and order', async () => {
        renderEditor();
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        const tabs = screen.getAllByRole('tab').map(t => t.textContent);
        expect(tabs).toEqual(['SQL Source', 'Preview Data', 'XML Metadata']);
    });

    test('warns and disables editing when the user lacks permission', async () => {
        renderEditor({ canEdit: false, canEditMetadata: false, canEditSql: false, sqlEditable: true });

        await waitFor(() =>
            expect(screen.getByText('You do not have permission to edit this query')).toBeInTheDocument()
        );
        expect(screen.getByLabelText(/Name/)).toBeDisabled();
        expect(document.querySelector('.cm-content').getAttribute('aria-readonly')).toBe('true');
    });

    // A query the server marks un-editable gets a different message: the limit is the query, not the user.
    // The ExtJS editor explained a read-only pane in that pane. The top banner only fires when nothing is
    // saveable, so a built-in table -- metadata editable, SQL not -- would otherwise show no reason at all.
    test('explains a read-only SQL pane on a query whose metadata is still editable', async () => {
        renderEditor({ canEdit: false, canEditMetadata: true, canEditSql: false, sqlEditable: false });
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        expect(screen.getByText('This query is not editable')).toBeInTheDocument();
        expect(screen.queryByText('You do not have permission to edit this query')).not.toBeInTheDocument();
        // Still saveable, so the page-level no-permission banner must not fire.
        expect(screen.queryByText('You do not have permission to edit this query')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    });

    test('hands the host the server execute URL on Save & Finish', async () => {
        const onFinish = jest.fn();
        const saveSourceQuery = jest.fn().mockResolvedValue({ name: 'MyQuery', success: true });
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest
                .fn()
                .mockResolvedValue(definition({ executeUrl: '/labkey/experiment-showSampleType.view?rowId=7' })),
            saveSourceQuery,
        });
        render(
            <QueryEditor api={api} onCancel={jest.fn()} onFinish={onFinish} queryName="MyQuery" schemaName="samples" />
        );
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Save & Finish' }));

        await waitFor(() =>
            expect(onFinish).toHaveBeenCalledWith('MyQuery', '/labkey/experiment-showSampleType.view?rowId=7')
        );
    });

    test('distinguishes a non-editable query from a permission problem', async () => {
        renderEditor({ canEdit: false, canEditMetadata: false, canEditSql: false, sqlEditable: false });
        await waitFor(() => expect(screen.getByText('This query is not editable')).toBeInTheDocument());
    });

    test('warns that a module-defined query is shared across folders', async () => {
        renderEditor({ moduleName: 'mymodule', moduleSqlDirectory: '/queries/samples' });

        await waitFor(() => expect(screen.getByText(/defined in the 'mymodule' module/)).toBeInTheDocument());
        expect(screen.getByText(/\/queries\/samples/)).toBeInTheDocument();
    });

    test('shows SQL parse errors under the SQL editor and XML errors under the metadata editor', async () => {
        renderEditor({
            parseErrors: [
                { col: 1, line: 3, msg: 'Syntax error near "."', type: 'sql' },
                { line: 1, msg: 'Unexpected element', type: 'xml' },
            ],
        });

        await waitFor(() => expect(screen.getByText('Syntax error near "."')).toBeInTheDocument());
        const sqlPane = screen.getByText('Syntax error near "."').closest('.tab-pane');
        const xmlPane = screen.getByText('Unexpected element').closest('.tab-pane');
        expect(sqlPane).not.toBe(xmlPane);
    });

    // The error list is the only way to reach a parse error's location; if the click stops wiring through, the
    // editor silently becomes a list of messages you have to find by hand.
    // The ExtJS editor's showErrors() jumped to the first error itself; the clickable list is additional.
    test('selects the first error on open, without a click', async () => {
        renderEditor({
            parseErrors: [{ col: 25, errorStr: 'FROM', line: 1, msg: 'Unknown field', type: 'sql' }],
        });
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await waitFor(() => {
            const view = EditorView.findFromDOM(document.querySelector('.cm-editor'));
            const { from, to } = view.state.selection.main;
            expect(view.state.doc.sliceString(from, to)).toBe('FROM');
        });
    });

    test('switches to XML Metadata when the first error is in the metadata', async () => {
        renderEditor({
            metadataText: '<tables></tables>',
            parseErrors: [{ col: 1, errorStr: 'tables', line: 1, msg: 'Bad element', type: 'xml' }],
        });
        await waitFor(() => expect(screen.getByLabelText('XML metadata')).toBeInTheDocument());

        await waitFor(() =>
            expect(screen.getByRole('tab', { name: 'XML Metadata' })).toHaveAttribute('aria-selected', 'true')
        );
    });

    // Two errors, and the click is on the one the load-time jump did NOT take: with a single error the editor has
    // already selected it before the click, so the assertion would hold even with no click handler at all.
    test('clicking a parse error selects it in the editor', async () => {
        renderEditor({
            // The fixture SQL is one line, so both errors reference line 1.
            parseErrors: [
                { col: 0, errorStr: 'SELECT', line: 1, msg: 'Unknown table', type: 'sql' },
                { col: 25, errorStr: 'FROM', line: 1, msg: 'Unknown field', type: 'sql' },
            ],
        });
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
        await waitFor(() => expect(selectedText()).toBe('SELECT'));

        await userEvent.click(screen.getByRole('button', { name: 'Go to Unknown field' }));

        await waitFor(() => expect(selectedText()).toBe('FROM'));
    });

    // The preview reports its errors on the Preview Data tab, where the SQL editor's pane is mounted but hidden:
    // selecting into it without switching first can neither focus nor scroll, so the click does nothing visible.
    test('clicking a preview error switches to SQL Source and selects it', async () => {
        const Renderer: FC<DataPreviewRendererProps> = ({ onErrors }) => {
            useEffect(() => {
                onErrors([{ col: 25, errorStr: 'FROM', line: 1, msg: 'Unknown field', type: 'sql' }]);
            }, [onErrors]);
            return null;
        };
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition()),
        });
        render(
            <QueryEditor
                api={api}
                dataPreviewRenderer={Renderer}
                initialTab={PREVIEW_DATA_TAB}
                onCancel={jest.fn()}
                queryName="MyQuery"
                schemaName="samples"
            />
        );
        await waitFor(() => expect(screen.getByRole('button', { name: 'Go to Unknown field' })).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Go to Unknown field' }));

        await waitFor(() =>
            expect(screen.getByRole('tab', { name: /SQL Source/ })).toHaveAttribute('aria-selected', 'true')
        );
        await waitFor(() => expect(selectedText()).toBe('FROM'));
    });

    test('opening the Hidden help tip does not toggle the checkbox', async () => {
        renderEditor({ hidden: false });
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
        const hidden = screen.getByLabelText('Hidden from users') as HTMLInputElement;

        await userEvent.click(
            document.querySelector('.query-properties-panel__checkboxes .label-help-target') as HTMLElement
        );

        expect(hidden.checked).toBe(false);
    });

    test('renders an error with no location as plain text, not a button', async () => {
        renderEditor({ parseErrors: [{ msg: 'Something went wrong' }] });

        await waitFor(() => expect(screen.getByText('Something went wrong')).toBeInTheDocument());
        expect(screen.queryByRole('button', { name: 'Something went wrong' })).not.toBeInTheDocument();
    });

    test('surfaces a load failure instead of an empty editor', async () => {
        renderEditor({}, new Error('boom'));
        await waitFor(() => expect(screen.getByText(/boom|Failed to load the query/)).toBeInTheDocument());
        expect(screen.queryByLabelText('SQL source')).not.toBeInTheDocument();
    });

    test('offers only Cancel to a user who can edit neither the SQL nor the metadata', async () => {
        renderEditor({ canDelete: false, canEdit: false, canEditMetadata: false, canEditSql: false });
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Save & Finish' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Delete Query' })).not.toBeInTheDocument();
    });

    // The save path is gated on canSave in the buttons; the shortcut has to honour the same gate or a read-only
    // user can still post a save with nothing in it.
    test('ignores Ctrl+S when the user cannot save', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest
                .fn()
                .mockResolvedValue(
                    definition({ canDelete: false, canEdit: false, canEditMetadata: false, canEditSql: false })
                ),
            saveSourceQuery,
        });
        render(<QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" />);
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await userEvent.keyboard('{Control>}s{/Control}');

        expect(saveSourceQuery).not.toHaveBeenCalled();
    });
});

describe('QueryEditor save', () => {
    afterEach(() => {
        delete window['LABKEY'].CodeMirror;
    });

    function renderSaveable(saveSourceQuery: jest.Mock, def: Partial<QueryEditorDefinition> = {}) {
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition(def)),
            saveSourceQuery,
        });
        return render(
            <QueryEditor api={api} onCancel={jest.fn()} onFinish={jest.fn()} queryName="MyQuery" schemaName="samples" />
        );
    }

    async function ready() {
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
    }

    test('sends the edited source and properties, and reports success', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        renderSaveable(saveSourceQuery);
        await ready();

        act(() => {
            window['LABKEY'].CodeMirror.queryText.setValue('SELECT 1');
        });
        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
        expect(saveSourceQuery).toHaveBeenCalledWith(
            expect.objectContaining({ queryName: 'MyQuery', queryText: 'SELECT 1', schemaName: 'samples' })
        );
    });

    // Renaming rewrites <table tableName=...> server-side. Keeping the XML the editor loaded would make the next
    // save fail validation against a name the user never typed, with no way out but a page reload.
    test('reloads the metadata after a rename, so the next save still validates', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ name: 'RenamedQuery', success: true });
        const getQueryEditorDefinition = jest
            .fn()
            .mockResolvedValueOnce(definition())
            .mockResolvedValueOnce(
                definition({ metadataText: '<tables><table tableName="RenamedQuery"/></tables>', name: 'RenamedQuery' })
            );
        const api = getQueryEditorTestAPIWrapper(jest.fn, { getQueryEditorDefinition, saveSourceQuery });
        render(<QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" />);
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await userEvent.clear(screen.getByLabelText(/Name/));
        await userEvent.type(screen.getByLabelText(/Name/), 'RenamedQuery');
        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(getQueryEditorDefinition).toHaveBeenLastCalledWith(
                expect.objectContaining({ queryName: 'RenamedQuery' })
            )
        );
        await waitFor(() =>
            expect(window['LABKEY'].CodeMirror.metadataText.getValue()).toContain('tableName="RenamedQuery"')
        );
    });

    test('does not reload the metadata when the save left the name alone', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ name: 'MyQuery', success: true });
        const getQueryEditorDefinition = jest.fn().mockResolvedValue(definition());
        const api = getQueryEditorTestAPIWrapper(jest.fn, { getQueryEditorDefinition, saveSourceQuery });
        render(<QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" />);
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
        expect(getQueryEditorDefinition).toHaveBeenCalledTimes(1);
    });

    // The ExtJS editor cleared its save status after 5s; leaving it up forever is a regression, and the parse-error
    // list under the code is separate and must survive.
    test('clears the saved banner after five seconds, leaving the error list', async () => {
        jest.useFakeTimers();
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        try {
            const saveSourceQuery = jest.fn().mockResolvedValue({
                parseErrors: [{ line: 1, msg: 'Syntax error', type: 'sql' }],
                success: true,
            });
            renderSaveable(saveSourceQuery);
            await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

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

    test('shows the saved-with-parse-errors banner and lists the errors', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({
            parseErrors: [{ line: 1, msg: 'Syntax error near "."', type: 'sql' }],
            success: true,
        });
        renderSaveable(saveSourceQuery);
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(screen.getByText('Saved with parse errors')).toBeInTheDocument());
        expect(screen.getByText('Syntax error near "."')).toBeInTheDocument();
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    });

    test('selects the first error returned by a save', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({
            parseErrors: [{ col: 25, errorStr: 'FROM', line: 1, msg: 'Unknown field', type: 'sql' }],
            success: true,
        });
        renderSaveable(saveSourceQuery);
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => {
            const view = EditorView.findFromDOM(document.querySelector('.cm-editor'));
            const { from, to } = view.state.selection.main;
            expect(view.state.doc.sliceString(from, to)).toBe('FROM');
        });
    });

    // A rejected rename comes back as success:false rather than an HTTP error, which is easy to treat as a save.
    test('treats success:false as a failure, not a save', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: false });
        renderSaveable(saveSourceQuery);
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(screen.getByText('The query could not be saved.')).toBeInTheDocument());
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    });

    // How a rejected rename actually arrives: the API returns 400 and the request rejects, so the server's own
    // message is what the user should see.
    test('shows the server message when the save is rejected', async () => {
        const saveSourceQuery = jest
            .fn()
            .mockRejectedValue({ exception: 'A query or table with the name "Taken" already exists.' });
        renderSaveable(saveSourceQuery);
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(screen.getByText('A query or table with the name "Taken" already exists.')).toBeInTheDocument()
        );
        expect(screen.queryByText('Saved')).not.toBeInTheDocument();
    });

    test('adopts the name the server returns after a rename', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ name: 'RenamedQuery', success: true });
        renderSaveable(saveSourceQuery);
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));
        await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));
        expect(saveSourceQuery).toHaveBeenLastCalledWith(expect.objectContaining({ queryName: 'RenamedQuery' }));
    });

    test('omits source and metadata the user may not edit', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        renderSaveable(saveSourceQuery, { canEditMetadata: false, canEditSql: false });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(saveSourceQuery).toHaveBeenCalled());
        const sent = saveSourceQuery.mock.calls[0][0];
        expect(sent.queryText).toBeUndefined();
        expect(sent.metadataText).toBeUndefined();
    });

    test('hides Save when the user cannot edit', async () => {
        const saveSourceQuery = jest.fn();
        renderSaveable(saveSourceQuery, { canEdit: false, canEditMetadata: false });
        await ready();

        expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Save & Finish/ })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });

    // A module-defined query often has un-editable SQL but editable metadata; hiding Save there would make the
    // XML Metadata tab a read-only view of an editable thing.
    // The server rejects a save that touches anything the user can't edit, so a metadata-only save must not carry
    // the properties; sending them turned every metadata edit on a built-in table into "Edit permissions are required".
    test('omits the properties when the user cannot edit them', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        renderSaveable(saveSourceQuery, { canEdit: false, canEditSql: false, canEditMetadata: true });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() => expect(saveSourceQuery).toHaveBeenCalled());
        const sent = saveSourceQuery.mock.calls[0][0];
        expect(sent.name).toBeUndefined();
        expect(sent.description).toBeUndefined();
        expect(sent.inheritable).toBeUndefined();
        expect(sent.hidden).toBeUndefined();
        expect(sent.metadataText).toBeDefined();
    });

    test('offers Save when only the metadata is editable', async () => {
        renderSaveable(jest.fn(), { canEdit: false, canEditSql: false, canEditMetadata: true });
        await ready();

        expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
        expect(screen.queryByText('You do not have permission to edit this query')).not.toBeInTheDocument();
    });

    test('reports dirty state to the host', async () => {
        const onDirtyChange = jest.fn();
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition()),
            saveSourceQuery: jest.fn().mockResolvedValue({ success: true }),
        });
        render(
            <QueryEditor
                api={api}
                onCancel={jest.fn()}
                onDirtyChange={onDirtyChange}
                queryName="MyQuery"
                schemaName="samples"
            />
        );
        await ready();

        act(() => {
            window['LABKEY'].CodeMirror.queryText.setValue('SELECT 2');
        });
        expect(onDirtyChange).toHaveBeenLastCalledWith(true);

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));
        await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
    });

    // The host navigates from onFinish/onDeleted in the same tick, so it has to have been told the editor is clean
    // before that call lands, or its unload guard warns about changes that were just saved.
    test('clears dirty state before the host navigates', async () => {
        const calls: string[] = [];
        const onDirtyChange = jest.fn((dirty: boolean) => calls.push(`dirty:${dirty}`));
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition()),
            saveSourceQuery: jest.fn().mockResolvedValue({ name: 'MyQuery', success: true }),
        });
        render(
            <QueryEditor
                api={api}
                onCancel={jest.fn()}
                onDirtyChange={onDirtyChange}
                onFinish={jest.fn(() => calls.push('finish'))}
                queryName="MyQuery"
                schemaName="samples"
            />
        );
        await ready();

        act(() => {
            window['LABKEY'].CodeMirror.queryText.setValue('SELECT 2');
        });

        await userEvent.click(screen.getByRole('button', { name: 'Save & Finish' }));
        await waitFor(() => expect(calls).toContain('finish'));
        expect(calls).toEqual(['dirty:true', 'dirty:false', 'finish']);
    });

    test('clears dirty state before the host navigates away from a delete', async () => {
        const calls: string[] = [];
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            deleteQuery: jest.fn().mockResolvedValue({ success: true }),
            getQueryDependents: jest.fn().mockResolvedValue([]),
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition({ canDelete: true })),
        });
        render(
            <QueryEditor
                api={api}
                onCancel={jest.fn()}
                onDeleted={jest.fn(() => calls.push('deleted'))}
                onDirtyChange={jest.fn((dirty: boolean) => calls.push(`dirty:${dirty}`))}
                queryName="MyQuery"
                schemaName="samples"
            />
        );
        await ready();

        act(() => {
            window['LABKEY'].CodeMirror.queryText.setValue('SELECT 2');
        });

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        await userEvent.click(await screen.findByRole('button', { name: 'Yes, Delete' }));
        await waitFor(() => expect(calls).toContain('deleted'));
        expect(calls).toEqual(['dirty:true', 'dirty:false', 'deleted']);
    });
});

describe('QueryEditor preview', () => {
    afterEach(() => {
        delete window['LABKEY'].CodeMirror;
    });

    /** Records what the host was asked to render, so the tests assert on the contract rather than on a grid. */
    function previewSpy() {
        const runs: { metadataText: string; queryText: string; runId: number }[] = [];
        const Renderer: FC<DataPreviewRendererProps> = ({ metadataText, queryText, runId }) => {
            useEffect(() => {
                runs.push({ metadataText, queryText, runId });
            }, [runId]);
            return <div data-testid="preview">preview</div>;
        };
        return { Renderer, runs };
    }

    function renderWithPreview(
        Renderer: FC<DataPreviewRendererProps>,
        def: Partial<QueryEditorDefinition> = {},
        props: Record<string, unknown> = {}
    ) {
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition(def)),
            saveSourceQuery: jest.fn().mockResolvedValue({ success: true }),
        });
        return render(
            <QueryEditor
                api={api}
                dataPreviewRenderer={Renderer}
                onCancel={jest.fn()}
                queryName="MyQuery"
                schemaName="samples"
                {...props}
            />
        );
    }

    async function ready() {
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
    }

    test('does not run the preview until it is asked for', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        expect(runs).toHaveLength(0);
        expect(screen.queryByTestId('preview')).not.toBeInTheDocument();
    });

    // A #data fragment opens the tab without anything having switched to it, so the run has to be kicked off on load
    // or the pane sits empty.
    test('runs the preview when it opens directly on Preview Data', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer, {}, { initialTab: PREVIEW_DATA_TAB });
        await ready();

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(screen.getByRole('tab', { name: 'Preview Data' })).toHaveAttribute('aria-selected', 'true');
    });

    test('Execute runs the query and switches to Preview Data', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(screen.getByRole('tab', { name: 'Preview Data' })).toHaveAttribute('aria-selected', 'true');
    });

    test('Execute previews the edited source, not the saved query', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        act(() => {
            window['LABKEY'].CodeMirror.queryText.setValue('SELECT 42');
        });
        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(runs[0].queryText).toBe('SELECT 42');
    });

    // The ExtJS editor skipped the round trip unless an editor was dirty; switching tabs should not re-query.
    test('switching back to Preview Data does not re-run an unchanged query', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));
        await waitFor(() => expect(runs).toHaveLength(1));

        await userEvent.click(screen.getByRole('tab', { name: 'SQL Source' }));
        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));

        expect(runs).toHaveLength(1);
    });

    test('editing re-runs the preview on the next switch', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));
        await waitFor(() => expect(runs).toHaveLength(1));

        await userEvent.click(screen.getByRole('tab', { name: 'SQL Source' }));
        act(() => {
            window['LABKEY'].CodeMirror.queryText.setValue('SELECT 7');
        });
        await userEvent.click(screen.getByRole('tab', { name: 'Preview Data' }));

        await waitFor(() => expect(runs).toHaveLength(2));
        expect(runs[1].queryText).toBe('SELECT 7');
    });

    test('Execute re-runs even when nothing changed', async () => {
        const { Renderer, runs } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);
        await waitFor(() => expect(runs).toHaveLength(1));
        await userEvent.click(screen.getByRole('tab', { name: 'SQL Source' }));
        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(runs).toHaveLength(2));
        expect(runs[1].runId).not.toBe(runs[0].runId);
    });

    // A failed preview must say why on the tab the user is looking at, not leave it blank.
    test('surfaces preview errors on the Preview Data tab', async () => {
        const Renderer: FC<DataPreviewRendererProps> = ({ onErrors }) => {
            useEffect(() => {
                onErrors([{ line: 3, msg: 'Syntax error near "."', type: 'sql' }]);
            }, [onErrors]);
            return null;
        };
        renderWithPreview(Renderer);
        await ready();

        await userEvent.click(screen.getAllByRole('button', { name: 'Execute' })[0]);

        await waitFor(() => expect(screen.getAllByText('Syntax error near "."').length).toBeGreaterThan(0));
        // Preview errors are the one case that must not jump to the source: that would undo the Execute the user
        // just asked for, and the spec keeps them on this tab.
        expect(screen.getByRole('tab', { name: 'Preview Data' })).toHaveAttribute('aria-selected', 'true');
    });

    test('has no Execute on the Preview Data tab', async () => {
        const { Renderer } = previewSpy();
        renderWithPreview(Renderer);
        await ready();

        const previewPane = document.querySelector('[id$="-pane-previewData"]');
        expect(previewPane.querySelector('.query-editor__execute')).toBeNull();
    });
});

describe('QueryEditor delete', () => {
    afterEach(() => {
        delete window['LABKEY'].CodeMirror;
    });

    function renderForDelete(overrides: Partial<QueryEditorAPIWrapper> = {}, def: Partial<QueryEditorDefinition> = {}) {
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            deleteQuery: jest.fn().mockResolvedValue(undefined),
            getQueryDependents: jest.fn().mockResolvedValue([]),
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition(def)),
            ...overrides,
        });
        const onDeleted = jest.fn();
        render(
            <QueryEditor
                api={api}
                onCancel={jest.fn()}
                onDeleted={onDeleted}
                queryName="MyQuery"
                schemaName="samples"
            />
        );
        return { api, onDeleted };
    }

    async function ready() {
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
    }

    test('deletes after confirmation and tells the host', async () => {
        const { api, onDeleted } = renderForDelete();
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        expect(screen.getByText("Are you sure you want to delete the query 'MyQuery'?")).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Yes, Delete' }));

        await waitFor(() => expect(onDeleted).toHaveBeenCalled());
        expect(api.deleteQuery).toHaveBeenCalledWith(
            expect.objectContaining({ queryName: 'MyQuery', schemaName: 'samples' })
        );
    });

    // Destructive confirm, so btn-danger rather than the ModalButtons default of btn-success.
    test('styles the delete confirmation as destructive', async () => {
        renderForDelete();
        await ready();
        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));

        expect(await screen.findByRole('button', { name: 'Yes, Delete' })).toHaveClass('btn-danger');
        expect(screen.getByRole('button', { name: 'Yes, Delete' })).not.toHaveClass('btn-success');
    });

    test('Cancel closes the modal without deleting', async () => {
        const { api, onDeleted } = renderForDelete();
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
        renderForDelete({ getQueryDependents: jest.fn().mockResolvedValue(['samples.Derived', 'A grid view']) });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));

        await waitFor(() => expect(screen.getByText('samples.Derived')).toBeInTheDocument());
        expect(screen.getByText('The following depend upon this query:')).toBeInTheDocument();
    });

    // The dependents list is advisory; failing to load it must not block a delete the user is entitled to make.
    test('still allows deleting when the dependents lookup fails', async () => {
        const { api, onDeleted } = renderForDelete({
            getQueryDependents: jest.fn().mockRejectedValue(new Error('boom')),
        });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        await userEvent.click(screen.getByRole('button', { name: 'Yes, Delete' }));

        await waitFor(() => expect(onDeleted).toHaveBeenCalled());
        expect(api.deleteQuery).toHaveBeenCalled();
    });

    test('reports a failed delete and keeps the modal open', async () => {
        const { onDeleted } = renderForDelete({
            deleteQuery: jest.fn().mockRejectedValue({ exception: 'This query can not be deleted.' }),
        });
        await ready();

        await userEvent.click(screen.getByRole('button', { name: 'Delete Query' }));
        await userEvent.click(screen.getByRole('button', { name: 'Yes, Delete' }));

        await waitFor(() => expect(screen.getByText('This query can not be deleted.')).toBeInTheDocument());
        expect(onDeleted).not.toHaveBeenCalled();
    });

    test('hides Delete Query when the user may not delete', async () => {
        renderForDelete({}, { canDelete: false });
        await ready();

        expect(screen.queryByRole('button', { name: 'Delete Query' })).not.toBeInTheDocument();
    });
});

describe('QueryEditor chrome', () => {
    afterEach(() => {
        delete window['LABKEY'].CodeMirror;
    });

    function renderChrome(props: Record<string, unknown> = {}, def: Partial<QueryEditorDefinition> = {}) {
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition(def)),
            saveSourceQuery: jest.fn().mockResolvedValue({ success: true }),
        });
        return render(
            <QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" {...props} />
        );
    }

    async function ready() {
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());
    }

    // isApp() reads the controller, so the footer tests below set it. Put it back, or they change how every later
    // test renders.
    const defaultController = ActionURL.getController();
    afterEach(() => {
        __setController(defaultController);
    });

    // One Help menu, in the page header beside Delete Query, per the spec's "move to the top right".
    test('offers one Help menu with both references in the page header', async () => {
        const { container } = renderChrome();
        await ready();

        const header = container.querySelector('.query-editor__header');
        expect(header.textContent).toContain('Help');
        expect(header.textContent).toContain('Delete Query');

        await userEvent.click(screen.getByRole('button', { name: /Help/ }));

        expect(screen.getByText('LabKey SQL Reference')).toBeInTheDocument();
        expect(screen.getByText('XML Metadata Reference')).toBeInTheDocument();
    });

    // Green is app styling; LabKey Server's themed primary class is the orange button in the mockup. The footer is
    // sticky in both, per the spec -- only the submit button's class varies, via getSubmitButtonClass().
    test('uses the themed submit button outside an app', async () => {
        __setController('query');
        const { container } = renderChrome();
        await ready();

        expect(screen.getByRole('button', { name: 'Save & Finish' })).toHaveClass('btn-primary');
        expect(screen.getByRole('button', { name: 'Save & Finish' })).not.toHaveClass('btn-success');
        expect(container.querySelector('.form-buttons')).toHaveClass('form-buttons--sticky');
    });

    test('uses the app submit button inside an app', async () => {
        __setController('sampleManager');
        const { container } = renderChrome();
        await ready();

        expect(screen.getByRole('button', { name: 'Save & Finish' })).toHaveClass('btn-success');
        expect(container.querySelector('.form-buttons')).toHaveClass('form-buttons--sticky');
    });

    // Crawler fails any target="_blank" without rel="noopener noreferrer"; without it the opened page keeps a
    // window.opener handle back to this one.
    test('opens the help references safely in a new tab', async () => {
        const { container } = renderChrome();
        await ready();

        await userEvent.click(screen.getByRole('button', { name: /Help/ }));

        const external = Array.from(container.querySelectorAll('a[target="_blank"]'));
        expect(external.length).toBe(2);
        external.forEach(a => {
            const rel = (a.getAttribute('rel') ?? '').split(/\s+/);
            expect(rel).toContain('noopener');
            expect(rel).toContain('noreferrer');
        });
    });

    // Shortcuts belong on the controls they run, where someone about to click finds them, not in a list only a user
    // who already went looking would open.
    test('does not list the shortcuts in the Help menu', async () => {
        renderChrome();
        await ready();

        await userEvent.click(screen.getByRole('button', { name: /Help/ }));

        expect(screen.queryByText('Shortcuts')).not.toBeInTheDocument();
        expect(screen.queryByText('Execute: Ctrl+Enter')).not.toBeInTheDocument();
        expect(screen.queryByText('SQL Source: Ctrl+E')).not.toBeInTheDocument();
        expect(screen.queryByText('Save: Ctrl+S')).not.toBeInTheDocument();
    });

    // The metadata editor sends users back here with #metadata, and the host maps that to a tab. Landing on SQL
    // Source instead strands anyone editing a built-in table, whose SQL is read-only.
    test('opens on the tab the host asks for', async () => {
        renderChrome({ initialTab: XML_METADATA_TAB });
        await ready();

        expect(screen.getByRole('tab', { name: 'XML Metadata' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tab', { name: 'SQL Source' })).toHaveAttribute('aria-selected', 'false');
    });

    // The spec's mockup is two cards: the properties fields in one, the tabs and editors in another.
    test('groups the properties and the editors into separate panels', async () => {
        const { container } = renderChrome();
        await ready();

        expect(container.querySelector('.query-properties-panel.panel.panel-default')).toBeInTheDocument();
        expect(container.querySelector('.query-editor__panel.panel.panel-default')).toBeInTheDocument();
    });

    test('opens on SQL Source when the host asks for nothing', async () => {
        renderChrome();
        await ready();

        expect(screen.getByRole('tab', { name: 'SQL Source' })).toHaveAttribute('aria-selected', 'true');
    });

    test('shows each shortcut in a tooltip on the control it runs', async () => {
        renderChrome();
        await ready();

        expect(screen.getAllByRole('button', { name: 'Execute' })[0]).toHaveAttribute('title', 'Execute (Ctrl+Enter)');
        expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('title', 'Save (Ctrl+S)');
        expect(screen.getByText('SQL Source')).toHaveAttribute('title', 'SQL Source (Ctrl+E)');
        expect(screen.getByText('Preview Data')).toHaveAttribute('title', 'Preview Data (Ctrl+Enter)');
    });

    test('shows Edit Metadata on every tab when the host supplies a URL', async () => {
        const { container } = renderChrome({
            metadataEditUrl: (name: string) => `/labkey/query-metadataQuery.view?queryName=${name}`,
        });
        await ready();

        const links = container.querySelectorAll('.query-editor__edit-metadata');
        expect(links).toHaveLength(3);
        expect(links[0]).toHaveAttribute('href', '/labkey/query-metadataQuery.view?queryName=MyQuery');
    });

    // The host builds this URL from a name it cannot refresh on its own, so a rename has to flow back into it or
    // Edit Metadata points at a query that no longer exists.
    test('rebuilds the Edit Metadata URL after a rename', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ name: 'RenamedQuery', success: true });
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition({ canEdit: true })),
            saveSourceQuery,
        });
        const { container } = render(
            <QueryEditor
                api={api}
                metadataEditUrl={(name: string) => `/labkey/query-metadataQuery.view?queryName=${name}`}
                onCancel={jest.fn()}
                queryName="MyQuery"
                schemaName="samples"
            />
        );
        await waitFor(() => expect(screen.getByLabelText('SQL source')).toBeInTheDocument());

        await userEvent.click(screen.getByRole('button', { name: 'Save' }));

        await waitFor(() =>
            expect(container.querySelector('.query-editor__edit-metadata')).toHaveAttribute(
                'href',
                '/labkey/query-metadataQuery.view?queryName=RenamedQuery'
            )
        );
    });

    test('omits Edit Metadata when the host has no metadata editor', async () => {
        const { container } = renderChrome();
        await ready();

        expect(container.querySelector('.query-editor__edit-metadata')).toBeNull();
    });

    // Execute belongs on the tabs you run *from*, not on the one it lands on.
    test('has Execute on both editor tabs but not on Preview Data', async () => {
        const { container } = renderChrome();
        await ready();

        expect(container.querySelectorAll('.query-editor__execute')).toHaveLength(2);
        const previewPane = container.querySelector('[id$="-pane-previewData"]');
        expect(previewPane.querySelector('.query-editor__execute')).toBeNull();
    });

    test('announces the shortcuts on the controls they belong to', async () => {
        renderChrome();
        await ready();

        expect(screen.getAllByRole('button', { name: 'Execute' })[0]).toHaveAttribute(
            'aria-keyshortcuts',
            'Control+Enter'
        );
        expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-keyshortcuts', 'Control+S');
        expect(screen.getByText('SQL Source')).toHaveAttribute('aria-keyshortcuts', 'Control+E');
        expect(screen.getByText('Preview Data')).toHaveAttribute('aria-keyshortcuts', 'Control+Enter');
    });

    test('Ctrl+S saves', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition()),
            saveSourceQuery,
        });
        render(<QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" />);
        await ready();

        await userEvent.click(screen.getByLabelText(/Name/));
        await userEvent.keyboard('{Control>}s{/Control}');

        await waitFor(() => expect(saveSourceQuery).toHaveBeenCalled());
    });

    test('Ctrl+Enter executes and shows Preview Data', async () => {
        const runs: number[] = [];
        const Renderer: FC<DataPreviewRendererProps> = ({ runId }) => {
            useEffect(() => {
                runs.push(runId);
            }, [runId]);
            return null;
        };
        renderChrome({ dataPreviewRenderer: Renderer });
        await ready();

        await userEvent.click(screen.getByLabelText(/Name/));
        await userEvent.keyboard('{Control>}{Enter}{/Control}');

        await waitFor(() => expect(runs).toHaveLength(1));
        expect(screen.getByRole('tab', { name: /Preview Data/ })).toHaveAttribute('aria-selected', 'true');
    });

    // Bound on the editor, not the document: the page may have its own meaning for these keys.
    test('ignores the shortcuts when focus is outside the editor', async () => {
        const saveSourceQuery = jest.fn().mockResolvedValue({ success: true });
        const api = getQueryEditorTestAPIWrapper(jest.fn, {
            getQueryEditorDefinition: jest.fn().mockResolvedValue(definition()),
            saveSourceQuery,
        });
        render(
            <div>
                <input aria-label="outside" />
                <QueryEditor api={api} onCancel={jest.fn()} queryName="MyQuery" schemaName="samples" />
            </div>
        );
        await ready();

        await userEvent.click(screen.getByLabelText('outside'));
        await userEvent.keyboard('{Control>}s{/Control}');

        expect(saveSourceQuery).not.toHaveBeenCalled();
    });

    test('Ctrl+E returns to SQL Source', async () => {
        renderChrome();
        await ready();

        await userEvent.click(screen.getByRole('tab', { name: /XML Metadata/ }));
        expect(screen.getByRole('tab', { name: /XML Metadata/ })).toHaveAttribute('aria-selected', 'true');

        await userEvent.click(screen.getByLabelText(/Name/));
        await userEvent.keyboard('{Control>}e{/Control}');

        expect(screen.getByRole('tab', { name: /SQL Source/ })).toHaveAttribute('aria-selected', 'true');
    });
});
