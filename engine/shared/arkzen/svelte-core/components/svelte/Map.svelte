<!--
  ARKZEN ENGINE — Map (Svelte). Port of web-core Map (Leaflet).
    <Map center={[14.5995, 120.9842]} zoom={13} markers={pins} onMapClick={(lat, lng) => ...} />
  Leaflet, its CSS and the marker images are bundled from the leaflet
  package (no CDN). Markers update when the prop changes; center/zoom too.
  Callbacks: onMarkerClick(marker), onMapClick(lat, lng). bind:this gives getMap().
-->
<script module lang="ts">
  // Exported for pages: import type { MapMarker } from '@/arkzen/core/components/Map'
  export interface MapMarker {
    lat:    number
    lng:    number
    title?: string
    popup?: string
    color?: string
  }
</script>

<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import type * as Leaflet from 'leaflet'
  import 'leaflet/dist/leaflet.css'
  import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
  import iconUrl from 'leaflet/dist/images/marker-icon.png'
  import shadowUrl from 'leaflet/dist/images/marker-shadow.png'

  interface Props {
    center:         [number, number]
    zoom?:          number
    markers?:       MapMarker[]
    height?:        string
    className?:     string
    tileLayer?:     'osm' | 'satellite' | 'terrain'
    onMarkerClick?: (m: MapMarker) => void
    onMapClick?:    (lat: number, lng: number) => void
  }
  let { center, zoom = 13, markers = [], height = '400px', className = '', tileLayer = 'osm', onMarkerClick, onMapClick }: Props = $props()

  const TILE_LAYERS = {
    osm:       'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    terrain:   'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
  }
  const TILE_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

  let container: HTMLDivElement | null = $state(null)
  let map: Leaflet.Map | null = $state.raw(null)
  let L: typeof Leaflet | null = null
  let layerGroup: Leaflet.LayerGroup | null = null

  export function getMap(): Leaflet.Map | null { return map }

  function renderMarkers(list: MapMarker[]): void {
    if (!L || !map) return
    layerGroup?.clearLayers()
    layerGroup = layerGroup ?? L.layerGroup().addTo(map)
    for (const marker of list) {
      const m = L.marker([marker.lat, marker.lng])
      if (marker.popup) m.bindPopup(marker.popup)
      if (marker.title) m.bindTooltip(marker.title)
      m.on('click', () => onMarkerClick?.(marker))
      m.addTo(layerGroup)
    }
  }

  onMount(async () => {
    if (!container) return
    L = await import('leaflet')
    // @ts-expect-error Leaflet bundler quirk: drop the auto-detected icon path
    delete L.Icon.Default.prototype._getIconUrl
    L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl })
    const m = L.map(container).setView(center, zoom)
    L.tileLayer(TILE_LAYERS[tileLayer], { attribution: TILE_ATTRIBUTION }).addTo(m)
    m.on('click', (e: Leaflet.LeafletMouseEvent) => onMapClick?.(e.latlng.lat, e.latlng.lng))
    map = m
  })

  $effect(() => { renderMarkers($state.snapshot(markers) as MapMarker[]) })
  $effect(() => { map?.setView([center[0], center[1]], zoom) })

  onDestroy(() => {
    map?.remove()
    map = null
  })
</script>

<div bind:this={container} style={`height: ${height}`} class={['rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 z-0', className]}></div>
