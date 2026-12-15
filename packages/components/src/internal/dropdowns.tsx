/*
 * Copyright (c) 2024-2026 LabKey Corporation. All rights reserved. No portion of this work may be reproduced
 * in any form or by any electronic or mechanical means without written permission from LabKey Corporation.
 */
import React, {
    FC,
    forwardRef,
    memo,
    MouseEvent,
    MouseEventHandler,
    PropsWithChildren,
    ReactElement,
    ReactNode,
    RefCallback,
    SyntheticEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import classNames from 'classnames';

import { generateId } from './util/utils';
import { cancelEvent } from './events';
import { AppLink } from './url/AppLink';
import { AppURL } from './url/AppURL';
import { useEnterEscape } from '../public/useEnterEscape';

import { LoadingSpinner } from './components/base/LoadingSpinner';

export type BSStyle = 'danger' | 'default' | 'info' | 'primary' | 'success';
const DROPDOWN_MENU_CLASS = 'dropdown-menu';

/**
 * There are a few narrow cases where clicking on something in a dropdown menu will trigger a click event on the actual
 * <ul> element. This handler cancels the event if the user triggers such an event.
 */
function handleMenuClick(event: MouseEvent<HTMLUListElement>): void {
    const target = event.target as HTMLElement;

    if (target.classList.contains(DROPDOWN_MENU_CLASS)) {
        cancelEvent(event);
    }
}

interface ToggleState<T extends HTMLElement> {
    onClick: (event: SyntheticEvent<T>) => void;
    open: boolean;
    setOpen: (show: boolean) => void;
    toggleRef: RefCallback<T>;
}

function useToggleState<T extends HTMLElement = HTMLElement>(): ToggleState<T> {
    const nodeRef = useRef<HTMLElement | null>(null);
    const [open, setOpen] = useState<boolean>(false);

    const toggleRef = useCallback<RefCallback<T>>(node => {
        nodeRef.current = node;
    }, []);

    const onClick = useCallback((event: SyntheticEvent<T>) => {
        event.preventDefault(); // Needed so DropdownMenu doesn't navigate to home page on click
        setOpen(o => !o);
    }, []);

    // onDocumentClick closes the menu if the user clicks on a MenuItem or outside the menu
    const onDocumentClick = useCallback((event: Event) => {
        // Don't take action if we're clicking the toggle, as that handles open/close on its own
        const node = nodeRef.current;
        if (!node) return;
        const target = event.target as Node;
        if (target === node || node.contains(target)) return;
        setOpen(false);
    }, []);

    useEffect(() => {
        // We only want to listen for clicks on the document if the menu is open
        if (open) {
            // Note: capture: true is very important here. It's necessary so that we always handle the event
            document.addEventListener('click', onDocumentClick);
        }

        return () => {
            document.removeEventListener('click', onDocumentClick);
        };
    }, [open, onDocumentClick]);

    return { onClick, open, setOpen, toggleRef };
}

interface MenuLoadingItemProps {
    msg?: string;
}

/**
 * See docs in docs/dropdowns.md
 */
export const MenuLoadingItem: FC<MenuLoadingItemProps> = memo(({ msg }) => (
    <li onClick={cancelEvent} role="presentation">
        <span aria-disabled="true" className="lk-menu-loading-item" role="menuitem">
            <LoadingSpinner msg={msg} />
        </span>
    </li>
));
MenuLoadingItem.displayName = 'MenuLoadingItem';

interface DropdownMenuProps extends PropsWithChildren {
    asAnchor?: boolean;
    className?: string;
    isLoading?: boolean;
    label?: string;
    noCaret?: boolean;
    pullRight?: boolean;
    title: ReactNode;
}

/**
 * See docs in docs/dropdowns.md
 */
export const DropdownMenu: FC<DropdownMenuProps> = props => {
    const { asAnchor = true, children, isLoading, label, noCaret, pullRight, title } = props;
    const id = useMemo(() => generateId('dropdown-anchor-'), []);
    const { onClick, open, toggleRef } = useToggleState();
    const className = classNames('lk-dropdown', 'dropdown', props.className, { open });
    const menuClassName = classNames(DROPDOWN_MENU_CLASS, { 'dropdown-menu-right': pullRight });
    const onKeyDown = useEnterEscape(onClick);

    const elemProps = {
        'aria-haspopup': true,
        'aria-expanded': open,
        className: 'dropdown-toggle',
        id,
        onClick,
        onKeyDown,
        ref: toggleRef,
        role: 'button',
        tabIndex: 0,
        title: label,
    };

    return (
        <div className={className}>
            {asAnchor && (
                <a aria-label={label} {...elemProps} href="#">
                    {title}
                    {!noCaret && <span className="caret" />}
                </a>
            )}
            {!asAnchor && (
                <span aria-label={label} {...elemProps}>
                    {title}
                </span>
            )}

            <ul className={menuClassName} onClick={handleMenuClick}>
                {isLoading && <MenuLoadingItem />}
                {children}
            </ul>
        </div>
    );
};
DropdownMenu.displayName = 'DropdownMenu';

interface DropdownButtonProps {
    bsStyle?: BSStyle;
    buttonClassName?: string;
    buttonTitle?: string;
    children: ReactNode;
    className?: string;
    disabled?: boolean;
    dropup?: boolean;
    isLoading?: boolean;
    noCaret?: boolean;
    onClick?: () => void;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
    pullRight?: boolean;
    showMenu?: boolean;
    title: ReactNode;
}

/**
 * See docs in docs/dropdowns.md
 */
export const DropdownButton = forwardRef<HTMLDivElement, DropdownButtonProps>((props, ref) => {
    const {
        bsStyle = 'default',
        buttonTitle,
        children,
        disabled = false,
        dropup = false,
        isLoading,
        noCaret = false,
        onClick,
        onMouseEnter,
        onMouseLeave,
        pullRight = false,
        showMenu = true,
        title,
    } = props;
    const id = useMemo(() => generateId('dropdown-button-'), []);
    const { onClick: onToggleClick, open, toggleRef } = useToggleState<HTMLButtonElement>();
    const className = classNames('lk-dropdown', 'btn-group', props.className, { open, dropdown: !dropup, dropup });
    const buttonClassName = classNames('btn', 'btn-' + bsStyle, 'dropdown-toggle', props.buttonClassName);
    const menuClassName = classNames(DROPDOWN_MENU_CLASS, { 'dropdown-menu-right': pullRight });
    const caretClassName = classNames('caret', { 'no-margin': !title });
    const onClick_ = useCallback<MouseEventHandler<HTMLButtonElement>>(
        event => {
            onToggleClick(event);
            onClick?.();
        },
        [onToggleClick, onClick]
    );

    return (
        <div className={className} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} ref={ref}>
            <button
                aria-expanded={open}
                aria-haspopup="true"
                aria-label={props['aria-label']}
                className={buttonClassName}
                disabled={disabled}
                id={id}
                onClick={onClick_}
                ref={toggleRef}
                role="button"
                title={buttonTitle}
                type="button"
            >
                {title}
                {!noCaret && <span aria-hidden="true" className={caretClassName} />}
            </button>
            {showMenu && (
                <ul aria-labelledby={id} className={menuClassName} onClick={handleMenuClick} role="menu">
                    {isLoading && <MenuLoadingItem />}
                    {children}
                </ul>
            )}
        </div>
    );
});
DropdownButton.displayName = 'DropdownButton';

