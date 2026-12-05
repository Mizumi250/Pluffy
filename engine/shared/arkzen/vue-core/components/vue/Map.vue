<!--
  ARKZEN ENGINE — Map (Vue). Port of web-core Map (Leaflet).
    <Map :center="[14.5995, 120.9842]" :zoom="13" :markers="pins" @map-click="(lat, lng) => ..." />
  Leaflet, its CSS and the marker images are bundled from the leaflet
  package (no CDN). Markers update when the prop changes; center/zoom too.
  Emits: marker-click (marker), map-click (lat, lng).
-->
<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, shallowRef } from 'vue'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png'
import iconUrl from 'leaflet/dist/images/marker-icon.png'
import shadowUrl from 'leaflet/dist/images/marker-shadow.png'

export interface MapMarker {
  lat:    number
  lng:    number
  title?: string
  popup?: string
  color?: string
}

const props = withDefaults(defineProps<{
  center:     [number, number]
  zoom?:      number
  markers?:   MapMarker[]
  height?:    string
  className?: string
  tileLayer?: 'osm' | 'satellite' | 'terrain'
}>(), { zoom: 13, markers: () => [], height: '400px', className: '', tileLayer: 'osm' })
const emit = defineEmits<{ (e: 'marker-click', m: MapMarker): void; (e: 'map-click', lat: number, lng: number): void }>()

const TILE_LAYERS = {
  osm:       'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  terrain:   'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
}
const TILE_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

const container = ref<HTMLDivElement | null>(null)
const map = shallowRef<Leaflet.Map | null>(null)
let L: typeof Leaflet | null = null
let layerGroup: Leaflet.LayerGroup | null = null

function renderMarkers(): void {
  if (!L || !map.value) return
  layerGroup?.clearLayers()
  layerGroup = layerGroup ?? L.layerGroup().addTo(map.value)
  for (const marker of props.markers) {
    const m = L.marker([marker.lat, marker.lng])
    if (marker.popup) m.bindPopup(marker.popup)
    if (marker.title) m.bindTooltip(marker.title)
    m.on('click', () => emit('marker-click', marker))
    m.addTo(layerGroup)
  }
}

onMounted(async () => {
  if (!container.value) return
  L = await import('leaflet')
  // @ts-expect-error Leaflet bundler quirk: drop the auto-detected icon path
  delete L.Icon.Default.prototype._getIconUrl
  L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl })
  const m = L.map(container.value).setView(props.center, props.zoom)
  L.tileLayer(TILE_LAYERS[props.tileLayer], { attribution: TILE_ATTRIBUTION }).addTo(m)
  m.on('click', (e: Leaflet.LeafletMouseEvent) => emit('map-click', e.latlng.lat, e.latlng.lng))
  map.value = m
  renderMarkers()
})

watch(() => props.markers, renderMarkers, { deep: true })
watch(() => [props.center[0], props.center[1], props.zoom], () => {
  map.value?.setView(props.center, props.zoom)
})

onBeforeUnmount(() => {
  map.value?.remove()
  map.value = null
})

defineExpose({ map })
</script>

<template>
  <div ref="container" :style="{ height }" :class="['rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 z-0', className]" />
</template>
