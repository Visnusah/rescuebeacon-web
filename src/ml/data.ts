/** The exported files, loaded when a page first needs them. Use inside <Suspense>. */
import { use } from 'react';
import type { LegsFile, ModelFile, NepalRoute, Results } from './types';

const cache = new Map<string, Promise<unknown>>();
function once<T>(name: string, load: () => Promise<{ default: unknown }>): T {
  const ready = cache.get(name) ?? load().then((file) => file.default);
  cache.set(name, ready);
  return use(ready) as T;
}

export const useResults = () => once<Results>('results', () => import('./data/results.json'));
export const useLegs = () => once<LegsFile>('legs', () => import('./data/legs.json'));
export const useNepalRoutes = () => once<readonly NepalRoute[]>('routes', () => import('./data/routes.json'));
export const useModel = () => once<ModelFile>('model', () => import('./data/model.json'));
