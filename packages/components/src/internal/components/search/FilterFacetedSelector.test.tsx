/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { act } from 'react';

import { Filter } from '@labkey/api';

import { render } from '@testing-library/react';

import { getTestAPIWrapper } from '../../APIWrapper';
import { getQueryTestAPIWrapper } from '../../query/APIWrapper';
import { renderWithAppContext } from '../../test/reactTestLibraryHelpers';

import { FilterFacetedSelector } from './FilterFacetedSelector';
import { QueryColumn } from '../../../public/QueryColumn';
import { MULTI_CHOICE_TYPE } from '../domainproperties/PropDescType';
import { TEXT_CHOICE_CONCEPT_URI } from '../domainproperties/constants';
import { naturalSort } from '../../../public/sort';

const valuesListShort = ['ed', 'ned', '', 'ted', 'red', 'bed'];
const allDisplayValuesShort = ['[All]', '[blank]', 'bed', 'ed', 'ned', 'red', 'ted'];
const allWithoutBlankDisplayValuesShort = ['[All]', 'bed', 'ed', 'ned', 'red', 'ted'];
const valuesListLong = [...valuesListShort, 'hop', '1', 'pop', 'all', 'ball', 'fall', 'wall'];
const allDisplayValuesLong = [
    '[All]',
    '[blank]',
    '1',
    'all',
    'ball',
    'bed',
    'ed',
    'fall',
    'hop',
    'ned',
    'pop',
    'red',
    'ted',
    'wall',
];

const distinctValuesResp = {
    values: valuesListShort,
    schemaName: 'samples',
    queryName: 'sampleType1',
};

const distinctValuesRespLong = {
    values: valuesListLong,
    schemaName: 'samples',
    queryName: 'sampleType1',
};

const distinctValuesRespSearch = {
    values: ['hop', 'pop'],
    schemaName: 'samples',
    queryName: 'sampleType1',
};

const distinctValuesWithoutBlankResp = {
    values: ['ed', 'ned', 'ted', 'red', 'bed'],
    schemaName: 'samples',
    queryName: 'sampleType1',
};

// distinct and ordered, so the expectations below pin down which values survived the truncation
const choiceValues = (count: number): string[] =>
    Array.from({ length: count }, (_, i) => 'v' + String(i).padStart(3, '0'));

const largeValues = choiceValues(251);
const largeValuesDisplay = ['[blank]', ...largeValues.slice(0, 250)];

const DEFAULT_PROPS = {
    api: getTestAPIWrapper(jest.fn, {
        query: getQueryTestAPIWrapper(jest.fn, {
            selectDistinctRows: jest.fn().mockResolvedValue(distinctValuesResp),
        }),
    }),
    fieldKey: 'stringField',
    fieldFilters: null,
    selectDistinctOptions: null,
    showSearchLength: 10,
    canBeBlank: true,
};

const DEFAULT_PROPS_LONG = {
    api: getTestAPIWrapper(jest.fn, {
        query: getQueryTestAPIWrapper(jest.fn, {
            selectDistinctRows: options => {
                if (options.filterArray?.[0]) return Promise.resolve(distinctValuesRespSearch);
                return Promise.resolve(distinctValuesRespLong);
            },
        }),
    }),
    fieldKey: 'stringField',
    fieldFilters: null,
    selectDistinctOptions: null,
    showSearchLength: 10,
    canBeBlank: true,
};

const textChoiceField = new QueryColumn({
    caption: 'Text Choice Field',
    fieldKey: 'stringField',
    jsonType: 'string',
    conceptURI: TEXT_CHOICE_CONCEPT_URI,
});

const mvtcField = new QueryColumn({
    caption: 'Multi Value String Field',
    fieldKey: 'stringField',
    jsonType: 'ARRAY',
    rangeURI: MULTI_CHOICE_TYPE.rangeURI,
    validValues: ['a', 'ab', 'cc', 'cD', 'A,B', 'de'],
});

const mvtcLargeField = new QueryColumn({
    caption: 'Multi Value String Field',
    fieldKey: 'stringField',
    jsonType: 'ARRAY',
    rangeURI: MULTI_CHOICE_TYPE.rangeURI,
    validValues: largeValues,
});

