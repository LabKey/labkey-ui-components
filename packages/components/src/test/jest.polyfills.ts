/*
 * Copyright (c) 2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { TextDecoder, TextEncoder } from 'util';

// JSDom treats TextEncoder/TextDecoder as Node globals and omits them, but react-router constructs an encoder at module
// scope, so anything importing it throws before a test can run. Browsers provide these natively.
globalThis.TextEncoder = TextEncoder;
globalThis.TextDecoder = TextDecoder as typeof globalThis.TextDecoder;

// CodeMirror measures text with Range.getClientRects() whenever it has to scroll a selection into view. JSDom
// implements Range but not that method, so the measure pass throws inside a requestAnimationFrame callback, where
// it surfaces as an unhandled exception rather than a test failure. Geometry is fake under test; the document and
// selection models, which are what the tests assert on, are exact.
if (typeof Range !== 'undefined' && !Range.prototype.getClientRects) {
    Range.prototype.getClientRects = function () {
        return Object.assign([], { item: () => null }) as unknown as DOMRectList;
    };
    Range.prototype.getBoundingClientRect = function () {
        return { bottom: 0, height: 0, left: 0, right: 0, toJSON: () => ({}), top: 0, width: 0, x: 0, y: 0 };
    };
}
