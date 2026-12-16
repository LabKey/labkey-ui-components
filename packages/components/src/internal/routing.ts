import { useMemo } from 'react';
import { RouteObject, useMatches, UIMatch } from 'react-router';
import { ActionURL } from '@labkey/api';

/**
 * Converts a list of React Router path segments to a context key (used by our LabKeyAssistant).
 */
export function pathSegmentsToContextKey(segments: string[]): string {
    if (segments[0] === '/') segments = segments.slice(1);
    if (segments.length === 0) return 'home';
    if (segments.length === 1 && segments[0] === '/*') return 'not-found';
    // A route path can span several URL segments, so split on '/' and drop splats:
    // ['plates', ':plateSetRowId/:plateRowId'] -> 'plates.$platesetrowid.$platerowid', ['rd/*'] -> 'rd'
    return segments
        .flatMap(segment => segment.split('/'))
        .filter(part => part && part !== '*')
        .map(part => part.replace(/^:/, '$'))
        .join('.')
        .toLowerCase();
}

/**
 * Given a list of RouteObjects it appends appPath to the handle, allowing us to get the app path pattern used for the
 * current page.
 */
export function addAppPathContextKeys(routes: RouteObject[], parentSegments: string[] = []): RouteObject[] {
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
 * Grabs the appPath from the current route's handle (see addAppPathContextKeys above)
 */
export function usePageContextKey(): string {
    let matches: UIMatch[] = undefined;

    try {
        matches = useMatches(); // eslint-disable-line react-hooks/rules-of-hooks
    } catch {
        // Ignore, this happens when useMatches is used outside a React Router context, which is all of LKS
    }

    return useMemo(() => {
        const parts = ['page', ActionURL.getController()];
        const action = ActionURL.getAction();
        parts.push(action.toLowerCase() === 'appdev' ? 'app' : action);

        // If we're in one of our apps grab the appPath added to the handle by addAppPathContextKeys above
        if (matches?.length > 0) {
            const currentMatch = matches[matches.length - 1];
            const appPath = (currentMatch.handle as Record<string, string>).appPath;
            if (appPath) parts.push(appPath);
        }

        return parts.join('-').toLowerCase();
    }, [matches]);
}
