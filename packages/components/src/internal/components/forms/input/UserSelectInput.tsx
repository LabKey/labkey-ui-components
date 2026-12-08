/*
 * Copyright (c) 2019-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced in
 * any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { FC, memo, useCallback, useMemo, useState } from 'react';

import { User } from '@labkey/api';

import { naturalSort } from '../../../../public/sort';

import { useAppContext } from '../../../AppContext';

import { resolveErrorMessage } from '../../../util/messaging';

import { FetchedGroup } from '../../security/APIWrapper';

import { SelectInput, SelectInputOption, SelectInputProps } from './SelectInput';

function generateKey(permissions?: string | string[], containerPath?: string): string {
    let key = 'allPermissions';
    if (permissions) {
        if (Array.isArray(permissions)) {
            key = permissions.sort(naturalSort).join(';');
        } else {
            key = permissions;
        }
    }
    if (containerPath) {
        key = [containerPath, key].join('|');
    }
    return key;
}

interface UserSelectInputProps extends Omit<SelectInputProps, 'delimiter' | 'loadOptions'> {
    containerPath?: string;
    includeGroups?: boolean;
    includeInactive?: boolean;
    // specify whether this Select should correspond with a NotifyList on the server
    notifyList?: boolean;
    permissions?: string | string[];
    useEmail?: boolean;
}

export const getUserGroupOptions = (
    users: User[],
    groups?: FetchedGroup[],
    input?: string,
    notifyList?: boolean,
    useEmail?: boolean
): SelectInputOption[] => {
    const sanitizedInput = input?.trim().toLowerCase();
    const userOptions = users
        ?.filter(v => !sanitizedInput || v.displayName?.toLowerCase().includes(sanitizedInput))
        .map<SelectInputOption>(v => ({
            label: v.displayName,
            value: notifyList ? v.displayName : useEmail ? v.email : v.userId,
        }));

    if (groups?.length > 0) {
        const groupOptions = groups
            .filter(g => g.isProjectGroup && (!sanitizedInput || g.name?.toLowerCase().includes(sanitizedInput)))
            .map<SelectInputOption>(v => ({ label: v.name, value: v.id }));
        if (groupOptions?.length > 0) {
            const options: SelectInputOption[] = [{ label: 'Project Groups', options: groupOptions }];
            if (userOptions?.length > 0) {
                options.push({ label: 'Users', options: userOptions });
            }

            return options;
        }
    }

    return userOptions;
};

export const UserSelectInput: FC<UserSelectInputProps> = memo(props => {
    const {
        clearCacheOnChange = false,
        containerPath,
        includeInactive,
        notifyList = false,
        permissions,
        useEmail = false,
        includeGroups = false,
        ...selectInputProps
    } = props;
    const key = useMemo(() => generateKey(permissions, containerPath), [containerPath, permissions]);
    const [error, setError] = useState<string>();
    const { api } = useAppContext();

    // SelectInput calls loadOptions on every keystroke, so load once and filter the typed input locally
    const loadUsersAndGroups = useMemo(() => {
        let request: Promise<[User[], FetchedGroup[]]>;
        return () => {
            request ??= Promise.all([
                api.security.getUsersWithPermissions(permissions, containerPath, includeInactive),
                includeGroups ? api.security.fetchGroups(containerPath, permissions, true) : undefined,
            ]);
            return request;
        };
    }, [api.security, containerPath, includeGroups, includeInactive, permissions]);

    const loadOptions = useCallback(
        async (input: string) => {
            try {
                const [users, groups] = await loadUsersAndGroups();
                return getUserGroupOptions(users, groups, input, notifyList, useEmail);
            } catch (e) {
                setError(resolveErrorMessage(e) ?? 'Failed to load users');
            }
        },
        [loadUsersAndGroups, notifyList, useEmail]
    );

    return (
        <SelectInput
            {...selectInputProps}
            clearCacheOnChange={clearCacheOnChange}
            delimiter={notifyList ? ';' : ','}
            disabled={error ? true : selectInputProps.disabled}
            key={key}
            loadOptions={loadOptions}
            placeholder={error ?? selectInputProps.placeholder}
        />
    );
});

UserSelectInput.displayName = 'UserSelectInput';
