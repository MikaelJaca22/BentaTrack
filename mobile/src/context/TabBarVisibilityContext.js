import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

// Drives the bottom tab bar's appear/disappear behavior: ScreenScroll (the
// shared page scroller) reports scroll direction here, and the tab navigator
// hides the bar while the user reads downward and brings it back on the way
// up. Screens outside the tabs (stack details) simply get null context.
const TabBarVisibilityContext = createContext(null);

export function TabBarVisibilityProvider({ children }) {
  const [hidden, setHidden] = useState(false);
  const setScrollHidden = useCallback((value) => setHidden(value), []);
  const value = useMemo(() => ({ hidden, setScrollHidden }), [hidden, setScrollHidden]);
  return (
    <TabBarVisibilityContext.Provider value={value}>{children}</TabBarVisibilityContext.Provider>
  );
}

export function useTabBarVisibility() {
  return useContext(TabBarVisibilityContext);
}
