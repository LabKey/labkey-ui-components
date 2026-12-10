/*
 * Copyright (c) 2020-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import {
    getPermissionRestrictionMessage,
    lookupValidationErrorMessage,
    makePresentParticiple,
    resolveDuplicatesAsName,
    resolveErrorMessage,
} from './messaging';

describe('makePresentParticiple', () => {
    test('no verb', () => {
        expect(makePresentParticiple('')).toBe('');
        expect(makePresentParticiple(undefined)).toBeUndefined();
        expect(makePresentParticiple(null)).toBeNull();
    });

    test('no e', () => {
        expect(makePresentParticiple('import')).toBe('importing');
        expect(makePresentParticiple('function')).toBe('functioning');
    });

    test('with e', () => {
        expect(makePresentParticiple('delete')).toBe('deleting');
        expect(makePresentParticiple('implore')).toBe('imploring');
    });
});

describe('resolveErrorMessage', () => {
    test('original is string', () => {
        expect(resolveErrorMessage('error string', 'data', undefined, 'default message')).toBe('error string');
    });

    test('original is InsertRowsErrorResponse', () => {
        expect(resolveErrorMessage({ exception: 'exception message' }, 'data', undefined, 'default message')).toBe(
            'exception message'
        );
    });

    test('with message and exception', () => {
        expect(
            resolveErrorMessage({ exception: 'exception message', message: 'other message' }, 'test data', undefined)
        ).toBe('other message');
    });

    test('duplicate key violation exception - alternate resolution', () => {
        const resolver = (errorMsg: string, noun: string): string => {
            return 'Some interference detected with your ' + noun + '.';
        };

        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "uq_item_boxid_row_col"\n' +
                '  Detail: Key (boxid, "row", col)=(24566, 1, 1) already exists.',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "uq_item_boxid_row_col"\n' +
                        '  Detail: Key (boxid, "row", col)=(24566, 1, 1) already exists.',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'samples', undefined, undefined, resolver)).toBe(
            'Some interference detected with your samples.'
        );
    });

    test('duplicate key violation exception - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "uq_material_lsid"\n  Detail: Key (container, cpastype, name)=(02dd731c-0767-103a-8c98-02a6963667d0, urn:lsid:labkey.com:SampleSet.Folder-6:Blood, B1-247) already exists.\n  Where: SQL statement "INSERT INTO exp.material (lsid, name, cpastype, runid, created, container, createdby, modifiedby, modified, lastindexed, description, objectid)\nSELECT $1.lsid, $1.Name, \'urn:lsid:labkey.com:SampleSet.Folder-252:Examples\', $1.RunId, CURRENT_TIMESTAMP, \'578a3330-dee0-1037-bdca-4e2bf136af84\', 1005, 1005, CURRENT_TIMESTAMP, $1.LastIndexed, $1.Description, _$objectid$_\nRETURNING rowid"\nPL/pgSQL function temp.fn_cb4838bd5008e21ca0ebb3e8d366d2cf(temp.fn_cb4838bd5008e21ca0ebb3e8d366d2cftype) line 10 at SQL statement',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "uq_material_lsid"\n  Detail: Key Key (container, cpastype, name)=(02dd731c-0767-103a-8c98-02a6963667d0, urn:lsid:labkey.com:SampleSet.Folder-6:Blood, B1-247) already exists.\n  Where: SQL statement "INSERT INTO exp.material (lsid, name, cpastype, runid, created, container, createdby, modifiedby, modified, lastindexed, description, objectid)\nSELECT $1.lsid, $1.Name, \'urn:lsid:labkey.com:SampleSet.Folder-252:Examples\', $1.RunId, CURRENT_TIMESTAMP, \'578a3330-dee0-1037-bdca-4e2bf136af84\', 1005, 1005, CURRENT_TIMESTAMP, $1.LastIndexed, $1.Description, _$objectid$_\nRETURNING rowid"\nPL/pgSQL function temp.fn_cb4838bd5008e21ca0ebb3e8d366d2cf(temp.fn_cb4838bd5008e21ca0ebb3e8d366d2cftype) line 10 at SQL statement',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'samples', undefined)).toBe(
            "There was a problem creating your samples. Duplicate name 'B1-247' found."
        );
    });

    test('duplicate key violation exception with commas - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "idx_material_ak"\n  Detail: Key (container, cpastype, name)=(02dd731c-0767-103a-8c98-02a6963667d0, urn:lsid:labkey.com:SampleSet.Folder-6:With%2C+and+without%2C+Commas, WC-1,2,204) already exists.',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "idx_material_ak"\n  Detail: Key (container, cpastype, name)=(02dd731c-0767-103a-8c98-02a6963667d0, urn:lsid:labkey.com:SampleSet.Folder-6:With%2C+and+without%2C+Commas, WC-1,2,204) already exists.',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'samples', undefined)).toBe(
            "There was a problem creating your samples. Duplicate name 'WC-1,2,204' found."
        );
    });

    test('duplicate key violation exception with commas and spaces - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "idx_material_ak"\n  Detail: Key (container, cpastype, name)=(02dd731c-0767-103a-8c98-02a6963667d0, urn:lsid:labkey.com:SampleSet.Folder-6:With%2C+and+without%2C+Commas, WC-1, 2,204) already exists.',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "idx_material_ak"\n  Detail: Key (container, cpastype, name)=(02dd731c-0767-103a-8c98-02a6963667d0, urn:lsid:labkey.com:SampleSet.Folder-6:With%2C+and+without%2C+Commas, WC-1, 2,204) already exists.',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'samples', undefined)).toBe(
            "There was a problem creating your samples. Duplicate name 'WC-1, 2,204' found."
        );
    });

    test('duplicate key violation exception source key - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "uq_data_dataclass_name"\n' +
                '              Detail: Key (classid, name)=(46, L-40) already exists.\n' +
                '              Where: SQL statement "INSERT INTO exp.data (lsid, name, cpastype, datafileurl, container, created, createdby, modified, modifiedby, description, classid, lastindexed, objectid)',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "uq_data_dataclass_name"\n' +
                        '              Detail: Key (classid, name)=(46, L-40) already exists.\n' +
                        '              Where: SQL statement "INSERT INTO exp.data (lsid, name, cpastype, datafileurl, container, created, createdby, modified, modifiedby, description, classid, lastindexed, objectid)',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'sources', undefined)).toBe(
            "There was a problem creating your sources. Duplicate name 'L-40' found."
        );
    });

    test('duplicate key violation exception source key with commas - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "uq_data_dataclass_name"\n' +
                '              Detail: Key (classid, name)=(46, L-40,1) already exists.\n' +
                '              Where: SQL statement "INSERT INTO exp.data (lsid, name, cpastype, datafileurl, container, created, createdby, modified, modifiedby, description, classid, lastindexed, objectid)',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "uq_data_dataclass_name"\n' +
                        '              Detail: Key (classid, name)=(46, L-40,1) already exists.\n' +
                        '              Where: SQL statement "INSERT INTO exp.data (lsid, name, cpastype, datafileurl, container, created, createdby, modified, modifiedby, description, classid, lastindexed, objectid)',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'sources', undefined)).toBe(
            "There was a problem creating your sources. Duplicate name 'L-40,1' found."
        );
    });

    test('duplicate key violation exception source key with commas and spaces - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "uq_data_dataclass_name"\n' +
                '              Detail: Key (classid, name)=(46, L-40, 1) already exists.\n' +
                '              Where: SQL statement "INSERT INTO exp.data (lsid, name, cpastype, datafileurl, container, created, createdby, modified, modifiedby, description, classid, lastindexed, objectid)',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "uq_data_dataclass_name"\n' +
                        '              Detail: Key (classid, name)=(46, L-40, 1) already exists.\n' +
                        '              Where: SQL statement "INSERT INTO exp.data (lsid, name, cpastype, datafileurl, container, created, createdby, modified, modifiedby, description, classid, lastindexed, objectid)',
                    rowNumber: 1,
                    errors: [{}],
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'sources', undefined)).toBe(
            "There was a problem creating your sources. Duplicate name 'L-40, 1' found."
        );
    });

    test('Duplicate single-field key - Postgres', () => {
        const error = {
            exception:
                'ERROR: duplicate key value violates unique constraint "c7094d54716_st_sample_move_name"\n Detail: Key (name)=(PtoC2-0) already exists.',
            extraContext: {},
            success: false,
            errors: [
                {
                    exception:
                        'ERROR: duplicate key value violates unique constraint "c7094d54716_st_sample_move_name"\n  Detail: Key (name)=(PtoC2-0) already exists.',
                    errors: {
                        _form: 'ERROR: duplicate key value violates unique constraint "c7094d54716_st_sample_move_name"\n  Detail: Key (name)=(PtoC2-0) already exists.',
                    },
                },
            ],
            errorCount: 1,
        };
        expect(resolveErrorMessage(error, 'samples', undefined)).toBe(
            "There was a problem creating your samples. Duplicate name 'PtoC2-0' found."
        );
    });

    test('Existing row not found', () => {
        const error = {
            exception: 'The existing row was not found.',
            exceptionClass: 'org.labkey.api.view.NotFoundException',
        };
        expect(resolveErrorMessage(error, 'frog', undefined, 'update')).toBe(
            'We could not find the frog to update.  Try refreshing your page to see if it has been deleted.'
        );
    });

    test('Communication error', () => {
        const error = {
            exception: 'Communication failure',
        };
        expect(resolveErrorMessage(error, 'octopus')).toBe(
            'There was a problem retrieving your octopus. Your session may have expired or the octopus may no longer be valid.  Try refreshing your page.'
        );
        expect(resolveErrorMessage(error, 'octopus', 'octopuses', 'delete')).toBe(
            'There was a problem deleting your octopus. Your session may have expired or the octopus may no longer be valid.  Try refreshing your page.'
        );
    });

    test('No model found', () => {
        const error = {
            exception: "Query 'delete it' in schema 'samples' doesn't exist.",
            exceptionClass: 'org.labkey.api.view.NotFoundException',
        };
        expect(resolveErrorMessage(error, undefined)).toBe(
            'There was a problem retrieving your data. Your session may have expired or the data may no longer be valid.  Try refreshing your page.'
        );
    });

    test('IllegalArgumentException', () => {
        const error = {
            msg: "java.lang.IllegalArgumentException: Can't create new name using the name expression: P-${genId}-${blah}",
            message:
                "java.lang.IllegalArgumentException: Can't create new name using the name expression: P-${genId}-${blah}",
        };
        expect(resolveErrorMessage(error, undefined)).toBe(
            "Can't create new name using the name expression: P-${genId}-${blah}"
        );
    });

    test('NullPointerException', () => {
        const error = {
            msg: 'java.lang.NullPointerException',
            message: 'java.lang.NullPointerException',
        };
        expect(resolveErrorMessage(error, undefined)).toBe(
            'There was a problem processing your data. This may be a problem in the application. Contact your administrator.'
        );
        expect(resolveErrorMessage(error, 'sample')).toBe(
            'There was a problem processing your sample. This may be a problem in the application. Contact your administrator.'
        );
        expect(resolveErrorMessage(error, 'sample', 'samples', 'import')).toBe(
            'There was a problem importing your sample. This may be a problem in the application. Contact your administrator.'
        );
    });

    test('Class cast exception', () => {
        const error = {
            msg: "class java.lang.String cannot be cast to class java.util.Date (java.lang.String and java.util.Date are in module java.base of loader 'bootstrap')",
            message:
                "class java.lang.String cannot be cast to class java.util.Date (java.lang.String and java.util.Date are in module java.base of loader 'bootstrap')",
        };
        expect(resolveErrorMessage(error)).toBe(
            'There was a problem creating your data.  Check that the format of the data matches the expected type for each field.'
        );
        expect(resolveErrorMessage(error, 'sample')).toBe(
            'There was a problem creating your sample.  Check that the format of the data matches the expected type for each field.'
        );
    });

    test('bad sql grammar', () => {
        const error = {
            msg: 'bad sql grammar []',
            message: 'bad sql grammar []',
        };
        expect(resolveErrorMessage(error)).toBe(
            'There was a problem creating your data.  Check that the format of the data matches the expected type for each field.'
        );
        expect(resolveErrorMessage(error, 'sample')).toBe(
            'There was a problem creating your sample.  Check that the format of the data matches the expected type for each field.'
        );
        expect(resolveErrorMessage(error, 'sample', 'samples', 'uploading', undefined, true)).toBe(
            'bad sql grammar []'
        );
    });

    test('Unique constraint exception', () => {
        const error = {
            msg:
                'SqlExecutor.execute(); ERROR: could not create unique index "c519d3498_construct_cloningsite"\n' +
                '  Detail: Key (cloningsite)=(TEST) is duplicated.\n' +
                '  Where: SQL statement "CREATE UNIQUE INDEX c519d3498_construct_cloningSite ON expdataclass.c519d3498_construct ("cloningsite")"\n' +
                'PL/pgSQL function inline_code_block line 10 at SQL statement; nested exception is org.postgresql.util.PSQLException: ERROR: could not create unique index "c519d3498_construct_cloningsite"\n' +
                '  Detail: Key (cloningsite)=(TEST) is duplicated.\n' +
                '  Where: SQL statement "CREATE UNIQUE INDEX c519d3498_construct_cloningSite ON expdataclass.c519d3498_construct ("cloningsite")"\n' +
                'PL/pgSQL function inline_code_block line 10 at SQL statement',
        };
        expect(resolveErrorMessage(error)).toBe(
            'Unable to create a unique constraint for field cloningsite because duplicate values already exists in the data.'
        );
    });

    test('invalid SampleState value', () => {
        const error = {
            exception: "Value 'Testing' not found for field SampleState in the current context.",
        };
        expect(resolveErrorMessage(error)).toBe("Value 'Testing' not found for field Status in the current context.");
    });

    test('SampleState outside a not-found message is left alone', () => {
        expect(resolveErrorMessage({ exception: 'Column SampleState is required.' })).toBe(
            'Column SampleState is required.'
        );
    });
});

describe('getPermissionRestrictionMessage', () => {
    test('noPermissionCount undefined', () => {
        const message = getPermissionRestrictionMessage(10, undefined, 'dog', 'dogs', 'walk');
        expect(message).toBe('');
    });
    test('0 noPermissionCount', () => {
        const message = getPermissionRestrictionMessage(10, 0, 'dog', 'dogs', 'walk');
        expect(message).toBe('');
    });
    test('all without permission, no verb suffix', () => {
        expect(getPermissionRestrictionMessage(10, 10, 'dog', 'dogs', 'walk')).toBe(
            "You don't have the required permission to walk the selected dogs."
        );
        expect(getPermissionRestrictionMessage(1, 1, 'dog', 'dogs', 'walk')).toBe(
            "You don't have the required permission to walk the selected dog."
        );
    });
    test('all without permission, with verb suffix', () => {
        expect(getPermissionRestrictionMessage(10, 10, 'dog', 'dogs', 'walk', ' around the block')).toBe(
            "You don't have the required permission to walk the selected dogs around the block."
        );
        expect(getPermissionRestrictionMessage(1, 1, 'dog', 'dogs', 'walk', ' around the block')).toBe(
            "You don't have the required permission to walk the selected dog around the block."
        );
    });
    test('some without permission, no verb suffix', () => {
        expect(getPermissionRestrictionMessage(10, 4, 'dog', 'dogs', 'walk')).toBe(
            'Selection includes 4 dogs that you do not have permission to walk. Only the dogs that you have permission for will be updated.'
        );
        expect(getPermissionRestrictionMessage(2, 1, 'dog', 'dogs', 'walk')).toBe(
            'Selection includes 1 dog that you do not have permission to walk. Only the dogs that you have permission for will be updated.'
        );
    });
    test('some without permission, with verb suffix', () => {
        expect(getPermissionRestrictionMessage(10, 4, 'dog', 'dogs', 'walk', ' around the block')).toBe(
            'Selection includes 4 dogs that you do not have permission to walk around the block. Only the dogs that you have permission for will be updated.'
        );
        expect(getPermissionRestrictionMessage(2, 1, 'dog', 'dogs', 'walk', ' around the block')).toBe(
            'Selection includes 1 dog that you do not have permission to walk around the block. Only the dogs that you have permission for will be updated.'
        );
    });
});

describe('lookupValidationErrorMessage', () => {
    test('value only', () => {
        expect(lookupValidationErrorMessage('s')).toEqual('Could not find s. Data may have been moved or deleted.');
        expect(lookupValidationErrorMessage(1.4)).toEqual('Could not find 1.4. Data may have been moved or deleted.');
        expect(lookupValidationErrorMessage(false)).toEqual(
            'Could not find false. Data may have been moved or deleted.'
        );
    });

    test('fromPaste', () => {
        expect(lookupValidationErrorMessage(false, true)).toEqual('Could not find false');
        expect(lookupValidationErrorMessage('beep', true)).toEqual('Could not find beep');
        expect(lookupValidationErrorMessage('"sara", "pete"', true)).toEqual(
            'Could not find "sara", "pete". Please make sure values that contain commas are properly quoted.'
        );
    });

    test('with displayValue', () => {
        expect(lookupValidationErrorMessage('beep,', false, 'vw')).toEqual(
            'vw is no longer a valid value. Data may have been moved or deleted.'
        );
    });
});

describe('resolveDuplicatesAsName', () => {
    describe('no key match', () => {
        const noMatchMsg = 'Violation of UNIQUE KEY constraint "AK_Material"';

        test('requires literal period after "already exists"', () => {
            // The escaped \. means a trailing non-period character no longer matches
            expect(resolveDuplicatesAsName('Key (name)=(foo) already existsX', 'samples')).toBe(
                'There was a problem creating your samples. Check the existing samples for possible duplicates and make sure any referenced samples are still valid.'
            );
        });

        test('defaults noun to data and verb to creating', () => {
            expect(resolveDuplicatesAsName(noMatchMsg, undefined)).toBe(
                'There was a problem creating your data. Check the existing data for possible duplicates and make sure any referenced data are still valid.'
            );
        });

        test('uses noun when no nounPlural', () => {
            expect(resolveDuplicatesAsName(noMatchMsg, 'samples')).toBe(
                'There was a problem creating your samples. Check the existing samples for possible duplicates and make sure any referenced samples are still valid.'
            );
        });

        test('uses nounPlural over noun', () => {
            expect(resolveDuplicatesAsName(noMatchMsg, 'sample', 'samples')).toBe(
                'There was a problem creating your samples. Check the existing samples for possible duplicates and make sure any referenced samples are still valid.'
            );
        });

        test('uses verbPresParticiple when provided', () => {
            expect(resolveDuplicatesAsName(noMatchMsg, 'samples', undefined, 'updating')).toBe(
                'There was a problem updating your samples. Check the existing samples for possible duplicates and make sure any referenced samples are still valid.'
            );
        });

        test('uses nounPlural and verbPresParticiple together', () => {
            expect(resolveDuplicatesAsName(noMatchMsg, 'sample', 'samples', 'updating')).toBe(
                'There was a problem updating your samples. Check the existing samples for possible duplicates and make sure any referenced samples are still valid.'
            );
        });
    });

    describe('value containing closing paren', () => {
        test('.*? backtracks to include ) in value to complete the match', () => {
            // .*? is non-greedy but will backtrack through ) if needed to satisfy the full pattern
            expect(resolveDuplicatesAsName('Key (classid, name)=(46, foo)bar) already exists.', 'sources')).toBe(
                "There was a problem creating your sources. Duplicate name 'foo)bar' found."
            );
        });
    });

    describe('key containing nested paren', () => {
        test('.*? backtracks to capture full key field list including )', () => {
            expect(
                resolveDuplicatesAsName('Detail: Key (lower(name::text))=(box_large) already exists.', 'samples')
            ).toBe("There was a problem creating your samples. Duplicate name 'box_large' found.");
        });
    });

    describe('single-field key', () => {
        test('extracts name', () => {
            expect(resolveDuplicatesAsName('Key (name)=(PtoC2-0) already exists.', 'samples')).toBe(
                "There was a problem creating your samples. Duplicate name 'PtoC2-0' found."
            );
        });

        test('name with commas', () => {
            expect(resolveDuplicatesAsName('Key (name)=(WC-1,2,204) already exists.', 'samples')).toBe(
                "There was a problem creating your samples. Duplicate name 'WC-1,2,204' found."
            );
        });
    });

    describe('two-field key', () => {
        test('extracts last field as name', () => {
            expect(resolveDuplicatesAsName('Key (classid, name)=(46, L-40) already exists.', 'sources')).toBe(
                "There was a problem creating your sources. Duplicate name 'L-40' found."
            );
        });

        test('name with commas', () => {
            expect(resolveDuplicatesAsName('Key (classid, name)=(46, L-40,1) already exists.', 'sources')).toBe(
                "There was a problem creating your sources. Duplicate name 'L-40,1' found."
            );
        });

        test('name with commas and spaces', () => {
            expect(resolveDuplicatesAsName('Key (classid, name)=(46, L-40, 1) already exists.', 'sources')).toBe(
                "There was a problem creating your sources. Duplicate name 'L-40, 1' found."
            );
        });
    });

    describe('three-field key', () => {
        test('extracts last field as name', () => {
            expect(
                resolveDuplicatesAsName(
                    'Key (container, cpastype, name)=(uuid, lsid, B1-247) already exists.',
                    'samples'
                )
            ).toBe("There was a problem creating your samples. Duplicate name 'B1-247' found.");
        });

        test('name with commas only', () => {
            expect(
                resolveDuplicatesAsName(
                    'Key (container, cpastype, name)=(uuid, lsid, WC-1,2,204) already exists.',
                    'samples'
                )
            ).toBe("There was a problem creating your samples. Duplicate name 'WC-1,2,204' found.");
        });

        test('name with commas and spaces', () => {
            expect(
                resolveDuplicatesAsName(
                    'Key (container, cpastype, name)=(uuid, lsid, WC-1, 2,204) already exists.',
                    'samples'
                )
            ).toBe("There was a problem creating your samples. Duplicate name 'WC-1, 2,204' found.");
        });
    });

    describe('optional params with key match', () => {
        test('uses nounPlural over noun', () => {
            expect(resolveDuplicatesAsName('Key (name)=(foo) already exists.', 'sample', 'samples')).toBe(
                "There was a problem creating your samples. Duplicate name 'foo' found."
            );
        });

        test('uses verbPresParticiple', () => {
            expect(resolveDuplicatesAsName('Key (name)=(foo) already exists.', 'samples', undefined, 'updating')).toBe(
                "There was a problem updating your samples. Duplicate name 'foo' found."
            );
        });

        test('uses nounPlural and verbPresParticiple together', () => {
            expect(resolveDuplicatesAsName('Key (name)=(foo) already exists.', 'sample', 'samples', 'updating')).toBe(
                "There was a problem updating your samples. Duplicate name 'foo' found."
            );
        });
    });

    describe('barcode constraint', () => {
        const barcodeError =
            'ERROR: duplicate key value violates unique constraint "uq_box_barcode"\n' +
            '  Detail: Key (barcode)=(BC-123) already exists.';

        test('uses "barcode" identifier when constraint is uq_box_barcode', () => {
            expect(resolveDuplicatesAsName(barcodeError, 'boxes')).toBe(
                "There was a problem creating your boxes. Duplicate barcode 'BC-123' found."
            );
        });

        test('uq_box_barcode check is case-insensitive', () => {
            const upperCaseError = barcodeError.replace('uq_box_barcode', 'UQ_BOX_BARCODE');
            expect(resolveDuplicatesAsName(upperCaseError, 'boxes')).toBe(
                "There was a problem creating your boxes. Duplicate barcode 'BC-123' found."
            );
        });

        test('uses "name" identifier when constraint is not uq_box_barcode', () => {
            expect(resolveDuplicatesAsName('Key (name)=(BC-123) already exists.', 'boxes')).toBe(
                "There was a problem creating your boxes. Duplicate name 'BC-123' found."
            );
        });

        test('respects optional params', () => {
            expect(resolveDuplicatesAsName(barcodeError, 'box', 'boxes', 'importing')).toBe(
                "There was a problem importing your boxes. Duplicate barcode 'BC-123' found."
            );
        });
    });
});
