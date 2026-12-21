/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import * as ReactRouter from 'react-router';

// Setters every package's __mocks__/react-router.ts must provide; react-router stays external to this bundle, so these
// reach the consuming package's mock.
interface RouterMockSetters {
    __setLocation: (location: Partial<Location>) => void;
    __setMatch: (match: Record<string, unknown>) => void;
    __setNavigate: (navigate: jest.Mock) => void;
    __setParams: (params: Record<string, string>) => void;
    __setSearchParams: (searchParams: URLSearchParams) => void;
    __setSetSearchParams: (setSearchParams: (updater: unknown) => void) => void;
}

const routerMock = ReactRouter as RouterMockSetters & typeof ReactRouter;

export function setTestRouterLocation(location: Partial<Location>): void {
    routerMock.__setLocation(location);
}

export function setTestRouterMatch(match: Record<string, unknown>): void {
    routerMock.__setMatch(match);
}

export function setTestRouterNavigate(navigate: jest.Mock): void {
    routerMock.__setNavigate(navigate);
}

export function setTestRouterParams(params: Record<string, string>): void {
    routerMock.__setParams(params);
}

export function setTestRouterSearchParams(searchParams: URLSearchParams): void {
    routerMock.__setSearchParams(searchParams);
}

export function setTestRouterSetSearchParams(setSearchParams: (updater: unknown) => void): void {
    routerMock.__setSetSearchParams(setSearchParams);
}
