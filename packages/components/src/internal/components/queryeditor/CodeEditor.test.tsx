/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { StrictMode } from 'react';
import { act, render, screen } from '@testing-library/react';
import { EditorView } from '@codemirror/view';

import { CodeEditor, CodeEditorHandle, getCodeEditorMode, LegacyCodeMirrorInstance } from './CodeEditor';

const EDITOR_ID = 'queryText';
const SQL = 'SELECT "Cell Banks".Name\nFROM "Cell Banks"';

function legacyInstance(editorId = EDITOR_ID): LegacyCodeMirrorInstance {
    return window['LABKEY']?.CodeMirror?.[editorId];
}

function editorView(container: ParentNode = document): EditorView {
    return EditorView.findFromDOM(container.querySelector('.cm-editor'));
}

function editorText(): string {
    // CodeMirror renders each line as its own element, so textContent of the content node is the document with the
    // line breaks stripped.
    return editorView().state.doc.toString();
}

describe('CodeEditor', () => {
    test('renders the value it is given', () => {
        render(<CodeEditor editorId={EDITOR_ID} mode="sql" value={SQL} />);
        expect(editorText()).toBe(SQL);
    });

    test('registers and unregisters the legacy LABKEY.CodeMirror instance', () => {
        const { unmount } = render(<CodeEditor editorId={EDITOR_ID} mode="sql" value={SQL} />);
        expect(legacyInstance().getValue()).toBe(SQL);
        expect(legacyInstance().lineCount()).toBe(2);
        unmount();
        expect(legacyInstance()).toBeUndefined();
    });

    // This is the contract CodeMirrorHelper.setCodeMirrorValue relies on: a programmatic setValue has to reach the
    // React owner, or every Selenium test that types SQL would save an empty query.
    test('setValue through the legacy instance reaches onChange', () => {
        const onChange = jest.fn();
        render(<CodeEditor editorId={EDITOR_ID} mode="sql" onChange={onChange} value="" />);

        act(() => {
            legacyInstance().setValue(SQL);
        });

        expect(onChange).toHaveBeenCalledWith(SQL);
        expect(editorText()).toBe(SQL);
    });

    test('a new value prop updates the document without calling back out', () => {
        const onChange = jest.fn();
        const { rerender } = render(<CodeEditor editorId={EDITOR_ID} mode="sql" onChange={onChange} value={SQL} />);

        rerender(<CodeEditor editorId={EDITOR_ID} mode="sql" onChange={onChange} value="SELECT 1" />);

        expect(editorText()).toBe('SELECT 1');
        expect(onChange).not.toHaveBeenCalled();
    });

    test('does not rebuild the editor when only onChange identity changes', () => {
        const { rerender } = render(<CodeEditor editorId={EDITOR_ID} mode="sql" onChange={jest.fn()} value={SQL} />);
        const first = editorView();

        rerender(<CodeEditor editorId={EDITOR_ID} mode="sql" onChange={jest.fn()} value={SQL} />);

        expect(editorView()).toBe(first);
    });

    test('readOnly marks the content read-only and reverts when cleared', () => {
        const { container, rerender } = render(<CodeEditor editorId={EDITOR_ID} mode="sql" readOnly value={SQL} />);
        expect(container.querySelector('.cm-content').getAttribute('aria-readonly')).toBe('true');

        rerender(<CodeEditor editorId={EDITOR_ID} mode="sql" readOnly={false} value={SQL} />);
        expect(container.querySelector('.cm-content').getAttribute('aria-readonly')).toBeNull();
    });

    // A language extension parses but does not decorate; without syntaxHighlighting every token stays a bare
    // cm-line, which is how this shipped broken the first time.
    test('highlights SQL keywords and strings', () => {
        const { container } = render(<CodeEditor editorId={EDITOR_ID} mode="sql" value={SQL} />);

        expect(container.querySelector('.tok-keyword')).toHaveTextContent('SELECT');
        // LabKey SQL quotes nearly every identifier, and the SQL language tags those string2, not string.
        expect(container.querySelector('.tok-string2')).toHaveTextContent('"Cell Banks"');
    });

    test('highlights XML tags', () => {
        const { container } = render(
            <CodeEditor editorId="metadataText" mode="xml" value='<tables><table tableName="Q"/></tables>' />
        );

        expect(container.querySelector('.tok-typeName')).toHaveTextContent('tables');
        expect(container.querySelector('.tok-propertyName')).toHaveTextContent('tableName');
        expect(container.querySelector('.tok-string')).toHaveTextContent('"Q"');
    });

    test.each([
        ['groovy', 'def x = 1'],
        ['html', '<div class="x"></div>'],
        ['java', 'public class X {}'],
        ['javascript', 'const x = 1;'],
        ['json', '{"x": 1}'],
        ['perl', 'my $x = 1;'],
        ['r', 'x <- function() 1'],
    ] as const)('highlights %s', (mode, value) => {
        const { container } = render(<CodeEditor editorId={EDITOR_ID} mode={mode} value={value} />);

        expect(container.querySelector('[class*="tok-"]')).not.toBeNull();
    });

    test.each([
        ['build.gradle', 'groovy'],
        ['index.html', 'html'],
        ['page.jsp', 'html'],
        ['Example.java', 'java'],
        ['java', 'java'],
        ['script.js', 'javascript'],
        ['config.json', 'json'],
        ['script.pl', 'perl'],
        ['Example.R', 'r'],
        ['query.sql', 'sql'],
        ['module.xml', 'xml'],
        ['notes.txt', undefined],
        ['image.png', undefined],
    ])('getCodeEditorMode(%s)', (fileName, mode) => {
        expect(getCodeEditorMode(fileName)).toBe(mode);
    });

    test('renders plain text without a mode', () => {
        const { container } = render(<CodeEditor editorId={EDITOR_ID} value={SQL} />);

        expect(editorText()).toBe(SQL);
        expect(container.querySelector('[class*="tok-"]')).toBeNull();
    });

    test('wraps lines unless lineWrapping is false', () => {
        const { container, unmount } = render(<CodeEditor editorId={EDITOR_ID} mode="sql" value={SQL} />);
        expect(container.querySelector('.cm-content')).toHaveClass('cm-lineWrapping');
        unmount();

        const { container: unwrapped } = render(
            <CodeEditor editorId={EDITOR_ID} lineWrapping={false} mode="sql" value={SQL} />
        );
        expect(unwrapped.querySelector('.cm-content')).not.toHaveClass('cm-lineWrapping');
    });

    // StrictMode double-invokes effects. A view built without cleanup leaves two editors in the DOM and a stale
    // instance in the registry, which is the failure mode this whole wrapper exists to avoid.
    test('mounts exactly one editor under StrictMode', () => {
        const onChange = jest.fn();
        const { container } = render(
            <StrictMode>
                <CodeEditor editorId={EDITOR_ID} mode="sql" onChange={onChange} value={SQL} />
            </StrictMode>
        );

        expect(container.querySelectorAll('.cm-editor')).toHaveLength(1);

        act(() => {
            legacyInstance().setValue('SELECT 2');
        });
        expect(onChange).toHaveBeenCalledWith('SELECT 2');
        expect(editorText()).toBe('SELECT 2');
    });

    describe('select()', () => {
        function selectionOf(container: HTMLElement): string {
            const { state } = editorView(container);
            const { from, to } = state.selection.main;
            return state.doc.sliceString(from, to);
        }

        function cursorOf(container: HTMLElement): { empty: boolean; head: number } {
            const { empty, head } = editorView(container).state.selection.main;
            return { empty, head };
        }

        function renderWithHandle(value: string) {
            const handleRef: React.MutableRefObject<CodeEditorHandle> = { current: undefined };
            const { container } = render(
                <CodeEditor editorId={EDITOR_ID} handleRef={handleRef} mode="sql" value={value} />
            );
            return { container, handleRef };
        }

        test('selects the error text at a line and column', () => {
            const { container, handleRef } = renderWithHandle(SQL);

            act(() => {
                handleRef.current.select(2, 0, 4);
            });

            expect(selectionOf(container)).toBe('FROM');
        });

        // Asserting an empty selection string would also hold for the editor's initial state, so this pins where
        // the cursor landed: line 1 starts at offset 0, so column 7 is offset 7.
        test('places a cursor when there is no error text to size the selection', () => {
            const { container, handleRef } = renderWithHandle(SQL);

            act(() => {
                handleRef.current.select(1, 7, 0);
            });

            expect(cursorOf(container)).toEqual({ empty: true, head: 7 });
        });

        test('selects without taking focus when asked not to', () => {
            const { container, handleRef } = renderWithHandle(SQL);

            act(() => {
                handleRef.current.select(1, 0, 6, false);
            });

            expect(selectionOf(container)).toBe('SELECT');
            expect(document.activeElement).not.toHaveClass('cm-content');
        });

        // Line and column come from the server and can outlive the edit they described.
        test('clamps a line, column or length past the end of the document', () => {
            const { container, handleRef } = renderWithHandle(SQL);

            act(() => {
                handleRef.current.select(99, 0, 4);
            });
            expect(selectionOf(container)).toBe('FROM');

            act(() => {
                handleRef.current.select(2, 0, 9999);
            });
            expect(selectionOf(container)).toBe('FROM "Cell Banks"');

            act(() => {
                handleRef.current.select(0, -5, 6);
            });
            expect(selectionOf(container)).toBe('SELECT');
        });
    });

    // editable.of(false) would drop contenteditable, and with it the content's only tab stop, so a read-only
    // query longer than the pane could not be reached or scrolled by keyboard.
    test('keeps a read-only editor focusable', () => {
        render(<CodeEditor aria-label="SQL source" editorId={EDITOR_ID} mode="sql" readOnly value={SQL} />);

        const content = screen.getByLabelText('SQL source');
        expect(content).toHaveAttribute('contenteditable', 'true');
        expect(content).toHaveAttribute('aria-readonly', 'true');
    });

    test('associates the error list with the content while invalid', () => {
        const { rerender } = render(<CodeEditor aria-label="SQL source" editorId={EDITOR_ID} mode="sql" value={SQL} />);
        expect(screen.getByLabelText('SQL source')).not.toHaveAttribute('aria-invalid');

        rerender(
            <CodeEditor
                aria-errormessage="sql-errors"
                aria-label="SQL source"
                editorId={EDITOR_ID}
                invalid
                mode="sql"
                value={SQL}
            />
        );

        const content = screen.getByLabelText('SQL source');
        expect(content).toHaveAttribute('aria-invalid', 'true');
        expect(content).toHaveAttribute('aria-errormessage', 'sql-errors');
    });

    // The name has to land on CodeMirror's own role="textbox" element; on the wrapper it is not exposed as the
    // textbox's accessible name.
    test('labels the element that carries the textbox role', () => {
        const { container } = render(
            <CodeEditor aria-label="SQL source" editorId={EDITOR_ID} mode="sql" value={SQL} />
        );

        const labelled = screen.getByLabelText('SQL source');
        expect(labelled).toHaveClass('cm-content');
        expect(labelled).toHaveAttribute('role', 'textbox');
        expect(container.querySelector('.code-editor')).not.toHaveAttribute('aria-label');
    });
});
