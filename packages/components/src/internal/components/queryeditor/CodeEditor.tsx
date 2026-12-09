/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useEffect, useRef } from 'react';
import { Compartment, EditorSelection, EditorState, Extension } from '@codemirror/state';
import { EditorView, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { syntaxHighlighting } from '@codemirror/language';
import { classHighlighter } from '@lezer/highlight';
import { PostgreSQL, sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';

export type CodeEditorMode = 'sql' | 'xml';

/**
 * The shape CodeMirror 4 instances exposed on LABKEY.CodeMirror. Selenium's CodeMirrorHelper drives the editor
 * through these three methods, so CodeEditor keeps publishing them over CodeMirror 6.
 */
export interface LegacyCodeMirrorInstance {
    getValue: () => string;
    lineCount: () => number;
    setValue: (value: string) => void;
}

function registerEditorInstance(editorId: string, instance: LegacyCodeMirrorInstance): void {
    const labkey = window['LABKEY'];
    if (!labkey) return;
    labkey.CodeMirror = { ...(labkey.CodeMirror ?? {}), [editorId]: instance };
}

function unregisterEditorInstance(editorId: string): void {
    const registry = window['LABKEY']?.CodeMirror;
    if (registry) delete registry[editorId];
}

function languageExtension(mode: CodeEditorMode): Extension {
    // LabKey SQL is closest to Postgres among the bundled dialects; it is used for highlighting only, never parsing.
    return mode === 'sql' ? sql({ dialect: PostgreSQL }) : xml();
}

function readOnlyExtension(readOnly: boolean): Extension {
    return EditorState.readOnly.of(readOnly);
}

function contentAttributesExtension(ariaLabel: string, invalid: boolean, errorMessageId: string): Extension {
    const attributes: Record<string, string> = {};
    if (ariaLabel) attributes['aria-label'] = ariaLabel;
    if (invalid) {
        attributes['aria-invalid'] = 'true';
        if (errorMessageId) attributes['aria-errormessage'] = errorMessageId;
    }
    return EditorView.contentAttributes.of(attributes);
}

export interface CodeEditorHandle {
    /**
     * Select `length` characters from a 1-based line and 0-based column and scroll them into view, for jumping to a
     * parse error. Out-of-range input is clamped rather than rejected: the line and column come from the server's
     * parse errors, which can refer to source the editor no longer holds after an edit.
     * Pass focus false for a jump the user did not ask for, which must not move focus out from under them.
     */
    select: (line: number, col: number, length: number, focus?: boolean) => void;
}

interface CodeEditorProps {
    /** The id of the element listing this editor's parse errors; announced only while invalid is set. */
    'aria-errormessage'?: string;
    'aria-label'?: string;
    editorId: string;
    /** Receives the imperative handle; the owner calls select() on it to jump to a parse error. */
    handleRef?: React.MutableRefObject<CodeEditorHandle>;
    /** Marks the content aria-invalid, for the parse errors listed under the editor. */
    invalid?: boolean;
    mode: CodeEditorMode;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    value: string;
}

export const CodeEditor: FC<CodeEditorProps> = memo(props => {
    const {
        'aria-errormessage': ariaErrorMessage,
        'aria-label': ariaLabel,
        editorId,
        handleRef,
        invalid = false,
        mode,
        onChange,
        readOnly = false,
        value,
    } = props;
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView>(undefined);
    const readOnlyRef = useRef(new Compartment());
    const contentAttributesRef = useRef(new Compartment());
    // Latest props read from inside CodeMirror callbacks and from the mount effect. Kept in refs so neither a new
    // onChange identity nor a value change tears down and rebuilds the EditorView.
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const ariaLabelRef = useRef(ariaLabel);
    ariaLabelRef.current = ariaLabel;
    const invalidRef = useRef(invalid);
    invalidRef.current = invalid;
    const ariaErrorMessageRef = useRef(ariaErrorMessage);
    ariaErrorMessageRef.current = ariaErrorMessage;
    const valueRef = useRef(value);
    valueRef.current = value;
    const readOnlyPropRef = useRef(readOnly);
    readOnlyPropRef.current = readOnly;
    // Set while pushing the value prop into the editor, so that round trip doesn't call back out through onChange.
    const syncingRef = useRef(false);

    useEffect(() => {
        const compartment = readOnlyRef.current;
        const view = new EditorView({
            parent: hostRef.current,
            state: EditorState.create({
                doc: valueRef.current,
                extensions: [
                    lineNumbers(),
                    highlightActiveLineGutter(),
                    history(),
                    keymap.of([...defaultKeymap, ...historyKeymap]),
                    languageExtension(mode),
                    // The language extension only parses. Without this nothing is decorated and every token stays a
                    // bare cm-line. classHighlighter emits stable tok-* classes, styled in code-editor.scss, rather
                    // than CodeMirror's default generated class names with colors baked into JS.
                    syntaxHighlighting(classHighlighter),
                    // CodeMirror renders its own role="textbox" element inside the host div, and that is what
                    // assistive technology lands on; a label on the wrapper is not exposed as its name.
                    contentAttributesRef.current.of(
                        contentAttributesExtension(
                            ariaLabelRef.current,
                            invalidRef.current,
                            ariaErrorMessageRef.current
                        )
                    ),
                    EditorView.lineWrapping,
                    compartment.of(readOnlyExtension(readOnlyPropRef.current)),
                    EditorView.updateListener.of(update => {
                        if (update.docChanged && !syncingRef.current) {
                            onChangeRef.current?.(update.state.doc.toString());
                        }
                    }),
                ],
            }),
        });
        viewRef.current = view;

        const setValue = (next: string): void => {
            view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: next } });
        };
        registerEditorInstance(editorId, {
            getValue: () => view.state.doc.toString(),
            lineCount: () => view.state.doc.lines,
            setValue,
        });

        return () => {
            unregisterEditorInstance(editorId);
            view.destroy();
            viewRef.current = undefined;
        };
        // mode is baked into the initial state; changing it would need a reconfigure, and no caller does.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editorId]);

    useEffect(() => {
        const view = viewRef.current;
        if (!view) return;
        if (view.state.doc.toString() === value) return;
        syncingRef.current = true;
        try {
            view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
        } finally {
            syncingRef.current = false;
        }
    }, [value]);

    useEffect(() => {
        viewRef.current?.dispatch({
            effects: readOnlyRef.current.reconfigure(readOnlyExtension(readOnly)),
        });
    }, [readOnly]);

    useEffect(() => {
        viewRef.current?.dispatch({
            effects: contentAttributesRef.current.reconfigure(
                contentAttributesExtension(ariaLabel, invalid, ariaErrorMessage)
            ),
        });
    }, [ariaErrorMessage, ariaLabel, invalid]);

    useEffect(() => {
        if (!handleRef) return;
        handleRef.current = {
            select: (line: number, col: number, length: number, focus = true) => {
                const view = viewRef.current;
                if (!view) return;
                const doc = view.state.doc;
                const lineInfo = doc.line(Math.min(Math.max(Math.trunc(line) || 1, 1), doc.lines));
                const from = Math.min(lineInfo.from + Math.max(Math.trunc(col) || 0, 0), lineInfo.to);
                // The error text is one source line, so a run past its end is stale rather than multi-line.
                const to = Math.min(from + Math.max(Math.trunc(length) || 0, 0), lineInfo.to);
                if (focus) view.focus();
                view.dispatch({ selection: EditorSelection.single(from, to), scrollIntoView: true });
            },
        };
    }, [handleRef]);

    return <div className="code-editor" data-editor-id={editorId} ref={hostRef} />;
});

CodeEditor.displayName = 'CodeEditor';
