import * as React from 'react';

function useMotionValueState(motionValue) {
  const subscribe = React.useCallback(
    (callback) => {
      const unsubscribe = motionValue.on('change', callback);
      return unsubscribe;
    },
    [motionValue]
  );

  const getSnapshot = React.useCallback(() => motionValue.get(), [motionValue]);

  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export { useMotionValueState };
