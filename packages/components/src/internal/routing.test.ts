import { renderHook } from '@testing-library/react';
import { RouteObject, UIMatch, useMatches } from 'react-router';
import { __setAction, __setController } from '@labkey/api';

import { addAppPathContextKeys, pathSegmentsToContextKey, usePageContextKey } from './routing';

describe('pathSegmentsToContextKey', () => {
    test('root', () => {
        expect(pathSegmentsToContextKey([])).toBe('home');
        expect(pathSegmentsToContextKey(['/'])).toBe('home');
    });

    test('not found', () => {
        expect(pathSegmentsToContextKey(['/', '/*'])).toBe('not-found');
    });

    test('single segments', () => {
        expect(pathSegmentsToContextKey(['/', 'samples'])).toBe('samples');
        expect(pathSegmentsToContextKey(['/', 'samples', ':sampleType'])).toBe('samples.$sampletype');
        expect(pathSegmentsToContextKey(['/', 'samples', ':sampleType', ':id', 'aliquots'])).toBe(
            'samples.$sampletype.$id.aliquots'
        );
    });

    test('multi-segment paths', () => {
        expect(pathSegmentsToContextKey(['/', 'plates', 'templates', ':plateSetRowId/:plateRowId'])).toBe(
            'plates.templates.$platesetrowid.$platerowid'
        );
        expect(pathSegmentsToContextKey(['/', 'plates', ':plateSetRowId/assays'])).toBe('plates.$platesetrowid.assays');
        expect(pathSegmentsToContextKey(['/', 'samples/', ':sampleType'])).toBe('samples.$sampletype');
    });

    test('splats', () => {
        expect(pathSegmentsToContextKey(['/', 'rd/*'])).toBe('rd');
        expect(pathSegmentsToContextKey(['/', 'media', '*'])).toBe('media');
    });
});

describe('addAppPathContextKeys', () => {
    const appPath = (route: RouteObject): string => route.handle.appPath;

    test('nested routes', () => {
        const routes: RouteObject[] = [
            {
                path: '/',
                handle: { title: 'App' },
                children: [
                    { index: true },
                    {
                        path: 'samples',
                        children: [
                            { index: true },
                            {
                                path: ':sampleType',
                                children: [{ index: true }, { path: ':id/aliquots' }],
                            },
                        ],
                    },
                    { path: 'rd/*' },
                    { path: '/*' },
                ],
            },
        ];

        const [root] = addAppPathContextKeys(routes);
        expect(appPath(root)).toBe('home');
        expect(root.handle.title).toBe('App');

        const [index, samples, redirect, notFound] = root.children;
        expect(appPath(index)).toBe('home');
        expect(index.children).toBeUndefined();
        expect(appPath(samples)).toBe('samples');
        expect(appPath(samples.children[0])).toBe('samples');

        const sampleType = samples.children[1];
        expect(appPath(sampleType)).toBe('samples.$sampletype');
        expect(appPath(sampleType.children[0])).toBe('samples.$sampletype');
        expect(appPath(sampleType.children[1])).toBe('samples.$sampletype.$id.aliquots');

        expect(appPath(redirect)).toBe('rd');
        expect(appPath(notFound)).toBe('not-found');
    });

    test('does not mutate the input', () => {
        const routes: RouteObject[] = [{ path: 'samples', children: [{ path: ':id' }] }];
        addAppPathContextKeys(routes);
        expect(routes[0].handle).toBeUndefined();
        expect(routes[0].children[0].handle).toBeUndefined();
    });
});

describe('usePageContextKey', () => {
    const matchWithAppPath = (appPath: string): UIMatch => ({ handle: { appPath } }) as UIMatch;

    afterEach(() => {
        __setController('samplemanager');
        __setAction('app');
        jest.mocked(useMatches).mockReset();
    });

    test('outside a router', () => {
        jest.mocked(useMatches).mockImplementation(() => {
            throw new Error('useMatches must be used within a data router');
        });
        __setController('core');
        __setAction('projectBegin');
        expect(renderHook(() => usePageContextKey()).result.current).toBe('page-core-projectbegin');
    });

    test('appdev is treated as app', () => {
        __setAction('appDev');
        expect(renderHook(() => usePageContextKey()).result.current).toBe('page-samplemanager-app');
    });

    test('appends the appPath of the deepest match', () => {
        jest.mocked(useMatches).mockReturnValue([matchWithAppPath('home'), matchWithAppPath('samples.$sampletype')]);
        expect(renderHook(() => usePageContextKey()).result.current).toBe('page-samplemanager-app-samples.$sampletype');
    });

    test('lowercases the controller and action', () => {
        __setController('sampleManager');
        __setAction('App');
        jest.mocked(useMatches).mockReturnValue([matchWithAppPath('home')]);
        expect(renderHook(() => usePageContextKey()).result.current).toBe('page-samplemanager-app-home');
    });
});
