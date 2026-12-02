import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { Airport } from '../api/types';
import { readStorage, writeStorage } from '../lib/storage';

export interface RecentSearch {
  from: Pick<Airport, 'icao' | 'name' | 'regionName'>;
  to: Pick<Airport, 'icao' | 'name' | 'regionName'>;
  searchedAt: string;
}

interface PreferencesState {
  from?: Airport;
  to?: Airport;
  aircraft: string;
  recentSearches: RecentSearch[];
}

type Action =
  | { type: 'set-from'; airport?: Airport }
  | { type: 'set-to'; airport?: Airport }
  | { type: 'swap' }
  | { type: 'set-aircraft'; aircraft: string }
  | { type: 'record-search'; from: Airport; to: Airport };

const STORAGE_KEY = 'routeiq:preferences:v2';
const MAX_RECENT = 6;
const INITIAL: PreferencesState = { aircraft: 'A320', recentSearches: [] };

function reducer(state: PreferencesState, action: Action): PreferencesState {
  switch (action.type) {
    case 'set-from':
      return { ...state, from: action.airport };
    case 'set-to':
      return { ...state, to: action.airport };
    case 'swap':
      return { ...state, from: state.to, to: state.from };
    case 'set-aircraft':
      return { ...state, aircraft: action.aircraft };
    case 'record-search': {
      const pick = (a: Airport) => ({ icao: a.icao, name: a.name, regionName: a.regionName });
      const entry: RecentSearch = { from: pick(action.from), to: pick(action.to), searchedAt: new Date().toISOString() };
      const rest = state.recentSearches.filter((s) => s.from.icao !== action.from.icao || s.to.icao !== action.to.icao);
      return { ...state, recentSearches: [entry, ...rest].slice(0, MAX_RECENT) };
    }
  }
}

interface PreferencesValue extends PreferencesState {
  setFrom: (airport?: Airport) => void;
  setTo: (airport?: Airport) => void;
  swap: () => void;
  setAircraft: (aircraft: string) => void;
  recordSearch: (from: Airport, to: Airport) => void;
}

const PreferencesContext = createContext<PreferencesValue | undefined>(undefined);

/** User-level choices persisted across sessions (last route, aircraft, history). */
export function PreferencesProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ ...INITIAL, ...readStorage(STORAGE_KEY, INITIAL) }));

  useEffect(() => writeStorage(STORAGE_KEY, state), [state]);

  const setFrom = useCallback((airport?: Airport) => dispatch({ type: 'set-from', airport }), []);
  const setTo = useCallback((airport?: Airport) => dispatch({ type: 'set-to', airport }), []);
  const swap = useCallback(() => dispatch({ type: 'swap' }), []);
  const setAircraft = useCallback((aircraft: string) => dispatch({ type: 'set-aircraft', aircraft }), []);
  const recordSearch = useCallback((from: Airport, to: Airport) => dispatch({ type: 'record-search', from, to }), []);

  const value = useMemo(
    () => ({ ...state, setFrom, setTo, swap, setAircraft, recordSearch }),
    [state, setFrom, setTo, swap, setAircraft, recordSearch],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesValue {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences must be used inside PreferencesProvider');
  return context;
}
