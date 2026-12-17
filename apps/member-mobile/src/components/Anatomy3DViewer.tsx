import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  type ImageSourcePropType,
  StyleSheet,
  View,
} from 'react-native';
import { WebView as RNWebView } from 'react-native-webview';
import { Config } from '../config';
import {
  ANATOMY_MESH_CATALOG,
  type AnatomyMeshInfo,
} from '../assets/anatomyMeshMap';
import type { TrackerMuscleId } from './BodyTrackerHero';

const WebView = RNWebView as unknown as React.ComponentType<any>;
const VIEWER_REVISION = 4;

interface Anatomy3DViewerProps {
  mode: 'tracker' | 'focus';
  selectedMuscle: TrackerMuscleId;
  selectedGroup?: string | null;
  selectedBaseLabel?: string | null;
  width: number;
  height: number;
  fallbackImage: ImageSourcePropType;
  onSelectMuscle?: (muscle: TrackerMuscleId, detail?: AnatomyMeshInfo) => void;
  onInteractionChange?: (active: boolean) => void;
}

function buildViewerHtml(
  modelUrl: string,
  initialMode: 'tracker' | 'focus',
  initialMuscle: TrackerMuscleId,
  initialGroup: string | null,
  initialBaseLabel: string | null,
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: transparent;
      touch-action: none;
      -webkit-user-select: none;
      user-select: none;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      outline: none;
    }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
        "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const MESH_CATALOG = ${JSON.stringify(ANATOMY_MESH_CATALOG)};
    const MODEL_URL = ${JSON.stringify(modelUrl)};

    let currentMode = ${JSON.stringify(initialMode)};
    let currentMuscle = ${JSON.stringify(initialMuscle)};
    let selectedGroup = ${JSON.stringify(initialGroup)};
    let selectedBaseLabel = ${JSON.stringify(initialBaseLabel)};
    let rootGroup = null;
    const meshEntries = [];

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      34,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.02,
      30
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 2, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    document.body.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.045);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.35;
    roomEnv.dispose();
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xfaf5ee, 0xa8978a, 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffeedd, 2.25);
    keyLight.position.set(-1.6, 4.5, 2.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe5eff9, 0.95);
    fillLight.position.set(2.8, 2.0, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffeee2, 1.35);
    rimLight.position.set(1.2, 2.8, -2.8);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 0.95;
    controls.maxDistance = 4.2;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.85;
    controls.minPolarAngle = Math.PI * 0.08;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.autoRotate = false;

    const stoneMuscleColor = new THREE.Color(0xc2b9b2);
    const stoneTendonColor = new THREE.Color(0xd7d0ca);
    const highlightPrimaryColor = new THREE.Color(0xee6535);
    const highlightPrimaryEmissive = new THREE.Color(0x4f1805);
    const highlightSecondaryColor = new THREE.Color(0xe48f6c);
    const highlightSecondaryEmissive = new THREE.Color(0x280c03);
    const zeroEmissive = new THREE.Color(0x000000);

    let camTween = null;

    function getCameraPreset(mode, muscle, group) {
      if (mode === 'tracker') {
        return {
          target: new THREE.Vector3(0.0, 1.08, 0.02),
          pos: new THREE.Vector3(0.32, 1.16, 2.75)
        };
      }
      if (group) {
        switch (group) {
          case 'Chest':
            return { target: new THREE.Vector3(0.03, 1.48, 0.02), pos: new THREE.Vector3(0.24, 1.52, 1.50) };
          case 'Abdominals':
          case 'Obliques':
            return { target: new THREE.Vector3(0.0, 1.25, 0.02), pos: new THREE.Vector3(0.28, 1.28, 1.72) };
          case 'Shoulders':
          case 'Biceps':
          case 'Forearms':
            return { target: new THREE.Vector3(0.0, 1.40, 0.02), pos: new THREE.Vector3(0.34, 1.44, 1.72) };
          case 'Triceps':
            return { target: new THREE.Vector3(0.0, 1.38, -0.02), pos: new THREE.Vector3(-0.36, 1.42, -1.72) };
          case 'Back':
            return { target: new THREE.Vector3(0.0, 1.32, -0.02), pos: new THREE.Vector3(-0.30, 1.38, -1.78) };
          case 'Quadriceps':
          case 'Adductors':
          case 'Lower Leg':
            return { target: new THREE.Vector3(0.0, 0.62, 0.02), pos: new THREE.Vector3(0.30, 0.72, 2.15) };
          case 'Glutes':
          case 'Hamstrings':
            return { target: new THREE.Vector3(0.0, 0.74, -0.02), pos: new THREE.Vector3(-0.32, 0.82, -2.08) };
        }
      }
      switch (muscle) {
        case 'Chest':
          return {
            target: new THREE.Vector3(0.03, 1.48, 0.02),
            pos: new THREE.Vector3(0.24, 1.52, 1.50)
          };
        case 'Torso':
          return {
            target: new THREE.Vector3(0.0, 1.25, 0.02),
            pos: new THREE.Vector3(0.26, 1.28, 1.70)
          };
        case 'Legs':
          return {
            target: new THREE.Vector3(0.0, 0.62, 0.0),
            pos: new THREE.Vector3(0.30, 0.72, 2.15)
          };
        case 'Back':
          return {
            target: new THREE.Vector3(0.0, 1.30, -0.02),
            pos: new THREE.Vector3(-0.30, 1.36, -1.78)
          };
        case 'Scapula':
          return {
            target: new THREE.Vector3(0.0, 1.50, -0.02),
            pos: new THREE.Vector3(-0.28, 1.54, -1.56)
          };
      }
    }

    function applyVisualState(mode, muscle, immediate = false, moveCamera = true) {
      currentMode = mode;
      currentMuscle = muscle;

      if (rootGroup) {
        for (const entry of meshEntries) {
          const {
            material,
            origColor,
            origEmissive,
            origEmissiveIntensity,
            isMuscle,
            trackerGroup,
            groupName,
            baseLabel,
          } = entry;

          const isSpecificActive = Boolean(selectedGroup && selectedBaseLabel);
          const isExactSubPart = isSpecificActive && baseLabel === selectedBaseLabel;
          const isSameGroup = isSpecificActive && groupName === selectedGroup;

          if (mode === 'tracker') {
            if (isExactSubPart) {
              material.color.copy(highlightPrimaryColor);
              material.emissive.copy(highlightPrimaryEmissive);
              material.emissiveIntensity = 0.28;
            } else if (isSameGroup) {
              material.color.copy(highlightSecondaryColor);
              material.emissive.copy(highlightSecondaryEmissive);
              material.emissiveIntensity = 0.14;
            } else {
              material.color.copy(origColor);
              material.emissive.copy(origEmissive);
              material.emissiveIntensity = origEmissiveIntensity;
            }
          } else {
            // Focus Mode: completely separate groups (e.g. Abs vs Obliques)
            if (isSpecificActive) {
              if (isExactSubPart) {
                material.color.copy(highlightPrimaryColor);
                material.emissive.copy(highlightPrimaryEmissive);
                material.emissiveIntensity = 0.30;
              } else if (isSameGroup) {
                material.color.copy(highlightSecondaryColor);
                material.emissive.copy(highlightSecondaryEmissive);
                material.emissiveIntensity = 0.14;
              } else {
                material.color.copy(isMuscle ? stoneMuscleColor : stoneTendonColor);
                material.emissive.copy(zeroEmissive);
                material.emissiveIntensity = 0;
              }
            } else {
              // Default card fallback never bundles Abs + Obliques together
              const defaultGroupMap = {
                Chest: 'Chest',
                Torso: 'Abdominals',
                Legs: 'Quadriceps',
                Back: 'Back',
                Scapula: 'Shoulders',
              };
              const fallbackGroup = defaultGroupMap[muscle] || muscle;
              const isCardMatch = groupName === fallbackGroup;
              if (isCardMatch) {
                material.color.copy(highlightPrimaryColor);
                material.emissive.copy(highlightPrimaryEmissive);
                material.emissiveIntensity = 0.28;
              } else {
                material.color.copy(isMuscle ? stoneMuscleColor : stoneTendonColor);
                material.emissive.copy(zeroEmissive);
                material.emissiveIntensity = 0;
              }
            }
          }
        }
      }

      if (moveCamera) {
        const preset = getCameraPreset(mode, muscle, selectedGroup);
        if (immediate) {
          camTween = null;
          controls.target.copy(preset.target);
          camera.position.copy(preset.pos);
          controls.update();
        } else {
          camTween = {
            start: performance.now(),
            duration: 420,
            fromTarget: controls.target.clone(),
            toTarget: preset.target,
            fromPos: camera.position.clone(),
            toPos: preset.pos
          };
        }
      }
    }

    window.__setAnatomyState = function(mode, muscle, group, baseLabel, moveCamera) {
      selectedGroup = group || null;
      selectedBaseLabel = baseLabel || null;
      applyVisualState(mode, muscle, false, moveCamera);
    };

    function splitObliqueMesh(obj) {
      const geom = obj.geometry;
      const pos = geom.attributes && geom.attributes.position;
      const index = geom.index;
      if (!index || !pos) return null;
      obj.updateMatrixWorld(true);
      const vA = new THREE.Vector3();
      const vB = new THREE.Vector3();
      const vC = new THREE.Vector3();
      const absIdx = [];
      const oblIdx = [];
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i);
        const b = index.getX(i + 1);
        const c = index.getX(i + 2);
        vA.fromBufferAttribute(pos, a).applyMatrix4(obj.matrixWorld);
        vB.fromBufferAttribute(pos, b).applyMatrix4(obj.matrixWorld);
        vC.fromBufferAttribute(pos, c).applyMatrix4(obj.matrixWorld);
        const cx = (vA.x + vB.x + vC.x) / 3;
        const cy = (vA.y + vB.y + vC.y) / 3;
        const cz = (vA.z + vB.z + vC.z) / 3;
        // Linea semilunaris boundary separating 6-pack rectus sheath from lateral obliques
        const splitX = cy < 1.15
          ? 0.062 + Math.max(0, cy - 1.00) * 0.08
          : 0.074 + Math.max(0, cy - 1.15) * 0.085;
        if (Math.abs(cx) < splitX && cz > 0.065) {
          absIdx.push(a, b, c);
        } else {
          oblIdx.push(a, b, c);
        }
      }
      const absGeom = geom.clone();
      absGeom.setIndex(absIdx);
      const oblGeom = geom.clone();
      oblGeom.setIndex(oblIdx);
      return { absGeom, oblGeom };
    }

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      MODEL_URL,
      (gltf) => {
        rootGroup = gltf.scene;
        const maxAniso = renderer.capabilities.getMaxAnisotropy();
        const obliquesToSplit = [];

        rootGroup.traverse((obj) => {
          if (!obj.isMesh) return;

          let meshInfo = null;
          let resolvedName = null;
          let cur = obj;
          while (cur) {
            if (cur.name) {
              if (!resolvedName) resolvedName = cur.name;
              if (MESH_CATALOG[cur.name]) {
                meshInfo = MESH_CATALOG[cur.name];
                resolvedName = cur.name;
                break;
              }
            }
            cur = cur.parent;
          }

          const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (!origMat) return;
          const mat = origMat.clone();
          const isMuscle = /muscle/i.test(mat.name || '');

          if (isMuscle && mat.color) {
            mat.color.multiply(new THREE.Color().setRGB(1.06, 0.88, 0.86));
          }

          for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
            if (mat[texKey]) mat[texKey].anisotropy = maxAniso;
          }

          obj.material = mat;
          obj.userData.meshInfo = meshInfo;
          obj.userData.resolvedName = resolvedName;

          if (meshInfo && meshInfo.group === 'Obliques') {
            obliquesToSplit.push({ obj, mat, isMuscle, meshInfo, resolvedName });
          } else {
            meshEntries.push({
              mesh: obj,
              material: mat,
              origColor: mat.color ? mat.color.clone() : new THREE.Color(0xc24f34),
              origEmissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0),
              origEmissiveIntensity: mat.emissiveIntensity ?? 1,
              isMuscle,
              trackerGroup: meshInfo ? meshInfo.trackerId : null,
              groupName: meshInfo ? meshInfo.group : null,
              baseLabel: meshInfo ? (meshInfo.baseLabel || meshInfo.label) : null,
              meshName: resolvedName
            });
          }
        });

        for (const item of obliquesToSplit) {
          const split = splitObliqueMesh(item.obj);
          if (!split) {
            meshEntries.push({
              mesh: item.obj,
              material: item.mat,
              origColor: item.mat.color ? item.mat.color.clone() : new THREE.Color(0xc24f34),
              origEmissive: item.mat.emissive ? item.mat.emissive.clone() : new THREE.Color(0),
              origEmissiveIntensity: item.mat.emissiveIntensity ?? 1,
              isMuscle: item.isMuscle,
              trackerGroup: item.meshInfo.trackerId,
              groupName: item.meshInfo.group,
              baseLabel: item.meshInfo.baseLabel || item.meshInfo.label,
              meshName: item.resolvedName
            });
            continue;
          }

          // Keep lateral flank as Obliques
          item.obj.geometry = split.oblGeom;
          meshEntries.push({
            mesh: item.obj,
            material: item.mat,
            origColor: item.mat.color ? item.mat.color.clone() : new THREE.Color(0xc24f34),
            origEmissive: item.mat.emissive ? item.mat.emissive.clone() : new THREE.Color(0),
            origEmissiveIntensity: item.mat.emissiveIntensity ?? 1,
            isMuscle: item.isMuscle,
            trackerGroup: 'Torso',
            groupName: 'Obliques',
            baseLabel: 'External abdominal oblique muscle',
            meshName: item.resolvedName
          });

          // Separate anterior 6-pack rectus sheath as Abdominals
          const absMat = item.mat.clone();
          const absMesh = new THREE.Mesh(split.absGeom, absMat);
          absMesh.position.copy(item.obj.position);
          absMesh.rotation.copy(item.obj.rotation);
          absMesh.scale.copy(item.obj.scale);
          const sideLabel = item.resolvedName && item.resolvedName.includes('righ')
            ? 'Rectus abdominis muscle (Right)'
            : 'Rectus abdominis muscle (Left)';
          absMesh.userData.meshInfo = {
            group: 'Abdominals',
            label: sideLabel,
            baseLabel: 'Rectus abdominis muscle',
            trackerId: 'Torso'
          };
          absMesh.userData.resolvedName = item.resolvedName + '-abs-front';
          item.obj.parent.add(absMesh);

          meshEntries.push({
            mesh: absMesh,
            material: absMat,
            origColor: absMat.color ? absMat.color.clone() : new THREE.Color(0xc24f34),
            origEmissive: absMat.emissive ? absMat.emissive.clone() : new THREE.Color(0),
            origEmissiveIntensity: absMat.emissiveIntensity ?? 1,
            isMuscle: item.isMuscle,
            trackerGroup: 'Torso',
            groupName: 'Abdominals',
            baseLabel: 'Rectus abdominis muscle',
            meshName: absMesh.userData.resolvedName
          });
        }

        scene.add(rootGroup);
        applyVisualState(currentMode, currentMuscle, true, true);

        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
        }
      },
      undefined,
      (err) => {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'error', message: String(err && err.message ? err.message : err) })
          );
        }
      }
    );

    // Smart raycasting across all angles:
    // stops on head/bone occlusion, skips thin superficial tendon bands if a muscle is immediately behind
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    function postInteraction(active) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'interaction', active }));
      }
    }

    renderer.domElement.addEventListener('pointerdown', (e) => {
      camTween = null;
      downX = e.clientX;
      downY = e.clientY;
      postInteraction(true);
    });

    renderer.domElement.addEventListener('pointercancel', () => {
      postInteraction(false);
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      postInteraction(false);
      if (!rootGroup) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      if (hits.length === 0) return;

      const firstDist = hits[0].distance;
      let pickedHit = null;
      for (const hit of hits) {
        const info = hit.object.userData && hit.object.userData.meshInfo;
        const rName = hit.object.userData && hit.object.userData.resolvedName;
        if (info) {
          pickedHit = { info, rName };
          break;
        }
        // Stop on solid skull/head so face taps never pick back muscles behind the head
        if (rName === 'context-surface-head' || rName === 'context-atlas-c1') {
          break;
        }
        // Skip thin superficial fascia/sternum only within 3cm
        if (hit.distance - firstDist > 0.03) {
          break;
        }
      }

      if (pickedHit) {
        const { info } = pickedHit;
        selectedGroup = info.group;
        selectedBaseLabel = info.baseLabel || info.label;
        // Highlight immediately while preserving the user's exact camera viewing angle!
        applyVisualState(currentMode, info.trackerId, false, false);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({
              type: 'selectMuscle',
              muscle: info.trackerId,
              group: info.group,
              label: info.label,
              baseLabel: info.baseLabel || info.label
            })
          );
        }
      }
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function animate(now) {
      requestAnimationFrame(animate);
      if (camTween) {
        const t = Math.min(1, (now - camTween.start) / camTween.duration);
        const s = t * t * (3 - 2 * t);
        controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, s);
        camera.position.lerpVectors(camTween.fromPos, camTween.toPos, s);
        if (t >= 1) camTween = null;
      }
      controls.update();
      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);
  </script>
