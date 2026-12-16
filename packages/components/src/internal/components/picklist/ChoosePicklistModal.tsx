/*
 * Copyright (c) 2021-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, { ChangeEvent, FC, memo, ReactNode, useCallback, useEffect, useMemo, useState } from 'react';

import { Utils } from '@labkey/api';

import { User } from '../base/models/User';
import { formatDate, parseDate } from '../../util/Date';
import { Alert } from '../base/Alert';
import { ChoicesListItem } from '../base/ChoicesListItem';
import { Modal } from '../../Modal';
import { resolveErrorMessage } from '../../util/messaging';
import { LoadingSpinner } from '../base/LoadingSpinner';
import { ColorIcon } from '../base/ColorIcon';
import { Tab, Tabs } from '../../Tabs';

import { isLoading, LoadingState } from '../../../public/LoadingState';

import { useAppContext } from '../../AppContext';

import { useNotificationsContext } from '../notifications/NotificationsContext';

import { AppLink } from '../../url/AppLink';
import { AppURL } from '../../url/AppURL';
import { PICKLIST_KEY } from '../../app/constants';

import { addSamplesToPicklist, getPicklistsForInsert, SampleTypeCount } from './actions';
import { Picklist } from './models';
import { usePicklistSampleSelections } from './usePicklistSampleSelections';
import { SchemaQuery } from '../../../public/SchemaQuery';
import { useLoadableState } from '../../useLoadableState';

interface PicklistListProps {
    activeItem: Picklist;
    emptyMessage: ReactNode;
    items: Picklist[];
    onSelect: (picklist: Picklist) => void;
    showSharedIcon?: boolean;
}

// export for jest testing
export const PicklistList: FC<PicklistListProps> = memo(props => {
    const { activeItem, emptyMessage, onSelect, showSharedIcon = false, items } = props;
    const onClick = useCallback(
        index => {
            onSelect(items[index]);
        },
        [items, onSelect]
    );

    return (
        <div className="list-group choices-list">
            {items.map((item, index) => (
                <ChoicesListItem
                    active={activeItem?.listId === item.listId}
                    componentRight={
                        showSharedIcon &&
                        item.isPublic() && <span className="fa fa-users pull-right" title="Team Picklist" />
                    }
                    index={index}
                    key={item.listId}
                    label={item.name}
                    onSelect={onClick}
                />
            ))}
            {items.length === 0 && <p className="choices-list__empty-message">{emptyMessage}</p>}
        </div>
    );
});
PicklistList.displayName = 'PicklistList';

interface PicklistItemsSummaryProps {
    picklist: Picklist;
}

// export for jest testing
export const PicklistItemsSummary: FC<PicklistItemsSummaryProps> = memo(({ picklist }) => {
    const { listId, name } = picklist;
    const [countsByType, setCountsByType] = useState<SampleTypeCount[]>([]);
    const [itemCount, setItemCount] = useState<number>(0);
    const [hasError, setHasError] = useState<boolean>(false);
    const [loadingState, setLoadingState] = useState<LoadingState>(LoadingState.INITIALIZED);
    const { api } = useAppContext();

    useEffect(() => {
        let ignore = false;

        (async () => {
            setLoadingState(LoadingState.LOADING);

            let counts: SampleTypeCount[] = [];
            try {
                counts = await api.picklist.getPicklistCountsBySampleType(name);
            } catch (e) {
                console.error(e);
            }

            let count = 0;
            let failed = false;
            if (counts.length === 0) {
                try {
                    count = (await api.picklist.getPicklistFromId(listId, false))?.ItemCount ?? 0;
                } catch (e) {
                    console.error(e);
                    failed = true;
                }
            }

            if (ignore) return;
            setCountsByType(counts);
            setItemCount(count);
            setHasError(failed);
            setLoadingState(LoadingState.LOADED);
        })();

        return () => {
            ignore = true;
        };
    }, [api.picklist, listId, name]);

    const isLoaded = !isLoading(loadingState);
    const hasCounts = countsByType.length > 0;
    const hasItems = itemCount > 0;

    return (
        <div aria-busy={!isLoaded} aria-live="polite" role="status">
            <div className="picklist-items__header">Sample Counts</div>
            {!isLoaded && <LoadingSpinner />}
            {isLoaded && (
                <>
                    {hasCounts &&
                        countsByType.map(countData => (
                            <div className="row picklist-items__row" key={countData.SampleType}>
                                <span className="col-md-1">
                                    <ColorIcon useSmall value={countData.LabelColor} />
                                </span>
                                <span className="col-md-5 picklist-items__sample-type choice-metadata-item__name">
                                    {countData.SampleType}
                                </span>
                                <span className="col-md-4 picklist-items__item-count">{countData.ItemCount}</span>
                            </div>
                        ))}
                    {hasError && !hasCounts && (
                        <div className="choices-detail__empty-message">Unable to load sample counts.</div>
                    )}
                    {hasItems && !hasCounts && <div>{Utils.pluralize(itemCount, 'sample', 'samples')}</div>}
                    {!hasError && !hasItems && !hasCounts && (
                        <div className="choices-detail__empty-message">This list is empty.</div>
                    )}
                </>
            )}
        </div>
    );
});
PicklistItemsSummary.displayName = 'PicklistItemsSummary';

interface PicklistDetailsProps {
    picklist: Picklist;
}

// export for jest testing
export const PicklistDetails: FC<PicklistDetailsProps> = memo(props => {
    const { picklist } = props;

    return (
        <div className="choice-details">
            <div className="choice-details__name">{picklist.name}</div>

            <div className="choice-details-section choice-details__metadata">
                {picklist.isPublic() && (
                    <div className="choice-metadata-item">
                        <span className="choice-metadata-item__name">Created by:</span>
                        <span className="choice-metadata-item__value">{picklist.CreatedByDisplay}</span>
                    </div>
                )}

                <div className="choice-details-section choice-metadata-item">
                    <span className="choice-metadata-item__name">Created:</span>
                    <span className="choice-metadata-item__value">{formatDate(parseDate(picklist.Created))}</span>
                </div>
            </div>

            <div className="choice-details-section choice-details__description">{picklist.Description}</div>

            <div className="choice-details-section top-padding choice-details__summary">
                <PicklistItemsSummary picklist={picklist} />
            </div>
        </div>
    );
});
PicklistDetails.displayName = 'PicklistDetails';

interface AddedToPicklistNotificationProps {
    numAdded: number;
    numSelected: number;
    picklist: Picklist;
}

// export for jest testing
export const AddedToPicklistNotification: FC<AddedToPicklistNotificationProps> = props => {
    const { picklist, numAdded, numSelected } = props;
    let numAddedNotification;
    if (numAdded === 0) {
        numAddedNotification = 'No samples added';
    } else {
        numAddedNotification = 'Successfully added ' + Utils.pluralize(numAdded, 'sample', 'samples');
    }
    let numNotAddedNotification = null;
    if (numAdded < numSelected) {
        const notAdded = numSelected - numAdded;
        numNotAddedNotification = ' ' + Utils.pluralize(notAdded, 'sample', 'samples');
        numNotAddedNotification += notAdded === 1 ? ' was ' : ' were ';
        numNotAddedNotification += 'already in the list.';
    }

    return (
        <>
            {numAddedNotification} to picklist{' '}
            <AppLink to={AppURL.create(PICKLIST_KEY, picklist.listId)}>{picklist.name}</AppLink>.
            {numNotAddedNotification}
        </>
    );
};
AddedToPicklistNotification.displayName = 'AddedToPicklistNotification';

interface ChoosePicklistModalDisplayProps {
    loading: boolean;
    picklistLoadError: ReactNode;
    picklists: Picklist[];
    sampleIds: number[];
}

// export for jest testing
export const ChoosePicklistModalDisplay: FC<ChoosePicklistModalDisplayProps & ChoosePicklistModalProps> = memo(
    props => {
        const {
            picklists,
            loading,
            picklistLoadError,
            onCancel,
            afterAddToPicklist,
            user,
            sampleIds,
            metricFeatureArea,
        } = props;
        const selectionCount = sampleIds?.length ?? 0;
        const [search, setSearch] = useState<string>('');
        const [error, setError] = useState<string>(undefined);
        const [submitting, setSubmitting] = useState<boolean>(false);
        const [activeItem, setActiveItem] = useState<Picklist>(undefined);
        const { api } = useAppContext();
        const { createNotification } = useNotificationsContext();

        const onSearchChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
            setSearch(event.target.value.trim().toLowerCase());
        }, []);

        const filteredItems = useMemo<Picklist[]>(() => {
            if (search !== '') {
                return picklists.filter(item => item.name.toLowerCase().indexOf(search) > -1);
            }

            return picklists;
        }, [search, picklists]);

        const [myItems, teamItems] = useMemo(() => {
            const mine = [];
            const team = [];

            filteredItems.forEach(item => {
                if (item.isUserList(user)) {
                    mine.push(item);
                }
                if (item.isPublic()) {
                    team.push(item);
                }
            });

            return [mine, team];
        }, [filteredItems, user]);

        const onAddClicked = useCallback(async (): Promise<void> => {
            setSubmitting(true);
            setError(undefined);
            let numAdded = 0;

            try {
                const response = await addSamplesToPicklist(activeItem.name, sampleIds);
                api.query.incrementClientSideMetricCount(metricFeatureArea, 'addSamplesToPicklist');
                numAdded = response.rows.length;
                setSubmitting(false);
            } catch (e) {
                setSubmitting(false);
                setError(resolveErrorMessage(e) ?? 'Failed to add samples to picklist.');
                return;
            }

            createNotification({
                message: (
                    <AddedToPicklistNotification
                        numAdded={numAdded}
                        numSelected={sampleIds.length}
                        picklist={activeItem}
                    />
                ),
                alertClass: numAdded === 0 ? 'info' : 'success',
            });

            afterAddToPicklist();
        }, [createNotification, activeItem, afterAddToPicklist, sampleIds, api.query, metricFeatureArea]);

        const closeModal = useCallback(() => {
            setError(undefined);
            onCancel(false);
        }, [onCancel]);

        const goToCreateNewList = useCallback(() => {
            setError(undefined);
            onCancel(true);
        }, [onCancel]);

        const createNewListMessage = (
            <>
                Do you want to{' '}
                <button className="clickable-text" onClick={goToCreateNewList} type="button">
                    create a new one
                </button>
                ?
            </>
        );

        let body = <LoadingSpinner />;

        if (!loading) {
            const isSearching = !!search;
            let myEmptyMessage: ReactNode = 'You do not have any picklists ';
            let teamEmptyMessage: ReactNode = 'There are no shared picklists  ';
            let suffix = '';
            if (isSearching) {
                suffix = ' matching your search';
            }
            suffix += ' to add ' + (selectionCount === 1 ? 'this sample to.' : 'these samples to.');
            myEmptyMessage += suffix;
            teamEmptyMessage += suffix;
            if (!isSearching) {
                myEmptyMessage = (
                    <>
                        {myEmptyMessage} {createNewListMessage}
                    </>
                );
                teamEmptyMessage = (
                    <>
                        {teamEmptyMessage} {createNewListMessage}
                    </>
                );
            }
            body = (
                <>
                    <div className="row">
                        <div className="col-md-12">
                            <Alert bsStyle="info">
                                Adding {Utils.pluralize(selectionCount, 'sample', 'samples')} to selected picklist.{' '}
                            </Alert>
                        </div>
                    </div>
                    <div className="row">
                        <div className="col-md-6">
                            <input
                                aria-label="Search for a picklist"
                                autoFocus
                                className="form-control"
                                onChange={onSearchChange}
                                placeholder="Find a picklist"
                            />
                        </div>
                    </div>

                    <div className="row choices-container">
                        <div className="col-md-6">
                            <Tabs className="choose-items-tabs">
                                <Tab eventKey="yours" title="Your Picklists">
                                    <PicklistList
                                        activeItem={activeItem}
                                        emptyMessage={myEmptyMessage}
                                        items={myItems}
                                        onSelect={setActiveItem}
                                        showSharedIcon
                                    />
                                </Tab>

                                <Tab eventKey="shared" title="Shared Picklists">
                                    <PicklistList
                                        activeItem={activeItem}
                                        emptyMessage={teamEmptyMessage}
                                        items={teamItems}
                                        onSelect={setActiveItem}
                                    />
                                </Tab>
                            </Tabs>
                        </div>

                        <div className="col-md-6">
                            {activeItem === undefined && (
                                <div className="choices-list__empty-message">Choose a picklist</div>
                            )}

                            {activeItem !== undefined && <PicklistDetails picklist={activeItem} />}
                        </div>
                    </div>
                </>
            );
        }

        return (
            <Modal
                bsSize="lg"
                canConfirm={activeItem !== undefined && !loading}
                confirmingText="Adding to Picklist..."
                confirmText="Add to Picklist"
                isConfirming={submitting}
                onCancel={closeModal}
                onConfirm={onAddClicked}
                title="Choose a Picklist"
            >
                <Alert>{picklistLoadError ?? error}</Alert>
                {body}
            </Modal>
        );
    }
);
ChoosePicklistModalDisplay.displayName = 'ChoosePicklistModalDisplay';

interface ChoosePicklistModalProps {
    afterAddToPicklist: () => void;
    metricFeatureArea?: string;
    onCancel: (cancelToCreate?: boolean) => void;
    sampleFieldKey?: string;
    schemaQuery: SchemaQuery;
    selectedRowIds?: number[] | string[];
    user: User;
}

export const ChoosePicklistModal: FC<ChoosePicklistModalProps> = memo(props => {
    const { afterAddToPicklist, onCancel, sampleFieldKey, schemaQuery, selectedRowIds, user } = props;
    const {
        error: sampleIdsError,
        loadingState: sampleIdsLoadingState,
        value: sampleIds,
    } = usePicklistSampleSelections(selectedRowIds, sampleFieldKey, schemaQuery);
    const {
        error: picklistError,
        loadingState: picklistLoadingState,
        value: picklists,
    } = useLoadableState(getPicklistsForInsert);

    return (
        <ChoosePicklistModalDisplay
            afterAddToPicklist={afterAddToPicklist}
            loading={isLoading(picklistLoadingState, sampleIdsLoadingState)}
            onCancel={onCancel}
            picklistLoadError={picklistError || sampleIdsError}
            picklists={picklists ?? []}
            sampleIds={sampleIds}
            schemaQuery={schemaQuery}
            user={user}
        />
    );
});

ChoosePicklistModal.displayName = 'ChoosePicklistModal';
