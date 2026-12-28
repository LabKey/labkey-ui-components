/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useEffect, useRef } from 'react';
import { Compartment, EditorSelection, EditorState, Extension, Prec } from '@codemirror/state';
import { EditorView, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { classHighlighter } from '@lezer/highlight';
import { json } from '@codemirror/lang-json';
import { PostgreSQL, sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { java } from '@codemirror/legacy-modes/mode/clike';
import { groovy } from '@codemirror/legacy-modes/mode/groovy';
import { javascript } from '@codemirror/legacy-modes/mode/javascript';
import { perl } from '@codemirror/legacy-modes/mode/perl';
import { r } from '@codemirror/legacy-modes/mode/r';
import { html } from '@codemirror/legacy-modes/mode/xml';

export type CodeEditorMode = 'groovy' | 'html' | 'java' | 'javascript' | 'json' | 'perl' | 'r' | 'sql' | 'xml';

/** The mode for a file name or bare extension, or undefined when the file type has no highlighting. */
export function getCodeEditorMode(fileName: string): CodeEditorMode | undefined {
    switch (fileName.substring(fileName.lastIndexOf('.') + 1).toLowerCase()) {
        case 'gradle':
            return 'groovy';
        case 'html':
        case 'jsp':
            return 'html';
        case 'java':
            return 'java';
        case 'js':
            return 'javascript';
        case 'json':
            return 'json';
        case 'pl':
            return 'perl';
        case 'r':
            return 'r';
        case 'sql':
            return 'sql';
        case 'xml':
            return 'xml';
        default:
            return undefined;
    }
}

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
    switch (mode) {
        case 'groovy':
            return StreamLanguage.define(groovy);
        case 'html':
            return StreamLanguage.define(html);
        case 'java':
            return StreamLanguage.define(java);
        case 'javascript':
            return StreamLanguage.define(javascript);
        case 'json':
            return json();
        case 'perl':
            return StreamLanguage.define(perl);
        case 'r':
            return StreamLanguage.define(r);
        case 'sql':
            // LabKey SQL is closest to Postgres among the bundled dialects; it is used for highlighting only, never parsing.
            return sql({ dialect: PostgreSQL });
        case 'xml':
            return xml();
        default:
            return [];
    }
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

export interface CodeEditorProps {
    /** The id of the element listing this editor's parse errors; announced only while invalid is set. */
    'aria-errormessage'?: string;
    'aria-label'?: string;
    editorId: string;
    /** Receives the imperative handle; the owner calls select() on it to jump to a parse error. */
    handleRef?: React.MutableRefObject<CodeEditorHandle>;
    /** Marks the content aria-invalid, for the parse errors listed under the editor. */
    invalid?: boolean;
    /** Defaults to true. */
    lineWrapping?: boolean;
    /** Omit for plain text. */
    mode?: CodeEditorMode;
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
        lineWrapping = true,
        mode,
        onChange,
        readOnly = false,
        value,
    } = props;
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView>(undefined);
    const readOnlyRef = useRef(new Compartment());
    const contentAttributesRef = useRef(new Compartment());
    // Read from inside CodeMirror's updateListener, which outlives the render that built it, so a new onChange
    // identity must not tear down and rebuild the EditorView.
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    // Set while pushing the value prop into the editor, so that round trip doesn't call back out through onChange.
    const syncingRef = useRef(false);

    useEffect(() => {
        const compartment = readOnlyRef.current;
        const view = new EditorView({
            parent: hostRef.current,
            state: EditorState.create({
                doc: value,
                extensions: [
                    lineNumbers(),
                    highlightActiveLineGutter(),
                    history(),
                    // Mod-Enter is the editor's Execute shortcut, handled by the container's onKeyDown.
                    // defaultKeymap binds it to insertBlankLine
                    Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => true }])),
                    keymap.of([...defaultKeymap, ...historyKeymap]),
                    languageExtension(mode),
                    // The language extension only parses. Without this nothing is decorated and every token stays a
                    // bare cm-line. classHighlighter emits stable tok-* classes, styled in code-editor.scss, rather
                    // than CodeMirror's default generated class names with colors baked into JS.
                    syntaxHighlighting(classHighlighter),
                    // CodeMirror renders its own role="textbox" element inside the host div, and that is what
                    // assistive technology lands on; a label on the wrapper is not exposed as its name.
                    contentAttributesRef.current.of(contentAttributesExtension(ariaLabel, invalid, ariaErrorMessage)),
                    lineWrapping ? EditorView.lineWrapping : [],
                    compartment.of(readOnlyExtension(readOnly)),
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
        // Everything but editorId is read for its initial value only; the effects below push later changes in.
        // mode and lineWrapping are baked into the initial state; remount with a new key to change them.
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
