/**
 * Official-Style Satellite Map Location Picker Modal
 * Features:
 *  - Smooth bottom-to-top animated entrance & exit matching Add New Member modal
 *  - Outward-extending top notch housing a downward ChevronDown close button
 *  - Real Esri World Imagery Satellite tiles + place labels (no side borders)
 *  - Solid black location pin with white inner border (no circular orange design)
 *  - Draggable & two-finger pinch-to-zoom on both Web (Leaflet) and Native (Mercator tile grid)
 *  - Solid Black "Confirm Location" button
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, LocateFixed, MapPin, Minus, Plus, Search, X } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import {
  findCityExact,
  PlaceSuggestion,
  reverseGeocodeNominatim,
  searchPlacesNominatim,
  suggestLocalPlaces,
} from '../utils/indiaAddressLookup';

const TILE_SIZE = 256;

export interface MapLocationResult {
  addressLine: string;
  landmark?: string;
  city?: string;
  state?: string;
  pincode?: string;
  lat: number;
  lon: number;
}

function latLonToTileFloat(lat: number, lon: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

function tileFloatToLatLon(x: number, y: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const lon = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lat, lon };
}

export const AddressMapPickerModal: React.FC<{
  visible: boolean;
  isDark: boolean;
  mode: 'address' | 'landmark';
  cityHint?: string;
  initialQuery?: string;
  onClose: () => void;
  onConfirm: (loc: MapLocationResult) => void;
}> = ({ visible, isDark, mode, cityHint, initialQuery = '', onClose, onConfirm }) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [rendered, setRendered] = useState(visible);
  const [searchText, setSearchText] = useState(initialQuery);
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [locating, setLocating] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(16);
  const [pinchScale, setPinchScale] = useState(1);

  // Add New Member Modal style bottom-to-top animations
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const sheetTranslateY = useRef(new Animated.Value(750)).current;

  const defaultCity = useMemo(
    () => findCityExact(cityHint || '') || findCityExact('Bengaluru')!,
    [cityHint]
  );
  const [pinLat, setPinLat] = useState<number>(defaultCity.lat);
  const [pinLon, setPinLon] = useState<number>(defaultCity.lon);
  const [panOffset, setPanOffset] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [selectedPlace, setSelectedPlace] = useState<PlaceSuggestion>({
    id: 'init',
    title: defaultCity.areas[0] || defaultCity.city,
    subtitle: `${defaultCity.city}, ${defaultCity.state} ${defaultCity.pincode}`,
    addressLine:
      initialQuery.trim() ||
      `${defaultCity.areas[0]}, ${defaultCity.city}, ${defaultCity.state} ${defaultCity.pincode}`,
    landmark: defaultCity.areas[0] ? `Near ${defaultCity.areas[0]}` : '',
    city: defaultCity.city,
    state: defaultCity.state,
    pincode: defaultCity.pincode,
    lat: defaultCity.lat,
    lon: defaultCity.lon,
  });

  const pinRef = useRef({ lat: pinLat, lon: pinLon, zoom: zoomLevel });
  pinRef.current = { lat: pinLat, lon: pinLon, zoom: zoomLevel };
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(zoomLevel);

  useEffect(() => {
    if (visible) {
      const baseCity = findCityExact(cityHint || '') || findCityExact('Bengaluru')!;
      setSearchText(initialQuery);
      setSearchFocused(false);
      setZoomLevel(16);
      setPinchScale(1);
      setPinLat(baseCity.lat);
      setPinLon(baseCity.lon);
      setPanOffset({ dx: 0, dy: 0 });
      setSuggestions(suggestLocalPlaces(initialQuery, cityHint));
      setSelectedPlace({
        id: 'init',
        title: baseCity.areas[0] || baseCity.city,
        subtitle: `${baseCity.city}, ${baseCity.state} ${baseCity.pincode}`,
        addressLine:
          initialQuery.trim() ||
          `${baseCity.areas[0]}, ${baseCity.city}, ${baseCity.state} ${baseCity.pincode}`,
        landmark: baseCity.areas[0] ? `Near ${baseCity.areas[0]}` : '',
        city: baseCity.city,
        state: baseCity.state,
        pincode: baseCity.pincode,
        lat: baseCity.lat,
        lon: baseCity.lon,
      });

      backdropAnim.setValue(0);
      sheetTranslateY.setValue(750);
      setRendered(true);
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 1, duration: 230, useNativeDriver: true }),
        Animated.spring(sheetTranslateY, { toValue: 0, damping: 24, stiffness: 220, useNativeDriver: true }),
      ]).start();
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(backdropAnim, { toValue: 0, duration: 190, useNativeDriver: true }),
        Animated.timing(sheetTranslateY, { toValue: 750, duration: 210, useNativeDriver: true }),
      ]).start(() => setRendered(false));
    }
  }, [visible, cityHint, initialQuery]);

  const animateClose = () => {
    Animated.parallel([
      Animated.timing(backdropAnim, { toValue: 0, duration: 190, useNativeDriver: true }),
      Animated.timing(sheetTranslateY, { toValue: 750, duration: 210, useNativeDriver: true }),
    ]).start(() => {
      setRendered(false);
      onClose();
    });
  };

  // Fast debounced live Pan-India search via Nominatim + offline fallback
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(async () => {
      setLoadingSearch(true);
      try {
        const res = await searchPlacesNominatim(searchText, cityHint);
        setSuggestions(res);
      } finally {
        setLoadingSearch(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchText, cityHint, visible]);

  // Listen to Web Leaflet iframe pan/zoom/click/drag messages
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof window === 'undefined') return;
    const handler = async (ev: MessageEvent) => {
      if (
        ev?.data?.type === 'GYMDECK_MAP_PIN' &&
        typeof ev.data.lat === 'number' &&
        typeof ev.data.lon === 'number'
      ) {
        const nextLat = ev.data.lat;
        const nextLon = ev.data.lon;
        setPinLat(nextLat);
        setPinLon(nextLon);
        if (typeof ev.data.zoom === 'number') setZoomLevel(ev.data.zoom);
        const rev = await reverseGeocodeNominatim(nextLat, nextLon);
        if (rev) {
          setSelectedPlace(rev);
        } else {
          setSelectedPlace((prev) => ({
            ...prev,
            lat: nextLat,
            lon: nextLon,
            title: `Pinned Location (${nextLat.toFixed(4)}, ${nextLon.toFixed(4)})`,
          }));
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [visible]);

  // Native PanResponder supporting single-finger drag AND smooth two-finger pinch-to-zoom
  const nativePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => Platform.OS !== 'web',
        onMoveShouldSetPanResponder: () => Platform.OS !== 'web',
        onPanResponderGrant: (evt) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            pinchStartDistRef.current = Math.hypot(dx, dy);
            pinchStartZoomRef.current = pinRef.current.zoom;
          } else {
            pinchStartDistRef.current = null;
          }
        },
        onPanResponderMove: (evt, gesture) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            const dist = Math.hypot(dx, dy);
            if (!pinchStartDistRef.current) {
              pinchStartDistRef.current = dist;
              pinchStartZoomRef.current = pinRef.current.zoom;
            }
            const ratio = Math.max(0.5, Math.min(2.5, dist / Math.max(pinchStartDistRef.current, 1)));
            setPinchScale(ratio);
            const deltaZ = Math.round(Math.log2(ratio));
            const nextZ = Math.max(5, Math.min(18, pinchStartZoomRef.current + deltaZ));
            if (nextZ !== pinRef.current.zoom) {
              setZoomLevel(nextZ);
            }
          } else {
            setPanOffset({ dx: gesture.dx, dy: gesture.dy });
          }
        },
        onPanResponderRelease: async (_evt, gesture) => {
          pinchStartDistRef.current = null;
          setPinchScale(1);
          if (Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3) {
            const { lat, lon, zoom } = pinRef.current;
            const tf = latLonToTileFloat(lat, lon, zoom);
            const nextX = tf.x - gesture.dx / TILE_SIZE;
            const nextY = tf.y - gesture.dy / TILE_SIZE;
            const next = tileFloatToLatLon(nextX, nextY, zoom);
            setPanOffset({ dx: 0, dy: 0 });
            setPinLat(next.lat);
            setPinLon(next.lon);
            const rev = await reverseGeocodeNominatim(next.lat, next.lon);
            if (rev) setSelectedPlace(rev);
          } else {
            setPanOffset({ dx: 0, dy: 0 });
          }
        },
      }),
    []
  );

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              const { latitude, longitude } = pos.coords;
              setPinLat(latitude);
              setPinLon(longitude);
              const rev = await reverseGeocodeNominatim(latitude, longitude);
              if (rev) setSelectedPlace(rev);
              resolve();
            },
            () => resolve(),
            { timeout: 5000 }
          );
        });
      } else {
        const cityEntry = findCityExact(cityHint || '') || defaultCity;
        setPinLat(cityEntry.lat);
        setPinLon(cityEntry.lon);
        const rev = await reverseGeocodeNominatim(cityEntry.lat, cityEntry.lon);
        if (rev) setSelectedPlace(rev);
      }
    } finally {
      setLocating(false);
    }
  };

  const handleSelectSuggestion = (item: PlaceSuggestion) => {
    setPinLat(item.lat);
    setPinLon(item.lon);
    setSelectedPlace(item);
    setSearchText(mode === 'landmark' ? item.landmark || item.title : item.title);
    setSearchFocused(false);
  };

  // Native 3x3 Mercator tile grid (Esri World Imagery Satellite)
  const nativeTileGrid = useMemo(() => {
    if (Platform.OS === 'web') return null;
    const tf = latLonToTileFloat(pinLat, pinLon, zoomLevel);
    const centerTileX = Math.floor(tf.x);
    const centerTileY = Math.floor(tf.y);
    const fracX = tf.x - centerTileX;
    const fracY = tf.y - centerTileY;
    const maxTile = Math.pow(2, zoomLevel);
    const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
    const vpWidth = windowWidth;
    const vpHeight = 380;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = ((centerTileX + dx) % maxTile + maxTile) % maxTile;
        const ty = centerTileY + dy;
        if (ty < 0 || ty >= maxTile) continue;
        tiles.push({
          key: `${zoomLevel}-${tx}-${ty}`,
          url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoomLevel}/${ty}/${tx}`,
          left: vpWidth / 2 - fracX * TILE_SIZE + dx * TILE_SIZE + panOffset.dx,
          top: vpHeight / 2 - fracY * TILE_SIZE + dy * TILE_SIZE + panOffset.dy,
        });
      }
    }
    return tiles;
  }, [pinLat, pinLon, zoomLevel, panOffset, windowWidth]);

  // Web Leaflet HTML: Satellite tiles + place labels, solid black pin with white border, pinch/drag/scroll zoom
  const leafletHtml = useMemo(() => {
    if (Platform.OS !== 'web') return '';
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=5.0,user-scalable=yes" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#map{margin:0;padding:0;width:100%;height:100%;font-family:system-ui,sans-serif;}
  .leaflet-control-attribution{font-size:9px !important;opacity:0.65;}
  .gd-pin-black{width:30px;height:30px;border-radius:50% 50% 50% 0;background:#000000;transform:rotate(-45deg);border:3px solid #FFFFFF;box-shadow:0 6px 14px rgba(0,0,0,0.48);}
  .gd-pin-black::after{content:'';width:10px;height:10px;background:#FFFFFF;border-radius:50%;position:absolute;top:7px;left:7px;}
</style>
</head>
<body>
<div id="map"></div>
<script>
  var map = L.map('map', {
    zoomControl: false,
    dragging: true,
    touchZoom: true,
    scrollWheelZoom: true,
    doubleClickZoom: true,
    boxZoom: true
  }).setView([${pinLat}, ${pinLon}], ${zoomLevel});
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);
  L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, opacity: 0.92 }).addTo(map);
  var icon = L.divIcon({ className: '', html: '<div class="gd-pin-black"></div>', iconSize: [30, 30], iconAnchor: [15, 30] });
  var marker = L.marker([${pinLat}, ${pinLon}], { icon: icon, draggable: true }).addTo(map);
  function emit(ll){ window.parent.postMessage({ type: 'GYMDECK_MAP_PIN', lat: ll.lat, lon: ll.lng, zoom: map.getZoom() }, '*'); }
  map.on('click', function(e){ marker.setLatLng(e.latlng); emit(e.latlng); });
  marker.on('dragend', function(){ emit(marker.getLatLng()); });
</script>
</body>
</html>`;
  }, [pinLat, pinLon, zoomLevel]);

  if (!rendered) return null;

  const surface = isDark ? '#0F172A' : '#FFFFFF';
  const ink = isDark ? '#F8FAFC' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const border = isDark ? '#334155' : '#E2E8F0';
  const WebIframe: any = 'iframe';

  return (
    <Modal visible={rendered} transparent animationType="none" onRequestClose={animateClose}>
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { opacity: backdropAnim, backgroundColor: 'rgba(15,23,42,0.56)' },
          ]}
        >
          <TouchableWithoutFeedback onPress={animateClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        <Animated.View style={[styles.modalOuter, { transform: [{ translateY: sheetTranslateY }] }]}>
          {/* Outward-Extended Top Notch Containing Downward Chevron (v) */}
          <View style={styles.outwardNotchWrap}>
            <Svg width={96} height={30} viewBox="0 0 96 30" style={styles.notchSvg}>
              <Path
                d="M 0,30 C 18,30 22,2 48,2 C 74,2 78,30 96,30 Z"
                fill={surface}
                stroke={border}
                strokeWidth={1.2}
              />
            </Svg>
            <TouchableOpacity
              onPress={animateClose}
              activeOpacity={0.8}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close Map"
              style={styles.notchCloseBtn}
            >
              <ChevronDown size={20} color={ink} strokeWidth={2.7} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.sheet,
              {
                backgroundColor: surface,
                borderTopColor: border,
                paddingBottom: Math.max(insets.bottom, 18),
              },
            ]}
          >
            {/* Full-Bleed Borderless Satellite Map */}
            <View style={[styles.mapStage, { backgroundColor: '#1E293B' }]}>
              {Platform.OS === 'web' ? (
                <WebIframe
                  srcDoc={leafletHtml}
                  style={{ width: '100%', height: '100%', border: 'none' }}
                  title="GymDeck Satellite Map"
                />
              ) : (
                <View
                  style={[StyleSheet.absoluteFill, { transform: [{ scale: pinchScale }] }]}
                  {...nativePanResponder.panHandlers}
                >
                  {nativeTileGrid?.map((t) => (
                    <Image
                      key={t.key}
                      source={{ uri: t.url }}
                      style={{
                        position: 'absolute',
                        left: t.left,
                        top: t.top,
                        width: TILE_SIZE,
                        height: TILE_SIZE,
                      }}
                      resizeMode="cover"
                    />
                  ))}
                  {/* Solid Black Location Pin with Crisp White Inner Border */}
                  <View pointerEvents="none" style={styles.nativeCenterPinWrap}>
                    <View style={styles.nativeBlackPin}>
                      <View style={styles.nativeBlackPinInner} />
                    </View>
                  </View>
                </View>
              )}

              {/* Floating Google-Maps Search Pill */}
              <View style={styles.floatingSearchWrap}>
                <View style={[styles.searchPill, { backgroundColor: surface, borderColor: border }]}>
                  <Search size={17} color={muted} />
                  <TextInput
                    value={searchText}
                    onFocus={() => setSearchFocused(true)}
                    onChangeText={(t) => {
                      setSearchText(t);
                      setSearchFocused(true);
                    }}
                    placeholder={
                      mode === 'landmark'
                        ? 'Search landmark, metro, mall...'
                        : 'Search street, area, city or PIN...'
                    }
                    placeholderTextColor={muted}
                    style={{ flex: 1, fontSize: 13.5, fontWeight: '600', color: ink, paddingVertical: 10 }}
                  />
                  {loadingSearch ? (
                    <ActivityIndicator size="small" color={ink} />
                  ) : searchText ? (
                    <TouchableOpacity
                      onPress={() => {
                        setSearchText('');
                        setSearchFocused(true);
                      }}
                    >
                      <X size={16} color={muted} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {searchFocused && suggestions.length > 0 ? (
                  <View style={[styles.floatingSuggestCard, { backgroundColor: surface, borderColor: border }]}>
                    <ScrollView style={{ maxHeight: 195 }} keyboardShouldPersistTaps="handled">
                      {suggestions.map((item, idx) => (
                        <TouchableOpacity
                          key={item.id}
                          onPress={() => handleSelectSuggestion(item)}
                          activeOpacity={0.78}
                          style={[
                            styles.suggestRow,
                            idx < suggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: border },
                          ]}
                        >
                          <MapPin size={15} color={ink} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: ink }} numberOfLines={1}>
                              {item.title}
                            </Text>
                            <Text style={{ fontSize: 11, color: muted }} numberOfLines={1}>
                              {item.subtitle}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
              </View>

              {/* Right-Side Floating Zoom + / - & Current Location FAB */}
              <View style={styles.mapControlsCol}>
                <View style={[styles.zoomCluster, { backgroundColor: surface, borderColor: border }]}>
                  <TouchableOpacity
                    onPress={() => setZoomLevel((z) => Math.min(18, z + 1))}
                    style={[styles.zoomBtn, { borderBottomWidth: 1, borderBottomColor: border }]}
                  >
                    <Plus size={16} color={ink} strokeWidth={2.4} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setZoomLevel((z) => Math.max(5, z - 1))}
                    style={styles.zoomBtn}
                  >
                    <Minus size={16} color={ink} strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={handleUseCurrentLocation}
                  disabled={locating}
                  activeOpacity={0.85}
                  style={[styles.locateFab, { backgroundColor: surface, borderColor: border }]}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color={ink} />
                  ) : (
                    <LocateFixed size={19} color={ink} strokeWidth={2.3} />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Bottom Address Confirmation Sheet + Solid Black Confirm Button */}
            <View style={[styles.bottomConfirmSheet, { borderTopColor: border }]}>
              <View style={styles.addressPreviewRow}>
                <MapPin size={20} color={ink} strokeWidth={2.4} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '900', color: ink }} numberOfLines={1}>
                    {mode === 'landmark'
                      ? selectedPlace.landmark || selectedPlace.title
                      : selectedPlace.title}
                  </Text>
                  <Text style={{ fontSize: 12.5, lineHeight: 17, color: muted }} numberOfLines={2}>
                    {selectedPlace.addressLine}
                  </Text>
                  {selectedPlace.city || selectedPlace.pincode ? (
                    <Text style={{ fontSize: 11, fontWeight: '700', color: muted, marginTop: 2 }}>
                      {[selectedPlace.city, selectedPlace.state, selectedPlace.pincode]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  ) : null}
                </View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  onConfirm({
                    addressLine: selectedPlace.addressLine,
                    landmark: selectedPlace.landmark,
                    city: selectedPlace.city,
                    state: selectedPlace.state,
                    pincode: selectedPlace.pincode,
                    lat: pinLat,
                    lon: pinLon,
                  });
                  animateClose();
                }}
                activeOpacity={0.88}
                style={styles.confirmBtnBlack}
              >
                <Text style={{ fontSize: 14.5, fontWeight: '900', color: '#FFFFFF' }}>
                  Confirm Location
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalOuter: {
    width: '100%',
    maxHeight: '92%',
    alignItems: 'center',
  },
  outwardNotchWrap: {
    width: 96,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -1.5,
    zIndex: 30,
  },
  notchSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  notchCloseBtn: {
    width: 34,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    overflow: 'hidden',
  },
  mapStage: {
    height: 380,
    position: 'relative',
    overflow: 'hidden',
  },
  nativeCenterPinWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -16,
    marginTop: -32,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeBlackPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderBottomLeftRadius: 2,
    backgroundColor: '#000000',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    transform: [{ rotate: '-45deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  nativeBlackPinInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#FFFFFF',
  },
  floatingSearchWrap: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    zIndex: 25,
    gap: 6,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 46,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  floatingSuggestCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  mapControlsCol: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    zIndex: 20,
    gap: 10,
    alignItems: 'center',
  },
  zoomCluster: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  zoomBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locateFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  bottomConfirmSheet: {
    paddingHorizontal: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    gap: 14,
  },
  addressPreviewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  confirmBtnBlack: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
