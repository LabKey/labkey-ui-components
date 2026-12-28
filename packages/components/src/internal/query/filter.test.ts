/*
 * Copyright (c) 2022-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import { Filter } from '@labkey/api';

import { formatDate, getNDaysStrFromToday } from '../util/Date';

import { COLUMN_NOT_IN_FILTER_TYPE, getFilterLabKeySql, getLabKeySqlValue, getLegalIdentifier } from './filter';

const datePOSIX = 1596750283812; // Aug 6, 2020 14:44 America/Los_Angeles
const testDate = new Date(datePOSIX);

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const dateStr = formatDate(testDate, 'America/Los_Angeles', 'YYYY-MM-dd');
const dateTimeStr = formatDate(testDate, timezone, 'YYYY-MM-dd HH:mm');

const date2POSIX = 1597182283812; // Aug 11, 2020 14:44 America/Los_Angeles
const testDate2 = new Date(date2POSIX);
const dateStr2 = formatDate(testDate2, 'America/Los_Angeles', 'YYYY-MM-dd');
const dateTimeStr2 = formatDate(testDate2, timezone, 'YYYY-MM-dd HH:mm');

describe('getFilterLabKeySql', () => {
    test('has any value', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', null, Filter.Types.HAS_ANY_VALUE), 'string')).toBeNull();
    });

    test('column not in', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'test', COLUMN_NOT_IN_FILTER_TYPE), 'string')
        ).toBeNull();
    });

    test('simple operator, no filter value', () => {
        expect(getFilterLabKeySql(Filter.create('LookupField/Name', null, Filter.Types.ISBLANK), 'string')).toEqual(
            '"LookupField"."Name" IS NULL'
        );
    });

    test('eq, string', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.Equals), 'string')).toEqual(
            '"StringField" = \'ABC\''
        );
    });

    test('eq, string, with single quote in value', () => {
        const value = "with 'quote'";
        expect(getFilterLabKeySql(Filter.create('StringField', value, Filter.Types.Equals), 'string')).toEqual(
            "\"StringField\" = 'with ''quote'''"
        );
    });

    test('eq, string, with double quote in value', () => {
        const value = 'with "quote"';
        expect(getFilterLabKeySql(Filter.create('StringField', value, Filter.Types.Equals), 'string')).toEqual(
            '"StringField" = \'with "quote"\''
        );
    });

    test('eq, string, with single quote in field name', () => {
        const fieldName = "String'Field";
        expect(getFilterLabKeySql(Filter.create(fieldName, 'ABC', Filter.Types.Equals), 'string')).toEqual(
            "\"String'Field\" = 'ABC'"
        );
    });

    test('eq, string, with double quote in field name', () => {
        const fieldName = 'String"Field';
        expect(getFilterLabKeySql(Filter.create(fieldName, 'ABC', Filter.Types.Equals), 'string')).toEqual(
            '"String""Field" = \'ABC\''
        );
    });

    test('eq, string, with multiple double quotes in field name', () => {
        const fieldName = 'String"F"ield';
        expect(getFilterLabKeySql(Filter.create(fieldName, 'ABC', Filter.Types.Equals), 'string')).toEqual(
            '"String""F""ield" = \'ABC\''
        );
    });

    test('eq, string, with comma in field name', () => {
        const fieldName = 'With$CCom$Cma';
        expect(getFilterLabKeySql(Filter.create(fieldName, 'ABC', Filter.Types.Equals), 'string')).toEqual(
            '"With,Com,ma" = \'ABC\''
        );
    });

    test('eq, string, with other special characters in field name', () => {
        const fieldName = 'Part$D1/Special$S$A$B$T$PChars';
        expect(getFilterLabKeySql(Filter.create(fieldName, 'ABC', Filter.Types.Equals), 'string')).toEqual(
            '"Part$1"."Special/&}~.Chars" = \'ABC\''
        );
    });

    test('eq, string, multipart field keys', () => {
        expect(getFilterLabKeySql(Filter.create('StringField/Name', 'ABC', Filter.Types.Equals), 'string')).toEqual(
            '"StringField"."Name" = \'ABC\''
        );
    });

    test('startsWith', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.STARTS_WITH), 'string')).toEqual(
            "LOWER(\"StringField\") LIKE LOWER('ABC%') ESCAPE '!'"
        );
    });

    test('startsWith, contains quote', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', "AB'C", Filter.Types.STARTS_WITH), 'string')).toEqual(
            "LOWER(\"StringField\") LIKE LOWER('AB''C%') ESCAPE '!'"
        );
    });

    test('not startsWith', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.DOES_NOT_START_WITH), 'string')
        ).toEqual('("StringField" IS NULL) OR (LOWER("StringField") NOT LIKE LOWER(\'ABC%\') ESCAPE \'!\')');
    });

    test('not startsWith, flip negate', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'ABC', Filter.Types.DOES_NOT_START_WITH),
                'string',
                null,
                true
            )
        ).toEqual("LOWER(\"StringField\") LIKE LOWER('ABC%') ESCAPE '!'");
    });

    test('contains', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.CONTAINS), 'string')).toEqual(
            "LOWER(\"StringField\") LIKE LOWER('%ABC%') ESCAPE '!'"
        );
    });

    test('not contains', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.DOES_NOT_CONTAIN), 'string')
        ).toEqual('("StringField" IS NULL) OR (LOWER("StringField") NOT LIKE LOWER(\'%ABC%\') ESCAPE \'!\')');
    });

    test('not contains, flip negate', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.DOES_NOT_CONTAIN), 'string', null, true)
        ).toEqual("LOWER(\"StringField\") LIKE LOWER('%ABC%') ESCAPE '!'");
    });

    test('not contains, with quote', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', "AB'C", Filter.Types.DOES_NOT_CONTAIN), 'string')
        ).toEqual("(\"StringField\" IS NULL) OR (LOWER(\"StringField\") NOT LIKE LOWER('%AB''C%') ESCAPE '!')");
    });

    test('neq OR null', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.NEQ_OR_NULL), 'string')).toEqual(
            '("StringField" IS NULL OR "StringField" <> \'ABC\')'
        );
    });

    test('neq OR null, flip negate', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.NEQ_OR_NULL), 'string', null, true)
        ).toEqual('"StringField" = \'ABC\'');
    });

    test('>, int', () => {
        expect(getFilterLabKeySql(Filter.create('IntField', 1, Filter.Types.GT), 'int')).toEqual('"IntField" > 1');
    });

    test('value list, string', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1;value2;value3', Filter.Types.IN), 'string')
        ).toEqual("(\"StringField\" IN ('value1', 'value2', 'value3'))");
    });

    test('value list, include null, string', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1;value2;;value3', Filter.Types.IN), 'string')
        ).toEqual("(\"StringField\" IN ('value1', 'value2', '', 'value3') OR \"StringField\" IS NULL)");
    });

    test('value list, string, exclusion', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'value1;value2;value3;value4;value5;value6;value7', Filter.Types.NOT_IN),
                'string'
            )
        ).toEqual(
            "(\"StringField\" NOT IN ('value1', 'value2', 'value3', 'value4', 'value5', 'value6', 'value7') OR \"StringField\" IS NULL)"
        );
    });

    test('value list, string, exclusion, flip negate', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'value1;value2;value3;value4;value5;value6;value7', Filter.Types.NOT_IN),
                'string',
                null,
                true
            )
        ).toEqual("(\"StringField\" IN ('value1', 'value2', 'value3', 'value4', 'value5', 'value6', 'value7'))");
    });

    test('value list, string, exclusion, exclude null', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'value1;value2;value3;;value4;value5;value6;value7', Filter.Types.NOT_IN),
                'string'
            )
        ).toEqual(
            "(\"StringField\" NOT IN ('value1', 'value2', 'value3', '', 'value4', 'value5', 'value6', 'value7') AND \"StringField\" IS NOT NULL)"
        );
    });

    test('value list, int', () => {
        expect(getFilterLabKeySql(Filter.create('IntField', '1;2;3', Filter.Types.IN), 'int')).toEqual(
            '("IntField" IN (1, 2, 3))'
        );
    });

    test('value list, float, exclusion', () => {
        expect(getFilterLabKeySql(Filter.create('FloatField', '1.1;2.2;3.3', Filter.Types.NOT_IN), 'float')).toEqual(
            '("FloatField" NOT IN (1.1, 2.2, 3.3) OR "FloatField" IS NULL)'
        );
    });

    test('value list, float, exclusion, flip negate', () => {
        expect(
            getFilterLabKeySql(Filter.create('FloatField', '1.1;2.2;3.3', Filter.Types.NOT_IN), 'float', null, true)
        ).toEqual('("FloatField" IN (1.1, 2.2, 3.3))');
    });

    test('between, int', () => {
        expect(getFilterLabKeySql(Filter.create('IntField', '1,100', Filter.Types.BETWEEN), 'int')).toEqual(
            '"IntField" BETWEEN 1 AND 100'
        );
    });

    test('not between, int', () => {
        expect(getFilterLabKeySql(Filter.create('IntField', '1,100', Filter.Types.NOT_BETWEEN), 'int')).toEqual(
            '"IntField" NOT BETWEEN 1 AND 100'
        );
    });

    test('not between, int, flip negate', () => {
        expect(
            getFilterLabKeySql(Filter.create('IntField', '1,100', Filter.Types.NOT_BETWEEN), 'int', null, true)
        ).toEqual('"IntField" BETWEEN 1 AND 100');
    });

    test('between, float', () => {
        expect(getFilterLabKeySql(Filter.create('FloatField', '1.1,5.5', Filter.Types.BETWEEN), 'float')).toEqual(
            '"FloatField" BETWEEN 1.1 AND 5.5'
        );
    });

    test('not between, float', () => {
        expect(getFilterLabKeySql(Filter.create('FloatField', '1.1,5.5', Filter.Types.NOT_BETWEEN), 'float')).toEqual(
            '"FloatField" NOT BETWEEN 1.1 AND 5.5'
        );
    });

    test('boolean filter, eq', () => {
        expect(getFilterLabKeySql(Filter.create('BooleanField', 'true', Filter.Types.Equals), 'boolean')).toEqual(
            '"BooleanField" = TRUE'
        );
    });

    test('between, string', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'h,n', Filter.Types.BETWEEN), 'string')).toEqual(
            "\"StringField\" BETWEEN 'h' AND 'n'"
        );
    });

    test('not between, string', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'h,n', Filter.Types.NOT_BETWEEN), 'string')).toEqual(
            "\"StringField\" NOT BETWEEN 'h' AND 'n'"
        );
    });

    test('contains one of, values list', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'value1;value2;value3', Filter.Types.CONTAINS_ONE_OF),
                'string'
            )
        ).toEqual(
            "((LOWER(\"StringField\") LIKE LOWER('%value1%') ESCAPE '!') OR (LOWER(\"StringField\") LIKE LOWER('%value2%') ESCAPE '!') OR (LOWER(\"StringField\") LIKE LOWER('%value3%') ESCAPE '!'))"
        );
    });

    test('contains one of, single value', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1', Filter.Types.CONTAINS_ONE_OF), 'string')
        ).toEqual("LOWER(\"StringField\") LIKE LOWER('%value1%') ESCAPE '!'");
    });

    test('contains one of, single blank value', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', '', Filter.Types.CONTAINS_ONE_OF), 'string')).toEqual(
            '"StringField" IS NULL'
        );
    });

    test('contains one of, values list, contains blank', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1;;values2', Filter.Types.CONTAINS_ONE_OF), 'string')
        ).toEqual(
            "((LOWER(\"StringField\") LIKE LOWER('%value1%') ESCAPE '!') OR (LOWER(\"StringField\") LIKE LOWER('%values2%') ESCAPE '!')) OR (\"StringField\" IS NULL)"
        );
    });

    test('contains none of, values list', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'value1;value2;value3', Filter.Types.CONTAINS_NONE_OF),
                'string'
            )
        ).toEqual(
            "((LOWER(\"StringField\") NOT LIKE LOWER('%value1%') ESCAPE '!') AND (LOWER(\"StringField\") NOT LIKE LOWER('%value2%') ESCAPE '!') AND (LOWER(\"StringField\") NOT LIKE LOWER('%value3%') ESCAPE '!')) OR (\"StringField\" IS NULL)"
        );
    });

    test('contains none of, single value', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1', Filter.Types.CONTAINS_NONE_OF), 'string')
        ).toEqual('("StringField" IS NULL) OR (LOWER("StringField") NOT LIKE LOWER(\'%value1%\') ESCAPE \'!\')');
    });

    test('contains none of, single blank value', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', '', Filter.Types.CONTAINS_NONE_OF), 'string')).toEqual(
            '"StringField" IS NOT NULL'
        );
    });

    test('contains none of, values list, contains blank', () => {
        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1;;values2', Filter.Types.CONTAINS_NONE_OF), 'string')
        ).toEqual(
            "((LOWER(\"StringField\") NOT LIKE LOWER('%value1%') ESCAPE '!') AND (LOWER(\"StringField\") NOT LIKE LOWER('%values2%') ESCAPE '!')) AND (\"StringField\" IS NOT NULL)"
        );
    });

    test('with tableAlias', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.Equals), 'string', 'a')).toEqual(
            'a."StringField" = \'ABC\''
        );

        expect(getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.CONTAINS), 'string', 'a')).toEqual(
            "LOWER(a.\"StringField\") LIKE LOWER('%ABC%') ESCAPE '!'"
        );

        expect(
            getFilterLabKeySql(Filter.create('StringField', 'ABC', Filter.Types.DOES_NOT_START_WITH), 'string', 'a')
        ).toEqual('(a."StringField" IS NULL) OR (LOWER(a."StringField") NOT LIKE LOWER(\'ABC%\') ESCAPE \'!\')');

        expect(getFilterLabKeySql(Filter.create('StringField', 'h,n', Filter.Types.BETWEEN), 'string', 'a')).toEqual(
            "a.\"StringField\" BETWEEN 'h' AND 'n'"
        );

        expect(
            getFilterLabKeySql(
                Filter.create('StringField', 'value1;value2;value3', Filter.Types.CONTAINS_ONE_OF),
                'string',
                'a'
            )
        ).toEqual(
            "((LOWER(a.\"StringField\") LIKE LOWER('%value1%') ESCAPE '!') OR (LOWER(a.\"StringField\") LIKE LOWER('%value2%') ESCAPE '!') OR (LOWER(a.\"StringField\") LIKE LOWER('%value3%') ESCAPE '!'))"
        );

        expect(
            getFilterLabKeySql(Filter.create('StringField', 'value1', Filter.Types.CONTAINS_NONE_OF), 'string', 'a')
        ).toEqual('(a."StringField" IS NULL) OR (LOWER(a."StringField") NOT LIKE LOWER(\'%value1%\') ESCAPE \'!\')');

        expect(
            getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_EQUAL), 'date', 'alias')
        ).toEqual('(alias."DateField" >= \'2020-08-06\' AND alias."DateField" < \'2020-08-07\')');
    });

    test('time filter, eq', () => {
        expect(getFilterLabKeySql(Filter.create('TimeField', '11:30:15', Filter.Types.Equals), 'time')).toEqual(
            '"TimeField" = \'11:30:15\''
        );
    });

    test('date filter, eq', () => {
        expect(getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_EQUAL), 'date')).toEqual(
            '("DateField" >= \'2020-08-06\' AND "DateField" < \'2020-08-07\')'
        );
    });

    test('date filter, eq, relative date', () => {
        const futureDay = getNDaysStrFromToday(3);
        const futureDayPlus1 = getNDaysStrFromToday(4);
        expect(getFilterLabKeySql(Filter.create('DateField', '+3d', Filter.Types.DATE_EQUAL), 'date')).toEqual(
            '("DateField" >= \'' + futureDay + '\' AND "DateField" < \'' + futureDayPlus1 + "')"
        );

        const pastDay = getNDaysStrFromToday(-3);
        const pastDayPlus1 = getNDaysStrFromToday(-2);
        expect(getFilterLabKeySql(Filter.create('DateField', '-3d', Filter.Types.DATE_EQUAL), 'date')).toEqual(
            '("DateField" >= \'' + pastDay + '\' AND "DateField" < \'' + pastDayPlus1 + "')"
        );
    });

    test('datetime filter, eq', () => {
        expect(getFilterLabKeySql(Filter.create('DateField', dateTimeStr, Filter.Types.DATE_EQUAL), 'date')).toEqual(
            '"DateField" = \'' + dateTimeStr + "'"
        );
    });

    test('date filter, neq', () => {
        expect(getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_NOT_EQUAL), 'date')).toEqual(
            '("DateField" < \'2020-08-06\' OR "DateField" >= \'2020-08-07\')'
        );
    });

    test('datetime filter, neq', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateTimeStr, Filter.Types.DATE_NOT_EQUAL), 'date')
        ).toEqual('"DateField" <> \'' + dateTimeStr + "'");
    });

    test('date filter, >', () => {
        expect(getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_GREATER_THAN), 'date')).toEqual(
            '("DateField" >= \'2020-08-07\')'
        );
    });

    test('datetime filter, >', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateTimeStr, Filter.Types.DATE_GREATER_THAN), 'date')
        ).toEqual('"DateField" > \'' + dateTimeStr + "'");
    });

    test('date filter, >=', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_GREATER_THAN_OR_EQUAL), 'date')
        ).toEqual('("DateField" >= \'2020-08-06\')');
    });

    test('datetime filter, >=', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateTimeStr, Filter.Types.DATE_GREATER_THAN_OR_EQUAL), 'date')
        ).toEqual('"DateField" >= \'' + dateTimeStr + "'");
    });

    test('date filter, <=', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_LESS_THAN_OR_EQUAL), 'date')
        ).toEqual('("DateField" < \'2020-08-07\')');
    });

    test('datetime filter, <=', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateTimeStr, Filter.Types.DATE_LESS_THAN_OR_EQUAL), 'date')
        ).toEqual('"DateField" <= \'' + dateTimeStr + "'");
    });

    test('date filter, <', () => {
        expect(getFilterLabKeySql(Filter.create('DateField', dateStr, Filter.Types.DATE_LESS_THAN), 'date')).toEqual(
            '("DateField" < \'2020-08-06\')'
        );
    });

    test('datetime filter, <', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateTimeStr, Filter.Types.DATE_LESS_THAN), 'date')
        ).toEqual('"DateField" < \'' + dateTimeStr + "'");
    });

    test('date filter, between', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateStr + ',' + dateStr2, Filter.Types.BETWEEN), 'date')
        ).toEqual('("DateField" >= \'2020-08-06\' AND "DateField" < \'2020-08-12\')');
    });

    test('datetime filter, between', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('DateField', dateTimeStr + ',' + dateTimeStr2, Filter.Types.BETWEEN),
                'date'
            )
        ).toEqual('"DateField" BETWEEN \'' + dateTimeStr + "' AND '" + dateTimeStr2 + "'");
    });

    test('date filter, not between', () => {
        expect(
            getFilterLabKeySql(Filter.create('DateField', dateStr + ',' + dateStr2, Filter.Types.NOT_BETWEEN), 'date')
        ).toEqual('("DateField" < \'2020-08-06\' OR "DateField" >= \'2020-08-12\')');
    });

    test('datetime filter, not between', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('DateField', dateTimeStr + ',' + dateTimeStr2, Filter.Types.NOT_BETWEEN),
                'date'
            )
        ).toEqual('"DateField" NOT BETWEEN \'' + dateTimeStr + "' AND '" + dateTimeStr2 + "'");
    });

    test('ontology subtree, single path', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('OntologyField', 'NCIT:ST1000027', Filter.Types.ONTOLOGY_IN_SUBTREE),
                'string'
            )
        ).toEqual('IsInSubtree("OntologyField", ConceptPath(\'NCIT:ST1000027\'))');
    });

    test('ontology subtree, multi path', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('OntologyField', 'NCIT:ST1000027/NCIT:ST3527', Filter.Types.ONTOLOGY_IN_SUBTREE),
                'string'
            )
        ).toEqual("IsInSubtree(\"OntologyField\", ConceptPath('NCIT:ST1000027', 'NCIT:ST3527'))");
    });

    test('ontology not in subtree, single path', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('OntologyField', 'NCIT:ST1000027', Filter.Types.ONTOLOGY_NOT_IN_SUBTREE),
                'string'
            )
        ).toEqual('NOT IsInSubtree("OntologyField", ConceptPath(\'NCIT:ST1000027\'))');
    });

    test('ontology not in subtree, multi path', () => {
        expect(
            getFilterLabKeySql(
                Filter.create('OntologyField', 'NCIT:ST1000027/NCIT:ST3527', Filter.Types.ONTOLOGY_NOT_IN_SUBTREE),
                'string'
            )
        ).toEqual("NOT IsInSubtree(\"OntologyField\", ConceptPath('NCIT:ST1000027', 'NCIT:ST3527'))");
    });

    test('filter types not supported', () => {
        expect(getFilterLabKeySql(Filter.create('StringField', 'abc', Filter.Types.MEMBER_OF), 'string')).toBeNull();
    });

    test('array filters', () => {
        expect(
            getFilterLabKeySql(Filter.create('ArrayField', 'value1;value2', Filter.Types.ARRAY_CONTAINS_ALL), 'array')
        ).toEqual("array_contains_all(\"ArrayField\", ARRAY['value1', 'value2'])");
        expect(
            getFilterLabKeySql(
                Filter.create('ArrayField', ['value1', 'value2'], Filter.Types.ARRAY_CONTAINS_ALL),
                'array'
            )
        ).toEqual("array_contains_all(\"ArrayField\", ARRAY['value1', 'value2'])");
        expect(
            getFilterLabKeySql(
                Filter.create('ArrayField', ["val'ue1", 'value2'], Filter.Types.ARRAY_CONTAINS_ANY),
                'array'
            )
        ).toEqual("array_contains_any(\"ArrayField\", ARRAY['val''ue1', 'value2'])");
        expect(
            getFilterLabKeySql(Filter.create('ArrayField', 'value1', Filter.Types.ARRAY_CONTAINS_EXACT), 'array')
        ).toEqual('array_is_same("ArrayField", ARRAY[\'value1\'])');
        expect(
            getFilterLabKeySql(
                Filter.create('ArrayField', ["val'ue1", 'value2'], Filter.Types.ARRAY_CONTAINS_NOT_EXACT),
                'array'
            )
        ).toEqual("NOT array_is_same(\"ArrayField\", ARRAY['val''ue1', 'value2'])");
        expect(
            getFilterLabKeySql(
                Filter.create('ArrayField', ["val'ue1", 'value2'], Filter.Types.ARRAY_CONTAINS_NONE),
                'array'
            )
        ).toEqual("array_contains_none(\"ArrayField\", ARRAY['val''ue1', 'value2'])");
        expect(getFilterLabKeySql(Filter.create('ArrayField', null, Filter.Types.ARRAY_ISEMPTY), 'array')).toEqual(
            'array_is_empty("ArrayField")'
        );
        expect(getFilterLabKeySql(Filter.create('ArrayField', '', Filter.Types.ARRAY_ISNOTEMPTY), 'array')).toEqual(
            'NOT array_is_empty("ArrayField")'
        );
    });
});

describe('getLabKeySqlValue', () => {
    test('string', () => {
        expect(getLabKeySqlValue('test', 'string')).toBe("'test'");
        expect(getLabKeySqlValue("Bob's 'test'", 'string')).toBe("'Bob''s ''test'''");
        expect(getLabKeySqlValue("Bob's", 'string', true)).toBe("Bob''s");
        expect(getLabKeySqlValue(null, 'string')).toBe("''");
    });

    test('non-string', () => {
        expect(getLabKeySqlValue(5, 'int')).toBe(5);
        expect(getLabKeySqlValue('yes', 'boolean')).toBe('TRUE');
        expect(getLabKeySqlValue('no', 'boolean')).toBe('FALSE');
    });
});

describe('getLegalIdentifier', () => {
    test('columnName', () => {
        expect(getLegalIdentifier('testColumn')).toBe('"testColumn"');
        expect(getLegalIdentifier('test"Column')).toBe('"test""Column"');
        expect(getLegalIdentifier('test""Column')).toBe('"test""""Column"');
        expect(getLegalIdentifier('test$S$P$CColumn')).toBe('"test/.,Column"');
        expect(getLegalIdentifier('test/Column')).toBe('"test"."Column"');
    });

    test('tableAlias', () => {
        expect(getLegalIdentifier('test', undefined)).toBe('"test"');
        expect(getLegalIdentifier('test', null)).toBe('"test"');
        expect(getLegalIdentifier('test', 'alias')).toBe('alias."test"');
        expect(getLegalIdentifier('test/column', 'alias')).toBe('alias."test"."column"');
    });

    test('separator', () => {
        expect(getLegalIdentifier('test', undefined, '.')).toBe('"test"');
        expect(getLegalIdentifier('test/a/b/c', undefined, '.')).toBe('"test/a/b/c"');
        expect(getLegalIdentifier('test.a.b.c', undefined, '.')).toBe('"test"."a"."b"."c"');
        expect(getLegalIdentifier('test/a.b', undefined, null)).toBe('"test/a.b"');
        expect(getLegalIdentifier('Annulled', undefined, null)).toBe('"Annulled"');
    });

    test('skipDecode=true handles raw fieldKeys without decoding', () => {
        expect(getLegalIdentifier('$$Dolla', undefined, '/', true)).toBe('"$$Dolla"');
        expect(getLegalIdentifier('$$Dolla/$Pound', undefined, '/', true)).toBe('"$$Dolla"."$Pound"');
    });
});
