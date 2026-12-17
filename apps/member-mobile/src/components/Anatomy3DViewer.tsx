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
import { ANATOMY_MESH_TO_TRACKER } from '../assets/anatomyMeshMap';
import type { TrackerMuscleId } from './BodyTrackerHero';

const WebView = RNWebView as unknown as React.ComponentType<any>;

interface Anatomy3DViewerProps {
  mode: 'tracker' | 'focus';
  selectedMuscle: TrackerMuscleId;
  width: number;
  height: number;
  fallbackImage: ImageSourcePropType;
  onSelectMuscle?: (muscle: TrackerMuscleId) => void;
}

function buildViewerHtml(
  modelUrl: string,
  initialMode: 'tracker' | 'focus',
  initialMuscle: TrackerMuscleId,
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

    const MESH_TO_TRACKER = ${JSON.stringify(ANATOMY_MESH_TO_TRACKER)};
    const MODEL_URL = ${JSON.stringify(modelUrl)};

    let currentMode = ${JSON.stringify(initialMode)};
    let currentMuscle = ${JSON.stringify(initialMuscle)};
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

    // Subtle studio environment reflection for muscle fascia & tendon sheen
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.045);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.35;
    roomEnv.dispose();
    pmrem.dispose();

    // Three-point porcelain studio lighting matching the écorché anatomy aesthetic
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
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.78;
    controls.autoRotate = false;

    const stoneMuscleColor = new THREE.Color(0xc2b9b2);
    const stoneTendonColor = new THREE.Color(0xd7d0ca);
    const highlightCoralColor = new THREE.Color(0xe86538);
    const highlightEmissive = new THREE.Color(0x4a1605);
    const zeroEmissive = new THREE.Color(0x000000);

    let camTween = null;

    function getCameraPreset(mode, muscle) {
      if (mode === 'tracker') {
        return {
          target: new THREE.Vector3(0.0, 1.12, 0.02),
          pos: new THREE.Vector3(0.32, 1.18, 2.72)
        };
      }
      switch (muscle) {
        case 'Chest':
          return {
            target: new THREE.Vector3(0.03, 1.48, 0.02),
            pos: new THREE.Vector3(0.24, 1.52, 1.48)
          };
        case 'Torso':
          return {
            target: new THREE.Vector3(0.0, 1.25, 0.02),
            pos: new THREE.Vector3(0.26, 1.28, 1.68)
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

    function applyVisualState(mode, muscle, immediate = false) {
      currentMode = mode;
      currentMuscle = muscle;

      if (rootGroup) {
        for (const entry of meshEntries) {
          const { material, origColor, origEmissive, origEmissiveIntensity, isMuscle, trackerGroup } = entry;
          if (mode === 'tracker') {
            material.color.copy(origColor);
            material.emissive.copy(origEmissive);
            material.emissiveIntensity = origEmissiveIntensity;
          } else {
            const isSelected = trackerGroup === muscle;
            if (isSelected) {
              material.color.copy(highlightCoralColor);
              material.emissive.copy(highlightEmissive);
              material.emissiveIntensity = 0.28;
            } else {
              material.color.copy(isMuscle ? stoneMuscleColor : stoneTendonColor);
              material.emissive.copy(zeroEmissive);
              material.emissiveIntensity = 0;
            }
          }
        }
      }

      const preset = getCameraPreset(mode, muscle);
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

    window.__setAnatomyState = function(mode, muscle) {
      applyVisualState(mode, muscle, false);
    };

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      MODEL_URL,
      (gltf) => {
        rootGroup = gltf.scene;
        const maxAniso = renderer.capabilities.getMaxAnisotropy();

        rootGroup.traverse((obj) => {
          if (!obj.isMesh) return;

          // Resolve Z-Anatomy region mesh name from node or parent
          let trackerGroup = null;
          let cur = obj;
          while (cur && !trackerGroup) {
            if (cur.name && MESH_TO_TRACKER[cur.name]) {
              trackerGroup = MESH_TO_TRACKER[cur.name];
              break;
            }
            cur = cur.parent;
          }

          const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (!origMat) return;
          const mat = origMat.clone();
          const isMuscle = /muscle/i.test(mat.name || '');

          if (isMuscle && mat.color) {
            // Warm anatomical écorché muscle tint preserving original fibre shading
            mat.color.multiply(new THREE.Color().setRGB(1.06, 0.88, 0.86));
          }

          for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
            if (mat[texKey]) mat[texKey].anisotropy = maxAniso;
          }

          obj.material = mat;
          obj.userData.trackerGroup = trackerGroup;

          meshEntries.push({
            mesh: obj,
            material: mat,
            origColor: mat.color ? mat.color.clone() : new THREE.Color(0xc24f34),
            origEmissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0),
            origEmissiveIntensity: mat.emissiveIntensity ?? 1,
            isMuscle,
            trackerGroup
          });
        });

        scene.add(rootGroup);
        applyVisualState(currentMode, currentMuscle, true);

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

    // Tap raycasting to select an anatomical muscle directly on the 3D body
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    renderer.domElement.addEventListener('pointerdown', (e) => {
      camTween = null;
      downX = e.clientX;
      downY = e.clientY;
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!rootGroup) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      if (hits.length > 0) {
        const hitMesh = hits[0].object;
        const group = hitMesh.userData && hitMesh.userData.trackerGroup;
        if (group && window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(
            JSON.stringify({ type: 'selectMuscle', muscle: group })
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
  width,
  height,
  fallbackImage,
  onSelectMuscle,
}: Anatomy3DViewerProps) {
  const webViewRef = useRef<any>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  const modelUrl = useMemo(() => {
    const base = Config.api.baseUrl.replace(/\/+$/, '');
    return `${base}/assets/anatomy/male.glb`;
  }, []);

  const initialRef = useRef({ mode, selectedMuscle, modelUrl });
  const html = useMemo(
    () =>
      buildViewerHtml(
        initialRef.current.modelUrl,
        initialRef.current.mode,
        initialRef.current.selectedMuscle,
      ),
    [],
  );

  useEffect(() => {
    if (!isReady || hasError || !webViewRef.current) return;
    const js = `window.__setAnatomyState && window.__setAnatomyState(${JSON.stringify(
      mode,
    )}, ${JSON.stringify(selectedMuscle)}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [mode, selectedMuscle, isReady, hasError]);

  const handleMessage = (event: { nativeEvent?: { data?: string } }) => {
    try {
      const raw = event?.nativeEvent?.data;
      if (!raw) return;
      const msg = JSON.parse(raw);
      if (msg.type === 'ready') {
        setIsReady(true);
      } else if (msg.type === 'error') {
        setHasError(true);
      } else if (msg.type === 'selectMuscle' && msg.muscle && onSelectMuscle) {
        onSelectMuscle(msg.muscle as TrackerMuscleId);
      }
    } catch {
      // Ignore malformed messages
    }
  };

  return (
    <View style={[styles.container, { width, height }]}>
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