</body>
</html>`;
}

export const Anatomy3DViewer = React.memo(function Anatomy3DViewer({
  mode,
  selectedMuscle,
  selectedGroup = null,
  selectedBaseLabel = null,
  width,
  height,
  fallbackImage,
  onSelectMuscle,
  onInteractionChange,
}: Anatomy3DViewerProps) {
  const webViewRef = useRef<any>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const skipNextCameraMoveRef = useRef(false);

  const modelUrl = useMemo(() => {
    const base = Config.api.baseUrl.replace(/\/+$/, '');
    return `${base}/assets/anatomy/male.glb`;
  }, []);

  const initialRef = useRef({
    mode,
    selectedMuscle,
    selectedGroup,
    selectedBaseLabel,
    modelUrl,
  });
  const html = useMemo(
    () =>
      buildViewerHtml(
        initialRef.current.modelUrl,
        initialRef.current.mode,
        initialRef.current.selectedMuscle,
        initialRef.current.selectedGroup,
        initialRef.current.selectedBaseLabel,
      ),
    [],
  );

  useEffect(() => {
    if (!isReady || hasError || !webViewRef.current) return;
    const moveCamera = !skipNextCameraMoveRef.current;
    skipNextCameraMoveRef.current = false;
    const js = `window.__setAnatomyState && window.__setAnatomyState(${JSON.stringify(
      mode,
    )}, ${JSON.stringify(selectedMuscle)}, ${JSON.stringify(
      selectedGroup,
    )}, ${JSON.stringify(selectedBaseLabel)}, ${JSON.stringify(moveCamera)}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [mode, selectedMuscle, selectedGroup, selectedBaseLabel, isReady, hasError]);

  const handleMessage = (event: { nativeEvent?: { data?: string } }) => {
    try {
      const raw = event?.nativeEvent?.data;
      if (!raw) return;
      const msg = JSON.parse(raw);
      if (msg.type === 'ready') {
        setIsReady(true);
      } else if (msg.type === 'error') {
        setHasError(true);
      } else if (msg.type === 'interaction' && onInteractionChange) {
        onInteractionChange(Boolean(msg.active));
      } else if (msg.type === 'selectMuscle' && msg.muscle && onSelectMuscle) {
        skipNextCameraMoveRef.current = true;
        onSelectMuscle(
          msg.muscle as TrackerMuscleId,
          msg.group && msg.label
            ? {
                group: String(msg.group),
                label: String(msg.label),
                baseLabel: msg.baseLabel ? String(msg.baseLabel) : undefined,
                trackerId: msg.muscle as TrackerMuscleId,
              }
            : undefined,
        );
      }
    } catch {
      // Ignore malformed messages
    }
  };

  return (
    <View
      style={[styles.container, { width, height }]}
      onTouchStart={() => onInteractionChange?.(true)}
      onTouchEnd={() => onInteractionChange?.(false)}
      onTouchCancel={() => onInteractionChange?.(false)}
    >
      {(!isReady || hasError) && (
        <View style={StyleSheet.absoluteFill}>
          <Image
            source={fallbackImage}
            style={StyleSheet.absoluteFill}
            resizeMode="contain"
          />
          {!hasError && (
            <View style={styles.loadingPill}>
              <ActivityIndicator size="small" color="#E06443" />
            </View>
          )}
        </View>
      )}
      {!hasError && (
        <WebView
          key={`anatomy-3d-v${VIEWER_REVISION}`}
          ref={webViewRef}
          source={{ html, baseUrl: Config.api.baseUrl }}
          style={[styles.webView, !isReady && styles.hiddenUntilReady]}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          mixedContentMode="always"
          scrollEnabled={false}
          bounces={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          allowsInlineMediaPlayback
          transparent
          onMessage={handleMessage}
          onError={() => setHasError(true)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  hiddenUntilReady: {
    opacity: 0,
  },
  loadingPill: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 999,
    padding: 6,
  },
});
