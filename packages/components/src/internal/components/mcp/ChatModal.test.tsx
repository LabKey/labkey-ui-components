/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, useCallback, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import {
    ChatHistory,
    ChatHistoryProps,
    ChatModal,
    ChatPrompt,
    ChatPromptProps,
    ChatSessionProps,
    ChatSidebar,
    ChatSidebarProps,
    RenderSegment,
} from './ChatModal';
import { ChatMessage, ChatRole, ChatSegment } from './models';

const TITLE = 'Test Chat';

function makeMessage(overrides?: Partial<ChatMessage>): ChatMessage {
    return {
        id: overrides?.id ?? `msg-${Math.random()}`,
        role: ChatRole.assistant,
        timestamp: 0,
        ...overrides,
    };
}

function getHistoryProps(overrides?: Partial<ChatHistoryProps>): ChatHistoryProps {
    return {
        isPending: false,
        messages: [],
        ...overrides,
    };
}

type PromptHarnessProps = Omit<ChatPromptProps, 'prompt' | 'setPrompt'>;

function getPromptProps(overrides?: Partial<PromptHarnessProps>): PromptHarnessProps {
    return {
        focusOnMount: false,
        isPending: false,
        onInterrupt: jest.fn(),
        sendPrompt: jest.fn().mockResolvedValue(undefined),
        title: TITLE,
        ...overrides,
    };
}

const PromptHarness: FC<PromptHarnessProps> = props => {
    const [prompt, setPrompt] = useState('');
    return <ChatPrompt {...props} prompt={prompt} setPrompt={setPrompt} />;
};

function getSessionProps(overrides?: Partial<ChatSessionProps>): ChatSessionProps {
    return {
        focusOnMount: false,
        isPending: false,
        messages: [],
        onClose: jest.fn(),
        onInterrupt: jest.fn(),
        sendPrompt: jest.fn().mockResolvedValue(undefined),
        title: TITLE,
        ...overrides,
    };
}

function getTextarea(): HTMLTextAreaElement {
    return screen.getByLabelText(`${TITLE} Prompt`) as HTMLTextAreaElement;
}

function getPromptButton(): HTMLButtonElement {
    return document.querySelector('.prompt-button') as HTMLButtonElement;
}

// The prompt focuses itself from a zero-delay timeout after mount
function flushFocusTimer(): void {
    act(() => jest.runOnlyPendingTimers());
}

