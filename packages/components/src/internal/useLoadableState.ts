/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { Dispatch, SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { LoadingState } from '../public/LoadingState';

import { isAbortedRequest } from './request';
import { resolveErrorMessage } from './util/messaging';

interface ResolveErrorArgs {
    nounPlural: string;
    nounSingular: string;
    verb?: string;
}

export interface LoadableState<T> {
    error: string;
    load: () => Promise<void>;
    loadingState: LoadingState;
    setError: Dispatch<SetStateAction<string>>;
    setLoadingState: Dispatch<SetStateAction<LoadingState>>;
    setValue: Dispatch<SetStateAction<T>>;
    value: T;
}

export type Loader<T> = () => Promise<T>;

/**
 * An aborted load is not an error: it leaves the state INITIALIZED without retrying, so a consumer that outlives the
 * route it loaded on must use requests with `cancellable: false`. Only the latest load updates state; a load superseded
 * by another, or still pending at unmount, is ignored.
 */
export function useLoadableState<T>(loader: Loader<T>, resolveErrorArgs?: ResolveErrorArgs): LoadableState<T> {
    const { nounPlural, nounSingular, verb } = resolveErrorArgs ?? {};
    const [error, setError] = useState<string>(undefined);
    const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.INITIALIZED);
    const [value, setValue] = useState<T>(undefined);
    const latestLoadId = useRef(0);
    const load = useCallback(async () => {
        const loadId = ++latestLoadId.current;
        setError(undefined);
        setLoadingState(LoadingState.LOADING);

        try {
            const result = await loader();
            if (loadId !== latestLoadId.current) return;
            setValue(result);
            setLoadingState(LoadingState.LOADED);
        } catch (e) {
            if (loadId !== latestLoadId.current) return;

            // An aborted request didn't fail, it just never loaded
            if (isAbortedRequest(e)) {
                setLoadingState(LoadingState.INITIALIZED);
                return;
            }

            // Note: it's important to log the error here, because if consumers don't use the error object returned here
            // then you may not know an error happened, so this way we at least have some trace of an issue.
            console.error(e);
            setError(resolveErrorMessage(e, nounSingular, nounPlural, verb));
            // We set value to undefined here because it's possible we loaded something correctly once before, but the
            // loader changed and load got triggered again.
            setValue(undefined);
            setLoadingState(LoadingState.LOADED);
        }
    }, [loader, nounPlural, nounSingular, verb]);
    const state = useMemo(
        () => ({
            error,
            load,
            loadingState,
            setError,
            setLoadingState,
            setValue,
            value,
        }),
        [error, load, loadingState, value]
    );

    const ignorePendingLoads = useCallback(() => {
        latestLoadId.current++;
    }, []);

    useEffect(() => {
        load();
        return ignorePendingLoads;
    }, [ignorePendingLoads, load]);

    return state;
}
