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

/** Names go beside a trail that runs north to south, and above and below one that runs across. */
function runsNorth(points: readonly MapPoint[]): boolean {
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  return points.length > 1 && span(points.map((p) => p.lat)) > span(points.map((p) => p.lng)) * 0.7;
}
const NEPAL: L.LatLngTuple = [28.2, 84.2];

/** Contour map with the trail. `onPick` turns clicks into coordinates. */
export function TrailMap({
  points,
  area,
  first,
  onPick,
  className,
}: {
  points: readonly MapPoint[];
  /** Where a group could be. */
  area?: readonly LatLng[] | null;
  /** The part of `area` to search first. */
  first?: readonly LatLng[] | null;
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

  const key = JSON.stringify([points, area, first]);
  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    const at = (p: MapPoint): L.LatLngTuple => [p.lat, p.lng];
    const outline = (shape: readonly LatLng[], style: L.PolylineOptions) =>
      L.polygon(shape.map((p) => [p[0], p[1]] as L.LatLngTuple), {
        color: '#c4243c',
        interactive: false,
        ...style,
      }).addTo(group);
    if (area?.length) {
      outline(area, first?.length ? { weight: 2, dashArray: '6 5', fillOpacity: 0.1 } : { weight: 2, fillOpacity: 0.18 });
    }
    if (first?.length) outline(first, { weight: 3, fillOpacity: 0.28 });
    // Straight lines between checkpoints, dashed because the real path is not known. The white
    // line underneath keeps them visible on both snow and forest.
    const trail = points.map(at);
    L.polyline(trail, { color: '#ffffff', weight: 5, opacity: 0.8, interactive: false }).addTo(group);
    L.polyline(trail, { color: '#0a0a0b', weight: 2, dashArray: '4 6', interactive: false }).addTo(group);
    const north = runsNorth(points);
    points.forEach((p, i) => {
      const odd = i % 2 === 1;
      L.circleMarker(at(p), {
        radius: p.selected ? 9 : 7,
        color: p.selected ? '#0a0a0b' : '#ffffff',
        weight: p.selected ? 4 : 2,
        fillColor: p.selected ? '#ffffff' : '#0a0a0b',
        fillOpacity: p.solid === false ? 0.45 : 1,
        bubblingMouseEvents: true,
      })
        .bindTooltip(document.createTextNode(p.name) as unknown as HTMLElement, {
          permanent: points.length <= 8,
          // Alternating sides keeps neighbouring names apart.
          direction: north ? (odd ? 'left' : 'right') : odd ? 'bottom' : 'top',
          offset: north ? [odd ? -8 : 8, 0] : [0, odd ? 8 : -8],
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
    const padding: L.PointTuple = runsNorth(points) ? [120, 28] : [84, 56];
    map.current.fitBounds(bounds, { padding, maxZoom: 14, animate: false });
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // Leaflet adds its own classes to `box`, so React must never change that element's className.
    <div className={`${className ?? 'h-96'} ${onPick ? '[&_.leaflet-container]:cursor-crosshair' : ''}`}>
      <div ref={box} className="h-full" role="region" aria-label="Trail map" />
    </div>
  );
}