describe('FilterFacetedSelector', () => {
    function validate(
        checkedOptions: string[],
        valueTags: string[],
        allOptions?: string[],
        hasTypeAheadInput?: boolean
    ): void {
        expect(document.querySelectorAll('.filter-faceted__typeahead-input')).toHaveLength(hasTypeAheadInput ? 1 : 0);

        if (allOptions) {
            const valuesDivs = document.querySelectorAll('.filter-faceted__li');

            expect(valuesDivs.length).toBe(allOptions.length);

            for (let ind = 0; ind < allOptions.length; ind++) {
                const valuesDiv = valuesDivs.item(ind);
                const value = valuesDiv.querySelector('.filter-faceted__value').textContent;
                expect(value).toEqual(allOptions[ind]);

                const checkBox = valuesDiv.querySelector('.form-check-input');
                if (checkedOptions.indexOf(allOptions[ind]) > -1) {
                    expect(checkBox.getAttribute('checked')).not.toBeNull();
                } else {
                    expect(checkBox.getAttribute('checked')).toBeNull();
                }
            }
        }

        if (valueTags) {
            const valuesTagDivs = document.querySelectorAll('.filter-status-value');
            expect(valuesTagDivs.length).toBe(valueTags.length);
            for (let ind = 0; ind < valueTags.length; ind++) {
                const tagDiv = valuesTagDivs.item(ind);
                expect(tagDiv.textContent).toEqual(valueTags[ind]);
            }
        }
    }

    // returns the selectDistinctRows mock so a test can assert the maxRows probe, or that nothing was queried
    async function renderSelector(values: string[], field?: QueryColumn): Promise<jest.Mock> {
        const selectDistinctRows = jest
            .fn()
            .mockResolvedValue({ values, schemaName: 'samples', queryName: 'sampleType1' });

        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    api={getTestAPIWrapper(jest.fn, {
                        query: getQueryTestAPIWrapper(jest.fn, { selectDistinctRows }),
                    })}
                    field={field}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();
        return selectDistinctRows;
    }

    test('with no initial filter', async () => {
        await act(async () => {
            render(<FilterFacetedSelector {...DEFAULT_PROPS} />);
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(allDisplayValuesShort, [], allDisplayValuesShort, false);
    });

    test('is Folder field', async () => {
        await act(async () => {
            renderWithAppContext(<FilterFacetedSelector {...DEFAULT_PROPS} fieldKey="folder" />, {
                serverContext: {
                    moduleContext: {
                        samplemanagement: {
                            archivedContainers: ['ned', 'red'],
                        },
                    },
                },
            });
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        const options = ['[All]', '[blank]', 'bed', 'ed', 'nedArchived', 'redArchived', 'ted'];
        validate(options, [], options, false);
    });

    test('with no initial filter, not blank', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...{
                        ...DEFAULT_PROPS,
                        api: getTestAPIWrapper(jest.fn, {
                            query: getQueryTestAPIWrapper(jest.fn, {
                                selectDistinctRows: jest.fn().mockResolvedValue(distinctValuesWithoutBlankResp),
                            }),
                        }),
                        canBeBlank: false,
                    }}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(allWithoutBlankDisplayValuesShort, [], allWithoutBlankDisplayValuesShort, false);
    });

    test('with no initial filter, many values, can be blank', async () => {
        const selectDistinctRows = await renderSelector(largeValues);

        expect(selectDistinctRows).toHaveBeenCalledWith(expect.objectContaining({ maxRows: 251 }));
        validate([], [], largeValuesDisplay, true);
        expect(document.body.textContent).toContain('There are more than 250 distinct values');
    });

    test('text choice field, many values, under the choice limit', async () => {
        const selectDistinctRows = await renderSelector(largeValues, textChoiceField);

        expect(selectDistinctRows).toHaveBeenCalledWith(expect.objectContaining({ maxRows: 501 }));
        // all 251 values are listed and checked, with [All] since nothing was truncated
        validate(['[All]', ...largeValues], [], ['[All]', ...largeValues], true);
        expect(document.body.textContent).not.toContain('distinct values');
    });

    test('text choice field, over the choice limit', async () => {
        const tooMany = choiceValues(501);
        await renderSelector(tooMany, textChoiceField);

        // truncated to the first 500, so no [All] and the message names the raised limit
        validate([], [], ['[blank]', ...tooMany.slice(0, 500)], true);
        expect(document.body.textContent).toContain('There are more than 500 distinct values');
    });

    test('multi choice field, many values, under the choice limit', async () => {
        const selectDistinctRows = await renderSelector([], mvtcLargeField);

        // the declared choices are used as-is, so nothing is queried and nothing is truncated at 250
        expect(selectDistinctRows).not.toHaveBeenCalled();
        validate([], [], ['[All]', ...largeValues], true);
        expect(document.body.textContent).not.toContain('distinct values');
    });

    test('with eq filter', async () => {
        await act(async () => {
            render(<FilterFacetedSelector {...DEFAULT_PROPS} fieldFilters={[Filter.create('stringField', 'ed')]} />);
        });
        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(['ed'], ['ed'], allDisplayValuesShort, false);
    });

    test('with is blank filter', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[Filter.create('stringField', null, Filter.Types.ISBLANK)]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(['[blank]'], ['[blank]'], allDisplayValuesShort, false);
    });

    test('with not eq filter', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[Filter.create('stringField', 'ed', Filter.Types.NOT_EQUAL)]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(
            ['[blank]', 'bed', 'ned', 'red', 'ted'],
            ['[blank]', 'bed', 'ned', 'red', 'ted'],
            allDisplayValuesShort,
            false
        );
    });

    test('with is not blank filter', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[Filter.create('stringField', null, Filter.Types.NONBLANK)]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(['bed', 'ed', 'ned', 'red', 'ted'], ['bed', 'ed', 'ned', 'red', 'ted'], allDisplayValuesShort, false);
    });

    test('with in filter', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[Filter.create('stringField', 'ed;ned', Filter.Types.IN)]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();
        expect(document.querySelectorAll('.filter-expression__input-select')).toHaveLength(0);
        validate(['ed', 'ned'], ['ed', 'ned'], allDisplayValuesShort, false);
    });

    test('with not in filter', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[Filter.create('stringField', 'ed;ned', Filter.Types.NOT_IN)]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(['[blank]', 'bed', 'red', 'ted'], ['[blank]', 'bed', 'red', 'ted'], allDisplayValuesShort, false);
    });

    test('with multiple filters, first is supported', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[
                        Filter.create('stringField', 'ed;ned', Filter.Types.NOT_IN),
                        Filter.create('stringField', 'bed', Filter.Types.GT),
                    ]}
                />
            );
        });
        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(['[blank]', 'bed', 'red', 'ted'], ['[blank]', 'bed', 'red', 'ted'], allDisplayValuesShort, false);
    });

    test('with multiple filters, first is not supported', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    fieldFilters={[
                        Filter.create('stringField', 'bed', Filter.Types.GT),
                        Filter.create('stringField', 'ed;ned', Filter.Types.NOT_IN),
                    ]}
                />
            );
        });
        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate([], [], allDisplayValuesShort, false);
    });

    test('with type ahead input', async () => {
        await act(async () => {
            render(<FilterFacetedSelector {...DEFAULT_PROPS_LONG} />);
        });
        expect(document.querySelector('.fa-spinner')).toBeNull();

        validate(allDisplayValuesLong, [], allDisplayValuesLong, true);
    });

    test('multi choice field, no filter', async () => {
        await act(async () => {
            render(<FilterFacetedSelector {...DEFAULT_PROPS} field={mvtcField} />);
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        expect(document.querySelectorAll('.filter-expression__input-select')).toHaveLength(1);
        expect(document.querySelector('div.select-input__single-value').textContent).toBe('Contains All');

        validate([], [], ['[All]', ...mvtcField.validValues].sort(naturalSort), false);
    });

    test('multi choice field, with filter to some values', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    field={mvtcField}
                    fieldFilters={[Filter.create('stringField', ['bed', 'red'], Filter.Types.ARRAY_CONTAINS_ALL)]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();
        expect(document.querySelectorAll('.filter-expression__input-select')).toHaveLength(1);
        expect(document.querySelector('div.select-input__single-value').textContent).toBe('Contains All');

        validate(['bed', 'red'], ['bed', 'red'], ['[All]', ...mvtcField.validValues].sort(naturalSort), false);
    });

    test('multi choice field, with filter to all values', async () => {
        await act(async () => {
            render(
                <FilterFacetedSelector
                    {...DEFAULT_PROPS}
                    field={mvtcField}
                    fieldFilters={[
                        Filter.create('stringField', mvtcField.validValues, Filter.Types.ARRAY_CONTAINS_NONE),
                    ]}
                />
            );
        });

        expect(document.querySelector('.fa-spinner')).toBeNull();

        expect(document.querySelector('div.select-input__single-value').textContent).toBe('Contains None');

        validate(['[All]', ...mvtcField.validValues], [], ['[All]', ...mvtcField.validValues].sort(naturalSort), false);
    });
});
