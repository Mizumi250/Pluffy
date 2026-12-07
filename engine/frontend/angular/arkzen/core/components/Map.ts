// ============================================================
// ARKZEN ENGINE — Map (Angular). Port of web-core Map (Leaflet).
//   <ark-map [center]="[14.5995, 120.9842]" [zoom]="13" [markers]="pins" (mapClick)="onClick($event)" />
// Leaflet is loaded on demand (dynamic import) when the first map mounts.
// Its stylesheet is a global style of the app (angular.json "styles") and
// the marker images are copied by angular.json "assets" to /leaflet/.
// Outputs: markerClick(marker), mapClick({ lat, lng }). getMap() gives the L.Map.
// ============================================================

import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, viewChild } from '@angular/core'
import type * as Leaflet from 'leaflet'
import { cx } from '../lib/cx'

// Exported for pages: import type { MapMarker } from '@/arkzen/core/components/Map'
export interface MapMarker {
  lat:    number
  lng:    number
  title?: string
  popup?: string
  color?: string
}

const TILE_LAYERS = {
  osm:       'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  terrain:   'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
}
const TILE_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

@Component({
  selector: 'ark-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #container [style.height]="height()" [class]="cls()"></div>`,
})
export class ArkMap {
  readonly center    = input.required<[number, number]>()
  readonly zoom      = input(13)
  readonly markers   = input<MapMarker[]>([])
  readonly height    = input('400px')
  readonly className = input('')
  readonly tileLayer = input<'osm' | 'satellite' | 'terrain'>('osm')
  readonly markerClick = output<MapMarker>()
  readonly mapClick    = output<{ lat: number; lng: number }>()

  protected readonly cls = computed(() => cx('rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 z-0', this.className()))
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container')
  private L: typeof Leaflet | null = null
  private map: Leaflet.Map | null = null
  private layerGroup: Leaflet.LayerGroup | null = null
  private alive = true
  private markReady: () => void = () => {}
  private readonly ready = new Promise<void>(res => { this.markReady = res })
  private mounted = false

  getMap(): Leaflet.Map | null { return this.map }

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.alive = false; this.map?.remove(); this.map = null })
    afterNextRender(async () => {
      const L = await import('leaflet')
      if (!this.alive) return
      this.L = L
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: '/leaflet/marker-icon-2x.png',
        iconUrl:       '/leaflet/marker-icon.png',
        shadowUrl:     '/leaflet/marker-shadow.png',
      })
      const m = L.map(this.container().nativeElement).setView(this.center(), this.zoom())
      L.tileLayer(TILE_LAYERS[this.tileLayer()], { attribution: TILE_ATTRIBUTION }).addTo(m)
      m.on('click', (e: Leaflet.LeafletMouseEvent) => this.mapClick.emit({ lat: e.latlng.lat, lng: e.latlng.lng }))
      this.map = m
      this.mounted = true
      this.markReady()
      this.renderMarkers(this.markers())
    })
    effect(() => {
      const list = this.markers()
      if (this.mounted) this.renderMarkers(list)
    })
    effect(() => {
      const c = this.center(), z = this.zoom()
      if (this.mounted) this.map?.setView([c[0], c[1]], z)
    })
  }

  private renderMarkers(list: MapMarker[]): void {
    const L = this.L, map = this.map
    if (!L || !map) return
    this.layerGroup?.clearLayers()
    this.layerGroup = this.layerGroup ?? L.layerGroup().addTo(map)
    for (const marker of list) {
      const m = L.marker([marker.lat, marker.lng])
      if (marker.popup) m.bindPopup(marker.popup)
      if (marker.title) m.bindTooltip(marker.title)
      m.on('click', () => this.markerClick.emit(marker))
      m.addTo(this.layerGroup)
    }
  }
}
