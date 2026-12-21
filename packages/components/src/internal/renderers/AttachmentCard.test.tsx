/*
 * Copyright (c) 2023-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React from 'react';
import { render } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { LoadingState } from '../../public/LoadingState';

import { AttachmentCard } from './AttachmentCard';

const DEFAULT_PROPS = {
    attachment: { name: 'name.txt', iconFontCls: 'fa-test' },
};

const UNAVAILABLE_ATTACHMENT = {
    attachment: { name: 'name.txt', iconFontCls: 'fa-test', unavailable: true },
};

describe('AttachmentCard', () => {
    function validate(
        rendered = true,
        iconFontCls = 'fa-test',
        loadingCount = 0,
        descriptionCount = 0,
        available = true,
        canDownload = true,
        canRemove = true,
        canCopy = false
    ): void {
        const renderedCount = rendered ? 1 : 0;
        const isImage = iconFontCls === null;
        const isLoading = loadingCount > 0;

        expect(document.querySelectorAll('.attachment-card')).toHaveLength(renderedCount);
        expect(document.querySelectorAll('.attachment-card__body')).toHaveLength(renderedCount);
        expect(document.querySelectorAll('.attachment-card__icon')).toHaveLength(renderedCount);
        expect(document.querySelectorAll('.attachment-card__icon_img')).toHaveLength(
            isImage && !isLoading ? renderedCount : 0
        );
        expect(document.querySelectorAll('.attachment-card__icon_tile')).toHaveLength(!isImage ? renderedCount : 0);
        expect(document.querySelectorAll('.attachment-card__content')).toHaveLength(renderedCount);
        expect(document.querySelectorAll('.attachment-card__description')).toHaveLength(descriptionCount);
        expect(document.querySelectorAll('.attachment-card__size')).toHaveLength(renderedCount);
        expect(document.querySelectorAll('.attachment-unavailable')).toHaveLength(available ? 0 : 1);

        const showMenu = canDownload || canRemove || canCopy;
        expect(document.querySelectorAll('.attachment-unavailable-wide')).toHaveLength(available || showMenu ? 0 : 1);
        expect(document.querySelectorAll('.attachment-card__menu')).toHaveLength(
            isLoading || !showMenu ? 0 : renderedCount
        );
        expect(document.querySelectorAll('.fa-spinner')).toHaveLength(loadingCount);

        if (!isImage) {
            expect(document.querySelectorAll('.' + iconFontCls)).toHaveLength(1);
        }

        expect(document.querySelectorAll('.lk-menu-item')).toHaveLength(
            (canDownload ? 1 : 0) + (canRemove ? 1 : 0) + (canCopy ? 1 : 0)
        );
    }

    test('default props', () => {
        render(<AttachmentCard {...DEFAULT_PROPS} />);
        validate();
        expect(document.querySelector('.attachment-card').getAttribute('title')).toBe(DEFAULT_PROPS.attachment.name);
        expect(document.querySelector('.attachment-card__name').innerHTML).toBe(DEFAULT_PROPS.attachment.name);
    });

    test('onDownload with allowDownload true', async () => {
        const onDownload = jest.fn();
        render(<AttachmentCard {...DEFAULT_PROPS} allowDownload onDownload={onDownload} />);
        await userEvent.click(document.querySelector('.attachment-card__body'));
        expect(onDownload).toHaveBeenCalledTimes(1);
    });

    test('onDownload with allowDownload true, but attachment unavailable', async () => {
        const onDownload = jest.fn();
        render(<AttachmentCard {...UNAVAILABLE_ATTACHMENT} allowDownload onDownload={onDownload} />);
        validate(true, 'fa-test', 0, 0, false, false);
        await userEvent.click(document.querySelector('.attachment-card__body'));
        expect(onDownload).toHaveBeenCalledTimes(0);
    });

    test('onDownload with allowDownload false', async () => {
        const onDownload = jest.fn();
        render(<AttachmentCard {...DEFAULT_PROPS} allowDownload={false} onDownload={onDownload} />);
        await userEvent.click(document.querySelector('.attachment-card__body'));
        expect(onDownload).toHaveBeenCalledTimes(0);
    });

    test('with title', () => {
        const attachment = { name: 'dir/name.txt', title: 'name.txt', iconFontCls: 'fa-test' };
        render(<AttachmentCard attachment={attachment} />);
        validate();
        expect(document.querySelector('.attachment-card').getAttribute('title')).toBe(attachment.name);
        expect(document.querySelector('.attachment-card__name').innerHTML).toBe(attachment.title);
    });

    test('with title and styling', () => {
        const attachment = { name: 'dir/name.txt', title: 'name.txt', iconFontCls: 'fa-test' };
        render(<AttachmentCard attachment={attachment} titleStyle={{ backgroundColor: 'green' }} />);
        validate();
        expect(document.querySelector('.attachment-card').getAttribute('title')).toBe(attachment.name);
        const cardName = document.querySelector('.attachment-card__name');
        expect(cardName.innerHTML).toBe(attachment.title);
        expect(cardName.getAttribute('class')).toContain('status-pill');
        expect(cardName.getAttribute('style')).toBe('background-color: green;');
    });

    test('iconFontCls from name', () => {
        const attachment = { name: 'dir/name.txt', title: 'name.txt' };
        render(<AttachmentCard attachment={attachment} />);
        validate(true, 'fa-file-text-o');
    });

    test('with description', () => {
        const attachment = { name: 'dir/name.txt', title: 'name.txt', description: 'testing description for card' };
        render(<AttachmentCard attachment={attachment} />);
        validate(true, 'fa-file-text-o', 0, 1);
    });

    test('without attachment', () => {
        render(<AttachmentCard {...DEFAULT_PROPS} attachment={undefined} />);
        validate(false, null, 0, undefined, true, false, false);
    });

    test('loadingState non-image', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                attachment={{ ...DEFAULT_PROPS.attachment, loadingState: LoadingState.LOADING }}
            />
        );
        validate(true, DEFAULT_PROPS.attachment.iconFontCls, 1, 0, true, false, false);
    });

    test('loadingState image', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                attachment={{ ...DEFAULT_PROPS.attachment, name: 'test.png', loadingState: LoadingState.LOADING }}
            />
        );
        validate(true, null, 2, 0, true, false, false);
    });

    test('image attachment', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                attachment={{ ...DEFAULT_PROPS.attachment, name: 'test.png' }}
                imageCls="testcls"
                imageURL="testurl"
            />
        );
        validate(true, null);
        expect(document.querySelectorAll('.testcls')).toHaveLength(1);
        expect(document.querySelector('.attachment-card__icon_img').getAttribute('src')).toBe('testurl');
        expect(document.querySelector('.attachment-card__icon_img').getAttribute('alt')).toBe('test.png');
    });

    test('image attachment, with onCopyLink', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                attachment={{ ...DEFAULT_PROPS.attachment, name: 'test.png' }}
                imageCls="testcls"
                imageURL="testurl"
                onCopyLink={jest.fn()}
            />
        );
        validate(true, null, 0, 0, true, true, true, true);
        expect(document.querySelectorAll('.testcls')).toHaveLength(1);
        expect(document.querySelector('.attachment-card__icon_img').getAttribute('src')).toBe('testurl');
        expect(document.querySelector('.attachment-card__icon_img').getAttribute('alt')).toBe('test.png');
    });

    test('image attachment, unavailable', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                allowDownload
                attachment={{ ...DEFAULT_PROPS.attachment, name: 'test.png', unavailable: true }}
                imageCls="testcls"
                imageURL="testurl"
            />
        );
        validate(true, 'fa-test', 0, 0, false, false);
        expect(document.querySelectorAll('.testcls')).toHaveLength(0);
        expect(document.querySelectorAll('.attachment-card__icon_img')).toHaveLength(0);
        expect(document.querySelectorAll('.attachment-card__icon_img')).toHaveLength(0);
    });

    test('image attachment, with onCopyLink, unavailable', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                allowDownload
                attachment={{ ...DEFAULT_PROPS.attachment, name: 'test.png', unavailable: true }}
                imageCls="testcls"
                imageURL="testurl"
                onCopyLink={jest.fn()}
            />
        );
        validate(true, 'fa-test', 0, 0, false, false);
        expect(document.querySelectorAll('.testcls')).toHaveLength(0);
        expect(document.querySelectorAll('.attachment-card__icon_img')).toHaveLength(0);
        expect(document.querySelectorAll('.attachment-card__icon_img')).toHaveLength(0);
    });

    test('recently created', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                attachment={{ ...DEFAULT_PROPS.attachment, created: new Date().valueOf(), size: 1024 }}
            />
        );
        validate();
        expect(document.querySelector('.attachment-card__size').innerHTML).toContain(' File attached');
    });

    test('formatBytes', () => {
        render(
            <AttachmentCard
                {...DEFAULT_PROPS}
                attachment={{ ...DEFAULT_PROPS.attachment, created: new Date('2020-01-01').valueOf(), size: 1024 }}
            />
        );
        validate();
        expect(document.querySelector('.attachment-card__size').innerHTML).toBe('1 KB');
    });

    test('outerCls', () => {
        render(<AttachmentCard {...DEFAULT_PROPS} outerCls="outer-class-test" />);
        validate();
        expect(document.querySelectorAll('.outer-class-test')).toHaveLength(1);
    });
});