describe('ChatHistory', () => {
    describe('message rendering', () => {
        test('renders user messages as user-prompt and assistant text', () => {
            // Arrange
            const messages = [
                makeMessage({ id: 'u1', role: ChatRole.user, text: 'Hello there' }),
                makeMessage({ id: 'a1', role: ChatRole.assistant, text: 'Hi back' }),
            ];

            // Act
            render(<ChatHistory {...getHistoryProps({ messages })} />);

            // Assert - user message is in user-prompt bubble; assistant message is in assistant-response with its text
            const userBubble = document.querySelector('.chat-item.user-prompt');
            expect(userBubble).toHaveTextContent('Hello there');
            const assistantBubble = document.querySelector('.chat-item.assistant-response');
            expect(assistantBubble).toHaveTextContent('Hi back');
            expect(assistantBubble).not.toHaveClass('error-response');
        });

        test('renders assistant error and suppresses text/segments', () => {
            // Arrange
            const messages = [
                makeMessage({
                    id: 'e1',
                    role: ChatRole.assistant,
                    error: 'Something broke',
                    text: 'should not be shown',
                    segments: [{ type: 'text', text: 'also not shown' }],
                }),
            ];

            // Act
            render(<ChatHistory {...getHistoryProps({ messages })} />);

            // Assert - the error-response bubble shows the error and nothing else from text/segments
            const errorBubble = document.querySelector('.chat-item.assistant-response.error-response');
            expect(errorBubble).toHaveTextContent('Something broke');
            expect(screen.queryByText('should not be shown')).not.toBeInTheDocument();
            expect(screen.queryByText('also not shown')).not.toBeInTheDocument();
        });

        test('renders no chat items when there are no messages', () => {
            // Act
            render(<ChatHistory {...getHistoryProps()} />);

            // Assert - the history container is present but empty
            expect(document.querySelector('.chat-history')).toBeInTheDocument();
            expect(document.querySelectorAll('.chat-item')).toHaveLength(0);
        });
    });

    describe('pending state', () => {
        test('appends a pending bubble after the messages while isPending', () => {
            // Arrange
            const messages = [makeMessage({ id: 'u1', role: ChatRole.user, text: 'Hello there' })];

            // Act
            render(<ChatHistory {...getHistoryProps({ isPending: true, messages })} />);

            // Assert - the pending bubble renders the spinner and is the last chat item
            const pending = document.querySelector('.chat-item.assistant-response.pending');
            expect(pending).toBeInTheDocument();
            expect(pending).toHaveTextContent('Thinking...');
            const items = document.querySelectorAll('.chat-item');
            expect(items).toHaveLength(2);
            expect(items[1]).toBe(pending);
        });

        test('does not render a pending bubble when not pending', () => {
            // Act
            render(<ChatHistory {...getHistoryProps({ messages: [makeMessage({ id: 'a1', text: 'done' })] })} />);

            // Assert
            expect(document.querySelector('.chat-item.pending')).toBeNull();
        });
    });

    describe('segment rendering', () => {
        test('renders default html and text segments', () => {
            // Arrange
            const messages = [
                makeMessage({
                    id: 'a1',
                    segments: [
                        { type: 'html', html: '<strong>bold</strong>' },
                        { type: 'text', text: 'plain text segment' },
                    ],
                }),
            ];

            // Act
            render(<ChatHistory {...getHistoryProps({ messages })} />);

            // Assert - html segment renders via innerHTML; text segment renders as text node
            const htmlSegment = document.querySelector('.assistant-text strong');
            expect(htmlSegment).toHaveTextContent('bold');
            expect(screen.getByText('plain text segment')).toBeInTheDocument();
        });

        test('custom renderSegment overrides default rendering when defined', () => {
            // Arrange
            const renderSegment: RenderSegment = (segment, index) =>
                segment.type === 'text' ? (
                    <span data-testid="custom" key={index}>
                        CUSTOM:{segment.text}
                    </span>
                ) : undefined;
            const messages = [
                makeMessage({
                    id: 'a1',
                    segments: [
                        { type: 'text', text: 'one' },
                        { type: 'html', html: '<em>two</em>' },
                    ],
                }),
            ];

            // Act
            render(<ChatHistory {...getHistoryProps({ messages, renderSegment })} />);

            // Assert - text segment uses custom renderer; html segment falls through to default
            expect(screen.getByTestId('custom')).toHaveTextContent('CUSTOM:one');
            const htmlSegment = document.querySelector('.assistant-text em');
            expect(htmlSegment).toHaveTextContent('two');
        });

        test('unknown segment types render nothing', () => {
            // Arrange
            const messages = [
                makeMessage({
                    id: 'a1',
                    segments: [{ type: 'mystery', sql: 'select 1' } as ChatSegment],
                }),
            ];

            // Act
            render(<ChatHistory {...getHistoryProps({ messages })} />);

            // Assert - assistant response bubble exists but has no segment content rendered
            const bubble = document.querySelector('.chat-item.assistant-response');
            expect(bubble).toBeInTheDocument();
            expect(bubble?.textContent).toBe('');
        });
    });
});

