import { useMemo } from 'react';
import { RouteObject, useMatches } from 'react-router';
import { ActionURL } from '@labkey/api';

/**
 * Converts a list of React Router path segments to a context key (used by our LabKeyAssistant).
 */
function pathSegmentsToContextKey(segments: string[]): string {
    if (segments[0] === '/') segments = segments.slice(1);
    if (segments.length === 0) return 'home';
    if (segments.length === 1 && segments[0] === '/*') return 'not-found';
    return segments
        .map(segment => segment.replace(':', '?'))
        .join('.')
        .toLowerCase();
}

/**
 * Given a list of RouteObjects it appends appPath to the handle, allowing us to get the app path pattern used for the
 * current page.
 */
export function addAppPathContextKeys(routes: RouteObject[], parentSegments = []): RouteObject[] {
    return routes.map(route => {
        const segments = route.path ? [...parentSegments, route.path] : parentSegments;
        return {
            ...route,
            handle: { ...route.handle, appPath: pathSegmentsToContextKey(segments) },
            children: route.children ? addAppPathContextKeys(route.children, segments) : undefined,
        } as RouteObject;
    });
}

/**
 * Grabs the appPath from the current route's handle (see addAppPaths above)
 */
export function useAppPathContextKey() {
    const matches = useMatches();
    return useMemo(() => {
        const currentMatch = matches[matches.length - 1];
        const appPath = (currentMatch.handle as Record<string, string>).appPath;
        const controller = ActionURL.getController();
        let action = ActionURL.getAction();
        if (action.toLowerCase() === 'appdev') action = 'app';

        return `page-${controller}-${action}-${appPath}`.toLowerCase();
    }, [matches]);
}