interface SplitButtonProps extends Omit<DropdownButtonProps, 'noCaret' | 'onMouseEnter' | 'onMouseLeave'> {
    buttonDisabled?: boolean;
    // Used to disable the main button
    href?: string;
    menuDisabled?: boolean;
    toggleClassName?: string; // Used to disable the menu toggle button
}

/**
 * See docs in docs/dropdowns.md
 */
export const SplitButton: FC<SplitButtonProps> = memo(props => {
    const {
        bsStyle = 'default',
        buttonDisabled = false,
        children,
        disabled = false, // Used to disable the main button and menu toggle at the same time
        dropup = false,
        href,
        isLoading,
        menuDisabled = false,
        onClick,
        pullRight,
        title,
    } = props;
    const { onClick: onToggleClick, open, toggleRef } = useToggleState<HTMLButtonElement>();
    const wrapperClassName = classNames('split-button-dropdown', 'btn-group', props.className, {
        open,
        dropdown: !dropup,
        dropup,
    });
    const buttonClassName = classNames('split-button-dropdown__button', 'btn', 'btn-' + bsStyle, props.buttonClassName);
    const toggleClassName = classNames('btn', 'btn-' + bsStyle, 'dropdown-toggle', props.toggleClassName);
    const menuClassName = classNames(DROPDOWN_MENU_CLASS, { 'dropdown-menu-right': pullRight });
    const id = useMemo(() => generateId('dropdown-button-'), []);

    if (!href && !onClick) {
        console.warn('SplitButton is missing href and onClick, did you forget to add one of these props?');
    }

    let button: ReactElement;

    if (href !== undefined) {
        button = (
            <a className={buttonClassName} href={href}>
                {title}
            </a>
        );
    } else {
        button = (
            <button className={buttonClassName} disabled={disabled || buttonDisabled} onClick={onClick} type="button">
                {title}
            </button>
        );
    }

    return (
        <div className={wrapperClassName}>
            {button}
            <button
                aria-expanded={open}
                aria-haspopup="true"
                className={toggleClassName}
                disabled={disabled || menuDisabled}
                id={id}
                onClick={onToggleClick}
                ref={toggleRef}
                role="button"
                type="button"
            >
                <span className="caret no-margin" />
            </button>
            <ul aria-labelledby={id} className={menuClassName} onClick={handleMenuClick} role="menu">
                {isLoading && <MenuLoadingItem />}
                {children}
            </ul>
        </div>
    );
});
SplitButton.displayName = 'SplitButton';

