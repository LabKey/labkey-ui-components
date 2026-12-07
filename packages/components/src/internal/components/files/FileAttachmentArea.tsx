/*
 * Copyright (c) 2021-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ChangeEvent, DragEvent, FC, memo, useCallback, useState } from 'react';
import classNames from 'classnames';

import { cancelEvent } from '../../events';

interface SimpleFileAttachmentContainerProps {
    compact?: boolean;
    disabledMessage?: string; // Shown in place of the drop zone label when disabled
    onAttach: (files: File[]) => void;
}

/**
 * This component looks like the FileAttachmentContainer, but does significantly less. It only renders the file drop
 * area/input, it does not render attached files. This is useful if you render attached files separately from your
 * attachment area, such as in cases where files are automatically uploaded.
 */
export const FileAttachmentArea: FC<SimpleFileAttachmentContainerProps> = memo(props => {
    const { compact, disabledMessage, onAttach } = props;
    const disabled = !!disabledMessage;
    const [highlight, setHighlight] = useState<boolean>(false);
    const onChange = useCallback(
        (evt: ChangeEvent<HTMLInputElement>) => {
            cancelEvent(evt);
            onAttach(Array.from(evt.target.files));
        },
        [onAttach]
    );
    const onDrag = useCallback(
        (evt: DragEvent) => {
            cancelEvent(evt);
            if (!disabled) setHighlight(true);
        },
        [disabled]
    );
    const onDragLeave = useCallback((evt: DragEvent) => {
        cancelEvent(evt);
        setHighlight(false);
    }, []);
    const onDrop = useCallback(
        (evt: DragEvent) => {
            cancelEvent(evt);
            setHighlight(false);
            if (!disabled && evt.dataTransfer?.files) {
                onAttach(Array.from(evt.dataTransfer.files));
            }
        },
        [disabled, onAttach]
    );

    return (
        <div className="file-attachment-area" onDrop={onDrop}>
            <div className={classNames('file-upload__container', { 'file-upload__container--disabled': disabled })}>
                <label
                    className={classNames({
                        'file-upload__label': !compact,
                        'file-upload__label--compact': compact,
                        'file-upload__is-hover': highlight,
                    })}
                    htmlFor="simple-file-attachment-container"
                    onDragEnter={onDrag}
                    onDragLeave={onDragLeave}
                    onDragOver={onDrag}
                    onDrop={onDrop}
                >
                    <span className={classNames('fa fa-cloud-upload', { 'fa-2x': !compact })} aria-hidden="true" />{' '}
                    {disabledMessage ?? 'Select file or drag and drop here'}
                </label>
                <input
                    className="file-upload__input"
                    disabled={disabled}
                    id="simple-file-attachment-container"
                    multiple
                    onChange={onChange}
                    type="file"
                />
            </div>
        </div>
    );
});
FileAttachmentArea.displayName = 'FileAttachmentArea';
