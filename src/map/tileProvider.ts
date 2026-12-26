/** Swappable satellite source. Map code talks only to this shape. */
export interface TileProvider {
  id: string;
  attribution: string;
  maxNativeZoom: number;
  minZoom: number;
  placeholderMaxBytes: number;
  tileUrl(z: number, x: number, y: number): string;
}

export const esriWorldImagery: TileProvider = {
  id: "esri-world-imagery",
  attribution: "Esri · OSM",
  maxNativeZoom: 19,
  minZoom: 16,
  // Esri returns a ~2,521-byte "Map data not yet available" JPEG above native zoom.
  placeholderMaxBytes: 2800,
  tileUrl(z, x, y) {
    const zoom = Math.max(this.minZoom, Math.min(this.maxNativeZoom, Math.round(z)));
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  },
};

export const googleSatellite: TileProvider = {
  id: "google-satellite",
  attribution: "Google · OSM",
  maxNativeZoom: 22,
  minZoom: 16,
  placeholderMaxBytes: 1200,
  tileUrl(z, x, y) {
    const zoom = Math.max(this.minZoom, Math.min(this.maxNativeZoom, Math.round(z)));
    const s = Math.abs(x + y) % 4;
    return `https://mt${s}.google.com/vt/lyrs=s&x=${x}&y=${y}&z=${zoom}`;
  },
};

/** Active imagery provider. Google z20 hole view and z22 green view; Esri z19 is the per-tile fallback. */
export const satelliteProvider: TileProvider = googleSatellite;
export const fallbackProvider: TileProvider = esriWorldImagery;

export function isPlaceholderTile(bytes: number, provider: TileProvider = satelliteProvider): boolean {
  return bytes > 0 && bytes <= provider.placeholderMaxBytes;
}