describe('ChatPrompt', () => {
    describe('send behavior', () => {
        test('submit calls sendPrompt with trimmed value and clears the textarea', async () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            render(<PromptHarness {...getPromptProps({ sendPrompt })} />);
            const user = userEvent.setup();

            // Act
            await user.type(getTextarea(), '  hello world  ');
            await user.click(getPromptButton());

            // Assert - sendPrompt receives the trimmed value once and the textarea is reset
            expect(sendPrompt).toHaveBeenCalledTimes(1);
            expect(sendPrompt).toHaveBeenCalledWith('hello world');
            expect(getTextarea()).toHaveValue('');
        });

        test('Enter without shift submits, Shift+Enter does not', () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            render(<PromptHarness {...getPromptProps({ sendPrompt })} />);
            const textarea = getTextarea();

            // Act - Shift+Enter first (should not submit), then plain Enter (should submit)
            fireEvent.change(textarea, { target: { value: 'line one' } });
            fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
            // Assert - Shift+Enter did not call sendPrompt and did not clear input
            expect(sendPrompt).not.toHaveBeenCalled();
            expect(textarea).toHaveValue('line one');

            // Act - plain Enter
            fireEvent.keyDown(textarea, { key: 'Enter' });
            // Assert - plain Enter submits the trimmed prompt
            expect(sendPrompt).toHaveBeenCalledTimes(1);
            expect(sendPrompt).toHaveBeenCalledWith('line one');
        });

        test('empty / whitespace-only prompt does not send and submit is disabled', () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            render(<PromptHarness {...getPromptProps({ sendPrompt })} />);
            const textarea = getTextarea();

            // Act & Assert - with no input, the submit button is disabled
            const submitBtn = getPromptButton();
            expect(submitBtn).toHaveAttribute('type', 'submit');
            expect(submitBtn).toBeDisabled();

            // Act - typing whitespace and pressing Enter should still not send
            fireEvent.change(textarea, { target: { value: '   ' } });
            fireEvent.keyDown(textarea, { key: 'Enter' });

            // Assert - sendPrompt never called and submit remains disabled (trim() empty)
            expect(sendPrompt).not.toHaveBeenCalled();
            expect(submitBtn).toBeDisabled();
        });

        test('while isPending: stop button shown, submit hidden, send blocked', () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            const onInterrupt = jest.fn();
            render(<PromptHarness {...getPromptProps({ isPending: true, sendPrompt, onInterrupt })} />);

            // Act
            const textarea = getTextarea();
            fireEvent.change(textarea, { target: { value: 'queued prompt' } });
            fireEvent.keyDown(textarea, { key: 'Enter' });

            // Assert - submit button absent and sendPrompt not called
            expect(document.querySelector('button[type="submit"]')).toBeNull();
            expect(sendPrompt).not.toHaveBeenCalled();

            // Assert - the stop button is rendered in its place and calls onInterrupt(true)
            const stopBtn = getPromptButton();
            expect(stopBtn.querySelector('.fa-stop')).toBeInTheDocument();
            fireEvent.click(stopBtn);
            expect(onInterrupt).toHaveBeenCalledTimes(1);
            expect(onInterrupt).toHaveBeenCalledWith(true);
        });
    });

    describe('interrupt behavior', () => {
        test('stop refills the prompt with the last sent value when the input is empty', () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            const onInterrupt = jest.fn();
            const { rerender } = render(<PromptHarness {...getPromptProps({ sendPrompt, onInterrupt })} />);

            // Act - send a prompt, then simulate the pending state, then click stop
            fireEvent.change(getTextarea(), { target: { value: 'first prompt' } });
            fireEvent.keyDown(getTextarea(), { key: 'Enter' });
            expect(sendPrompt).toHaveBeenCalledWith('first prompt');
            expect(getTextarea()).toHaveValue('');

            rerender(<PromptHarness {...getPromptProps({ isPending: true, sendPrompt, onInterrupt })} />);
            fireEvent.click(getPromptButton());

            // Assert - interrupt fired and the empty input is repopulated with the last sent value
            expect(onInterrupt).toHaveBeenCalledWith(true);
            expect(getTextarea()).toHaveValue('first prompt');
        });

        test('stop preserves the current input when the user has typed something else', () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            const onInterrupt = jest.fn();
            const { rerender } = render(<PromptHarness {...getPromptProps({ sendPrompt, onInterrupt })} />);

            // Act - send a prompt, transition to pending, then type a new prompt before clicking stop
            fireEvent.change(getTextarea(), { target: { value: 'first prompt' } });
            fireEvent.keyDown(getTextarea(), { key: 'Enter' });

            rerender(<PromptHarness {...getPromptProps({ isPending: true, sendPrompt, onInterrupt })} />);
            fireEvent.change(getTextarea(), { target: { value: 'new draft' } });
            fireEvent.click(getPromptButton());

            // Assert - interrupt fired and the user's in-progress text is not overwritten
            expect(onInterrupt).toHaveBeenCalledWith(true);
            expect(getTextarea()).toHaveValue('new draft');
        });
    });

    describe('focus', () => {
        beforeEach(() => jest.useFakeTimers());
        afterEach(() => jest.useRealTimers());

        test('focuses the textarea on mount with focusOnMount', () => {
            render(<PromptHarness {...getPromptProps({ focusOnMount: true })} />);
            flushFocusTimer();

            expect(getTextarea()).toHaveFocus();
        });

        test('does not take focus on mount without focusOnMount', () => {
            render(<PromptHarness {...getPromptProps()} />);
            flushFocusTimer();

            expect(getTextarea()).not.toHaveFocus();
        });
    });

    describe('rendering', () => {
        test('labels the textarea with the title and renders the caution message', () => {
            // Act
            render(<PromptHarness {...getPromptProps({ title: 'Expression Assistant' })} />);

            // Assert - the aria-label is derived from the title so callers get distinct labels
            expect(screen.getByLabelText('Expression Assistant Prompt')).toBeInTheDocument();
            expect(document.querySelector('.chat-modal__caution')).toHaveTextContent(
                'AI can make mistakes. Double check any suggestions.'
            );
        });
    });
});

