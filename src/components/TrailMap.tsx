import L from 'leaflet';
import { useEffect, useRef } from 'react';

export interface MapPoint {
  readonly id: string;
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  /** Checked in, or simply saved. */
  readonly solid?: boolean;
  readonly selected?: boolean;
}

type LatLng = readonly [number, number];
const NEPAL: L.LatLngTuple = [28.2, 84.2];

/** Contour map with the trail. `onPick` turns clicks into coordinates. */
export function TrailMap({
  points,
  area,
  onPick,
  className,
}: {
  points: readonly MapPoint[];
  area?: readonly LatLng[] | null;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    const m = L.map(box.current!, { center: NEPAL, zoom: 7, scrollWheelZoom: false });
    const osm = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
    const contours = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17,
      attribution: `${osm}, © <a href="https://opentopomap.org">OpenTopoMap</a>`,
    }).addTo(m);
    const paths = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: osm,
    });
    L.control.layers({ Contours: contours, Paths: paths }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    m.on('click', (e) => pick.current?.(e.latlng.lat, e.latlng.lng));
    // Scrolling the page must not zoom the map until someone uses it.
    m.on('focus', () => m.scrollWheelZoom.enable());
    m.on('blur', () => m.scrollWheelZoom.disable());
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(box.current!);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  const key = JSON.stringify([points, area]);
  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    const at = (p: MapPoint): L.LatLngTuple => [p.lat, p.lng];
    if (area?.length) {
      L.polygon(area.map((p) => [p[0], p[1]] as L.LatLngTuple), {
        color: '#c4243c',
        weight: 2,
        fillOpacity: 0.18,
        interactive: false,
      }).addTo(group);
    }
    // Straight lines between checkpoints, dashed because the real path is not known.
    L.polyline(points.map(at), {
      color: '#1f2a8a',
      weight: 3,
      dashArray: '2 7',
      interactive: false,
    }).addTo(group);
    points.forEach((p, i) => {
      L.circleMarker(at(p), {
        radius: p.selected ? 9 : 7,
        color: '#ffffff',
        weight: 2,
        fillColor: p.selected ? '#4754eb' : '#0b1126',
        fillOpacity: p.solid === false ? 0.45 : 1,
        bubblingMouseEvents: true,
      })
        .bindTooltip(document.createTextNode(p.name) as unknown as HTMLElement, {
          permanent: points.length <= 8,
          // Alternating sides keeps neighbouring names apart.
          direction: i % 2 ? 'bottom' : 'top',
          offset: [0, i % 2 ? 8 : -8],
        })
        .addTo(group);
    });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refit when places are added or removed, not while one is being dragged into position.
  const fitKey = `${points.map((p) => p.id).join()}|${area?.length ?? 0}`;
  useEffect(() => {
    if (!map.current || points.length === 0) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    area?.forEach((p) => bounds.extend([p[0], p[1]]));
    map.current.fitBounds(bounds, { padding: [48, 48], maxZoom: 14, animate: false });
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={box}
      className={`${className ?? 'h-96'} ${onPick ? '[&.leaflet-container]:cursor-crosshair' : ''}`}
      aria-label="Trail map"
    />
  );
}
