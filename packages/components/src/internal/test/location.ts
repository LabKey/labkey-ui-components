/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { ActionURL } from '@labkey/api';

export interface TestLocation {
    action?: string;
    containerPath?: string;
    controller?: string;
}

/**
 * Sets the page URL's controller, action, and container, keeping any part left out. ActionURL.getContainer() prefers
 * the server context's container, so containerPath affects only code that parses the URL.
 */
export function setTestLocation(location: TestLocation): void {
    const current = ActionURL.getPathFromLocation();
    const {
        action = current.action,
        containerPath = current.containerPath,
        controller = current.controller,
    } = location;
    window.history.replaceState(null, '', ActionURL.buildURL(controller, action, containerPath));
}

/** Call from a Jest setup file so a setTestLocation() in one test doesn't carry into the next. */
export function restoreTestLocationAfterEach(): void {
    const url = window.location.href;
    afterEach(() => {
        window.history.replaceState(null, '', url);
    });
}