interface MenuHeaderProps {
    className?: string;
    text: ReactNode;
}

/**
 * See docs in docs/dropdowns.md
 */
export const MenuHeader: FC<MenuHeaderProps> = ({ className, text }) => (
    <li className={classNames('lk-dropdown-header', 'dropdown-header', className)} onClick={cancelEvent} role="heading">
        {text}
    </li>
);
MenuHeader.displayName = 'MenuHeader';

/**
 * See docs in docs/dropdowns.md
 */
export const MenuDivider = (): ReactElement => <li className="divider" onClick={cancelEvent} role="separator" />;

export interface MenuItemProps {
    active?: boolean;
    'aria-description'?: string;
    'aria-label'?: string;
    children: ReactNode;
    className?: string;
    disabled?: boolean;
    href?: AppURL | string;
    onBlur?: () => void;
    onClick?: () => void;
    onFocus?: () => void;
    onKeyDown?: (e: React.KeyboardEvent<HTMLAnchorElement>) => void;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
    rel?: string;
    role?: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
    target?: string;
    title?: string;
}

/**
 * See docs in docs/dropdowns.md
 */
export const MenuItem = forwardRef<HTMLLIElement, MenuItemProps>((props, ref) => {
    const {
        active = false,
        children,
        disabled,
        href = '#',
        onBlur,
        onClick,
        onFocus,
        onKeyDown,
        onMouseEnter,
        onMouseLeave,
        rel,
        role = 'menuitem',
        target,
        title,
    } = props;
    const className = classNames('lk-menu-item', props.className, { active, disabled });
    const ariaChecked = role === 'menuitemradio' || role === 'menuitemcheckbox' ? active : undefined;
    const onClick_ = useCallback(
        (e: MouseEvent<HTMLAnchorElement>) => {
            // If the user didn't override the href, then we prevent default in order to prevent the browser from
            // navigating us to the home page
            if (disabled || href === '#') {
                e.preventDefault();
            }

            // We have to prevent the document handler from executing in the disabled case because by the time it
            // executes React will have already updated the DOM, so it cannot tell that you clicked on a disabled item
            if (disabled) cancelEvent(e);

            if (!disabled && onClick) onClick();
        },
        [disabled, href, onClick]
    );

    return (
        <li
            className={className}
            onBlur={onBlur}
            onFocus={onFocus}
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            ref={ref}
            role="presentation"
        >
            <AppLink
                aria-checked={ariaChecked}
                aria-description={props['aria-description']}
                aria-disabled={disabled || undefined}
                aria-label={props['aria-label']}
                onClick={onClick_}
                onKeyDown={onKeyDown}
                rel={rel}
                role={role}
                target={target}
                title={title}
                to={href}
            >
                {children}
            </AppLink>
        </li>
    );
});
MenuItem.displayName = 'MenuItem';
