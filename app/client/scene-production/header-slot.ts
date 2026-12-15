import {createContext} from 'react';

/** A place on the card's heading row for the Display Layout selector. Without one the selector stays above the preview. */
export const HeaderSlot=createContext<HTMLElement|null>(null);
