import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

/** Pull-to-refresh for the attendance screens: refetches every ['attendance', …] query that is on screen. */
export function useAttendanceRefresh() {
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await qc.invalidateQueries({ queryKey: ['attendance'] });
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, onRefresh };
}
