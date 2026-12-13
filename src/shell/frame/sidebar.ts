import { createContext, useContext } from 'react';

/** The tablet frame's sidebar: whether it is open, and the toggle for a page toolbar's sidebar button. */
export interface Sidebar { open: boolean; toggle(): void }

/**
 * The tablet frame provides it. A module of its own, so that a page's toolbar reads it without loading the frame's
 * code with the page.
 */
export const SidebarContext = createContext<Sidebar>({ open: false, toggle() { /* Outside the tablet frame there is no sidebar to toggle. */ } });

/** The sidebar's state, for the sidebar button in a page's own toolbar (the sheet page, Scales). Outside the tablet frame it is closed and does nothing. */
export function useSidebar(): Sidebar {
  return useContext(SidebarContext);
}