describe('ChatModal', () => {
    describe('composition', () => {
        test('renders ChatHistory and ChatPrompt with the session props', () => {
            // Arrange
            const renderSegment: RenderSegment = (segment, index) =>
                segment.type === 'text' ? (
                    <span data-testid="custom" key={index}>
                        CUSTOM:{segment.text}
                    </span>
                ) : undefined;
            const messages = [
                makeMessage({ id: 'u1', role: ChatRole.user, text: 'Hello there' }),
                makeMessage({ id: 'a1', segments: [{ type: 'text', text: 'one' }] }),
            ];

            // Act
            render(<ChatModal {...getSessionProps({ isPending: true, messages, renderSegment })} />);

            // Assert - the history renders the messages, the pending state, and the caller's renderSegment
            expect(document.querySelector('.chat-history')).toHaveTextContent('Hello there');
            expect(document.querySelector('.chat-item.pending')).toBeInTheDocument();
            expect(screen.getByTestId('custom')).toHaveTextContent('CUSTOM:one');

            // Assert - the prompt renders in the modal footer, labeled from the title
            expect(getTextarea()).toBeInTheDocument();
        });

        test('sendPrompt from the footer prompt reaches the caller', () => {
            // Arrange
            const sendPrompt = jest.fn().mockResolvedValue(undefined);
            render(<ChatModal {...getSessionProps({ sendPrompt })} />);

            // Act
            fireEvent.change(getTextarea(), { target: { value: 'hello world' } });
            fireEvent.keyDown(getTextarea(), { key: 'Enter' });

            // Assert
            expect(sendPrompt).toHaveBeenCalledTimes(1);
            expect(sendPrompt).toHaveBeenCalledWith('hello world');
        });

        test('the footer stop button forwards onInterrupt(true)', () => {
            // Arrange
            const onInterrupt = jest.fn();
            render(<ChatModal {...getSessionProps({ isPending: true, onInterrupt })} />);

            // Act
            fireEvent.click(getPromptButton());

            // Assert
            expect(onInterrupt).toHaveBeenCalledTimes(1);
            expect(onInterrupt).toHaveBeenCalledWith(true);
        });
    });

    describe('focus', () => {
        beforeEach(() => jest.useFakeTimers());
        afterEach(() => jest.useRealTimers());

        test('focuses the prompt rather than the modal with focusOnMount', () => {
            render(<ChatModal {...getSessionProps({ focusOnMount: true })} />);
            flushFocusTimer();

            expect(getTextarea()).toHaveFocus();
        });
    });

    describe('close behavior', () => {
        test('End Chat calls onInterrupt(false) then onClose', () => {
            // Arrange
            const onClose = jest.fn();
            const onInterrupt = jest.fn();
            render(<ChatModal {...getSessionProps({ onClose, onInterrupt })} />);

            // Act
            fireEvent.click(screen.getByRole('button', { name: /end chat/i }));

            // Assert - both handlers fire in order, interrupt receives false (non-user dismissal)
            expect(onInterrupt).toHaveBeenCalledTimes(1);
            expect(onInterrupt).toHaveBeenCalledWith(false);
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(onInterrupt.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
        });
    });
});

describe('ChatSidebar', () => {
    function getSidebarProps(overrides?: Partial<ChatSidebarProps>): ChatSidebarProps {
        return {
            ...getSessionProps(),
            bottomOffset: 0,
            loading: false,
            minimized: false,
            startNewChat: jest.fn(),
            toggleMinimized: jest.fn(),
            ...overrides,
        };
    }

    const SidebarHarness: FC<Partial<ChatSidebarProps>> = props => {
        const [minimized, setMinimized] = useState(false);
        const toggleMinimized = useCallback(() => setMinimized(current => !current), []);
        return <ChatSidebar {...getSidebarProps(props)} minimized={minimized} toggleMinimized={toggleMinimized} />;
    };

    function getHeaderButton(selector: string): HTMLButtonElement {
        return document.querySelector(`.chat-sidebar__buttons ${selector}`).closest('button');
    }

    describe('rendering', () => {
        test('renders the title, history and prompt in the default position', () => {
            // Arrange
            const messages = [makeMessage({ id: 'u1', role: ChatRole.user, text: 'Hello there' })];

            // Act
            render(<ChatSidebar {...getSidebarProps({ messages })} />);

            // Assert
            expect(document.querySelector('.chat-sidebar')).toHaveClass('chat-sidebar--br');
            expect(document.querySelector('.chat-sidebar__title')).toHaveTextContent(TITLE);
            expect(document.querySelector('.chat-history')).toHaveTextContent('Hello there');
            expect(getTextarea()).toBeInTheDocument();
            expect(screen.queryByText('Loading chat history...')).not.toBeInTheDocument();
        });

        test('shows a loading spinner after the messages while loading', () => {
            // Arrange
            const messages = [makeMessage({ id: 'a1', text: 'How can I help?' })];

            // Act
            render(<ChatSidebar {...getSidebarProps({ loading: true, messages })} />);

            // Assert
            expect(screen.getByText('How can I help?')).toBeInTheDocument();
            expect(screen.getByText('Loading chat history...')).toBeInTheDocument();
        });
    });

    describe('header buttons', () => {
        test('the new chat button calls startNewChat', () => {
            // Arrange
            const startNewChat = jest.fn();
            const onClose = jest.fn();
            render(<ChatSidebar {...getSidebarProps({ onClose, startNewChat })} />);

            // Act
            fireEvent.click(getHeaderButton('.fa-plus'));

            // Assert
            expect(startNewChat).toHaveBeenCalledTimes(1);
            expect(onClose).not.toHaveBeenCalled();
        });

        test('End Chat calls onInterrupt(false) then onClose', () => {
            // Arrange
            const onClose = jest.fn();
            const onInterrupt = jest.fn();
            render(<ChatSidebar {...getSidebarProps({ onClose, onInterrupt })} />);

            // Act
            fireEvent.click(screen.getByRole('button', { name: /end chat/i }));

            // Assert
            expect(onInterrupt).toHaveBeenCalledTimes(1);
            expect(onInterrupt).toHaveBeenCalledWith(false);
            expect(onClose).toHaveBeenCalledTimes(1);
            expect(onInterrupt.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
        });

        test('the minimize and restore buttons call toggleMinimized', () => {
            const toggleMinimized = jest.fn();
            const { rerender } = render(<ChatSidebar {...getSidebarProps({ toggleMinimized })} />);

            fireEvent.click(getHeaderButton('.fa-minus'));
            expect(toggleMinimized).toHaveBeenCalledTimes(1);

            rerender(<ChatSidebar {...getSidebarProps({ minimized: true, toggleMinimized })} />);
            fireEvent.click(getHeaderButton('.fa-chevron-up'));
            expect(toggleMinimized).toHaveBeenCalledTimes(2);
        });

        test('renders minimized from the minimized prop', () => {
            render(<ChatSidebar {...getSidebarProps({ minimized: true })} />);

            expect(document.querySelector('.chat-sidebar')).toHaveClass('chat-sidebar--minimized');
            expect(document.querySelector('.chat-history')).not.toBeInTheDocument();
            expect(screen.queryByLabelText(`${TITLE} Prompt`)).not.toBeInTheDocument();
        });

        test('minimizing hides the history and prompt until restored', () => {
            // Arrange
            render(<SidebarHarness />);

            // Act
            fireEvent.click(getHeaderButton('.fa-minus'));

            // Assert - minimized
            expect(document.querySelector('.chat-sidebar')).toHaveClass('chat-sidebar--minimized');
            expect(document.querySelector('.chat-history')).not.toBeInTheDocument();
            expect(screen.queryByLabelText(`${TITLE} Prompt`)).not.toBeInTheDocument();

            // Act - restore
            fireEvent.click(getHeaderButton('.fa-chevron-up'));

            // Assert - restored
            expect(document.querySelector('.chat-sidebar')).not.toHaveClass('chat-sidebar--minimized');
            expect(document.querySelector('.chat-history')).toBeInTheDocument();
            expect(getTextarea()).toBeInTheDocument();
        });

        test('keeps the drafted prompt across minimize and restore', () => {
            render(<SidebarHarness />);
            fireEvent.change(getTextarea(), { target: { value: 'unsent draft' } });

            fireEvent.click(getHeaderButton('.fa-minus'));
            fireEvent.click(getHeaderButton('.fa-chevron-up'));

            expect(getTextarea()).toHaveValue('unsent draft');
        });
    });

    describe('focus', () => {
        beforeEach(() => jest.useFakeTimers());
        afterEach(() => jest.useRealTimers());

        test('focuses the prompt on mount and on restore with focusOnMount', () => {
            render(<SidebarHarness focusOnMount />);
            flushFocusTimer();
            expect(getTextarea()).toHaveFocus();

            fireEvent.click(getHeaderButton('.fa-minus'));
            fireEvent.click(getHeaderButton('.fa-chevron-up'));
            flushFocusTimer();
            expect(getTextarea()).toHaveFocus();
        });

        test('does not take focus without focusOnMount', () => {
            render(<ChatSidebar {...getSidebarProps()} />);
            flushFocusTimer();

            expect(getTextarea()).not.toHaveFocus();
        });
    });

    describe('position', () => {
        test('choosing a position moves the sidebar and marks the choice active', () => {
            // Arrange
            render(<ChatSidebar {...getSidebarProps()} />);

            // Act
            fireEvent.click(getHeaderButton('.dropdown-toggle'));
            fireEvent.click(screen.getByText('Top Left'));

            // Assert
            const sidebar = document.querySelector('.chat-sidebar');
            expect(sidebar).toHaveClass('chat-sidebar--tl');
            expect(sidebar).not.toHaveClass('chat-sidebar--br');
            expect(screen.getByText('Top Left').closest('li')).toHaveClass('active');
            expect(screen.getByText('Bottom Right').closest('li')).not.toHaveClass('active');
        });
    });

    describe('bottom offset', () => {
        beforeEach(() => localStorage.clear());

        function getOffset(): string {
            return document.querySelector<HTMLElement>('.chat-sidebar').style.getPropertyValue('--chat-bottom-offset');
        }

        test('raises the sidebar by the offset in bottom positions', () => {
            render(<ChatSidebar {...getSidebarProps({ bottomOffset: 67 })} />);
            expect(getOffset()).toBe('67px');

            fireEvent.click(getHeaderButton('.dropdown-toggle'));
            fireEvent.click(screen.getByText('Bottom Left'));
            expect(getOffset()).toBe('67px');
        });

        test('ignores the offset in top positions', () => {
            render(<ChatSidebar {...getSidebarProps({ bottomOffset: 67 })} />);

            fireEvent.click(getHeaderButton('.dropdown-toggle'));
            fireEvent.click(screen.getByText('Top Right'));

            expect(getOffset()).toBe('');
        });

        test('sets no offset when it is zero', () => {
            render(<ChatSidebar {...getSidebarProps({ bottomOffset: 0 })} />);
            expect(getOffset()).toBe('');
        });
    });

    describe('position menu direction', () => {
        beforeEach(() => localStorage.clear());

        function getPositionMenu(): HTMLElement {
            return getHeaderButton('.dropdown-toggle').closest('.btn-group');
        }

        test('opens upward only while minimized in a bottom position', () => {
            render(<SidebarHarness />);
            expect(getPositionMenu()).not.toHaveClass('dropup');

            fireEvent.click(getHeaderButton('.fa-minus'));
            expect(getPositionMenu()).toHaveClass('dropup');

            fireEvent.click(getHeaderButton('.fa-chevron-up'));
            expect(getPositionMenu()).not.toHaveClass('dropup');
        });

        test('opens downward while minimized in a top position', () => {
            render(<SidebarHarness />);
            fireEvent.click(getHeaderButton('.dropdown-toggle'));
            fireEvent.click(screen.getByText('Top Left'));

            fireEvent.click(getHeaderButton('.fa-minus'));

            expect(getPositionMenu()).not.toHaveClass('dropup');
        });
    });
});
