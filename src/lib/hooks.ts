import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from './api';
import type { RoutesResponse, Station } from './types';

/** The current time, moving every 15 seconds so "12 min late" stays right between refreshes. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · RescueBeacon`;
  }, [title]);
}

export const useRoutes = () =>
  useQuery({ queryKey: ['routes'], queryFn: () => api<RoutesResponse>('GET', '/staff/routes') });

export const useStations = () =>
  useQuery({
    queryKey: ['stations'],
    queryFn: () => api<{ stations: Station[] }>('GET', '/staff/stations'),
  });

/** A write that refreshes everything on screen when it succeeds. */
export function useSave<Input, Output = unknown>(
  save: (input: Input) => Promise<Output>,
  onSaved?: (output: Output, input: Input) => void
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: async (output, input) => {
      await queryClient.invalidateQueries();
      onSaved?.(output, input);
    },
  });
}
