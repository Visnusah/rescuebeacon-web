import { Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router';
import { Button, Empty, ICON, LoadError, LoadingRows, PageHeader, Panel, useToast } from '../components/ui';
import { useRoutes, useStations, useTitle } from '../lib/hooks';
import { downloadPng, downloadSvg, signSvg, svgUrl, type Sign } from '../lib/sign';

export function SignsPage() {
  useTitle('QR signs');
  const toast = useToast();
  const routes = useRoutes();
  const stations = useStations();
  const [params, setParams] = useSearchParams();
  const [printing, setPrinting] = useState<readonly Sign[]>([]);

  const list = routes.data?.routes ?? [];
  const route = list.find((r) => r.id === params.get('route')) ?? list[0];
  const signs = useMemo<Sign[]>(() => {
    if (!route) return [];
    return [
      ...(stations.data?.stations ?? [])
        .filter((s) => s.routeIds.includes(route.id))
        .map((s) => ({
          kind: 'station' as const,
          name: s.name,
          context: s.region,
          elevationM: s.elevationM,
          payload: s.qrCodePayload,
          code: s.manualCode,
        })),
      // The trailhead has no sign of its own: groups start at the base station's QR.
      ...route.checkpoints
        .filter((c) => c.order > 0)
        .map((c) => ({
          kind: 'checkpoint' as const,
          name: c.name,
          context: route.name,
          elevationM: c.elevationM,
          payload: c.qrCodePayload,
          code: c.manualCode,
        })),
    ];
  }, [route, stations.data]);

  useEffect(() => {
    if (printing.length === 0) return;
    const done = () => setPrinting([]);
    window.addEventListener('afterprint', done);
    // The images must be decoded before the print dialog takes its picture of the page.
    void Promise.all(
      [...document.querySelectorAll<HTMLImageElement>('.print-area img')].map((i) => i.decode())
    ).then(() => window.print());
    return () => window.removeEventListener('afterprint', done);
  }, [printing]);

  const query = routes.isError ? routes : stations;
  return (
    <>
      <PageHeader title="QR signs" detail="One A4 page per sign. Print, laminate, and mount at eye level.">
        {route && (
          <>
            <select
              aria-label="Route"
              className="field w-64"
              value={route.id}
              onChange={(e) => setParams({ route: e.target.value }, { replace: true })}
            >
              {list.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.published ? '' : ' (draft)'}
                </option>
              ))}
            </select>
            <Button variant="primary" disabled={signs.length === 0} onClick={() => setPrinting(signs)}>
              <Printer {...ICON} />
              {signs.length > 1 ? `Print all ${signs.length}` : 'Print'}
            </Button>
          </>
        )}
      </PageHeader>
      {route && !route.published && (
        <p className="mb-4 text-muted">This route is a draft. Its signs work in the app once it is published.</p>
      )}
      {routes.isPending || stations.isPending ? (
        <Panel>
          <LoadingRows />
        </Panel>
      ) : query.isError ? (
        <Panel>
          <LoadError error={query.error} retry={() => void query.refetch()} />
        </Panel>
      ) : signs.length === 0 ? (
        <Panel>
          <Empty title="No signs yet">Add a checkpoint after the trailhead, or link a base station to this route.</Empty>
        </Panel>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-6">
          {signs.map((sign) => (
            <li key={sign.payload}>
              <img
                src={svgUrl(signSvg(sign))}
                alt={`Sign for ${sign.name}, code ${sign.code}`}
                className="w-full rounded-xl border"
              />
              <div className="mt-3 font-medium">{sign.name}</div>
              <div className="text-muted">
                {sign.kind === 'station' ? 'Base station' : 'Checkpoint'} · {sign.code}
              </div>
              <div className="mt-2 -ml-3 flex">
                <Button small variant="ghost" aria-label={`Print ${sign.name}`} onClick={() => setPrinting([sign])}>
                  Print
                </Button>
                <Button
                  small
                  variant="ghost"
                  aria-label={`Download ${sign.name} as PNG`}
                  onClick={() => downloadPng(sign).catch(() => toast('The PNG could not be made. Try SVG.'))}
                >
                  PNG
                </Button>
                <Button small variant="ghost" aria-label={`Download ${sign.name} as SVG`} onClick={() => downloadSvg(sign)}>
                  SVG
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {createPortal(
        <div className="print-area">
          {printing.map((s) => (
            <img key={s.payload} src={svgUrl(signSvg(s))} alt="" />
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
