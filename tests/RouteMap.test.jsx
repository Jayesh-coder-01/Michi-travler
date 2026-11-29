// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const markerEvents = [];

vi.mock('leaflet', () => {
  const mapObj = {
    on: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
  };
  return {
    default: {
      map: vi.fn(() => mapObj),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      polyline: vi.fn(() => ({ addTo: vi.fn() })),
      latLngBounds: vi.fn(() => ({})),
      DomEvent: { stopPropagation: vi.fn() },
      circleMarker: vi.fn(() => {
        const handlers = {};
        const marker = {
          addTo: vi.fn(() => marker),
          on: vi.fn((event, fn) => {
            handlers[event] = fn;
          }),
          setStyle: vi.fn(),
          bringToFront: vi.fn(),
        };
        markerEvents.push(handlers);
        return marker;
      }),
    },
  };
});

import RouteMap from '../src/components/RouteMap';

describe('RouteMap hover stop pic catalog', () => {
  afterEach(() => {
    cleanup();
    markerEvents.length = 0;
  });

  const sampleStops = [
    {
      name: 'Takamatsu',
      day: 'DAY 01',
      mode: 'ferry & rail',
      note: 'Morning udon near the harbor.',
      lat: 34.3428,
      lng: 134.0466,
      photos: [
        { url: '/uploads/takamatsu-1.jpg', caption: 'Port sunrise' },
        { url: '/uploads/takamatsu-2.jpg', caption: 'Dosan platform' },
      ],
    },
    {
      name: 'Iya Valley',
      day: 'DAY 03',
      mode: 'local train',
      note: 'Vine bridges in mist.',
      lat: 33.8758,
      lng: 133.8339,
      photos: [{ url: '/uploads/iya-1.jpg', caption: 'Cedar gorge' }],
    },
  ];

  it('shows stop name and photo catalog when hovering a Leaflet map point', () => {
    const onPhotoClick = vi.fn();
    const onSelectStop = vi.fn();

    render(
      <RouteMap
        stops={sampleStops}
        routeStart="Takamatsu"
        routeEnd="Iya Valley"
        onPhotoClick={onPhotoClick}
        onSelectStop={onSelectStop}
      />
    );

    expect(screen.queryByTestId('map-hover-catalog')).not.toBeInTheDocument();

    // Simulate hovering the first Leaflet marker (Takamatsu)
    expect(markerEvents.length).toBe(2);
    act(() => {
      markerEvents[0].mouseover();
    });

    const catalog = screen.getByTestId('map-hover-catalog');
    expect(catalog).toBeInTheDocument();
    expect(catalog).toHaveTextContent('Takamatsu');
    expect(catalog).toHaveTextContent('2 photos');

    const firstThumb = screen.getByAltText('Port sunrise');
    fireEvent.click(firstThumb.closest('button'));
    expect(onPhotoClick).toHaveBeenCalledWith('/uploads/takamatsu-1.jpg');

    fireEvent.click(screen.getByText('Jump to stop details'));
    expect(onSelectStop).toHaveBeenCalledWith(0);
  });

  it('shows stop name and photo catalog when hovering a stop in SVG fallback mode', () => {
    const stopsWithoutCoords = sampleStops.map(({ lat, lng, ...rest }) => rest);

    render(
      <RouteMap
        stops={stopsWithoutCoords}
        routeStart="Takamatsu"
        routeEnd="Iya Valley"
      />
    );

    const stopPoint = screen.getByRole('button', {
      name: 'Inspect stop Iya Valley',
    });
    fireEvent.mouseEnter(stopPoint);

    const catalog = screen.getByTestId('map-hover-catalog');
    expect(catalog).toHaveTextContent('Iya Valley');
    expect(catalog).toHaveTextContent('1 photo');
    expect(screen.getByAltText('Cedar gorge')).toBeInTheDocument();
  });
});
