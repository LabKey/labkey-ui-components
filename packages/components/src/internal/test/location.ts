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
 * Points ActionURL's controller, action, and container at another page, keeping any part left out; restore
 * window.location after each test (e.g., in jest.setup.ts).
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
