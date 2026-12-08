import NavMenuPanelComponent from './nav-menu/NavMenuPanel.vue';
import type { NavMenuPanel as NavMenuPanelDefinition } from './nav-menu/types.js';
export const NavMenuPanel: typeof NavMenuPanelComponent = NavMenuPanelComponent;
export type NavMenuPanel = NavMenuPanelDefinition;
export { default as NavMenu } from './nav-menu/NavMenu.vue';
export type { NavMenuProps, NavMenuItem, NavMenuLink, NavMenuEntry, NavMenuGroup, NavMenuIndicator, NavMenuListStyle } from './nav-menu/types.js';
