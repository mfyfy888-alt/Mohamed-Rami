import React, {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

const _dummy = new THREE.Object3D();
const _targetPointer = new THREE.Vector2(0, 0);
const _currentPointer = new THREE.Vector2(0, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const HeroScene3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 420;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 6.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // Studio environment map for crisp metallic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced lighting rig
    const hemi = new THREE.HemisphereLight(0x818cf8, 0x0b1020, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf1f5f9, 2.2);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight(0x22d3ee, 1.8);
    cyanRim.position.set(-4, -2, -3);
    scene.add(cyanRim);

    const indigoFill = new THREE.PointLight(0x6366f1, 3.4, 14);
    indigoFill.position.set(2.5, -1.5, 3);
    scene.add(indigoFill);

    // Composite 5-part procedural sculpture group
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Faceted dark midnight inner core
    const coreGeo = new THREE.IcosahedronGeometry(1.12, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x121a33,
      metalness: 0.82,
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      emissive: 0x1b2547,
      emissiveIntensity: 0.55,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    rootGroup.add(coreMesh);

    // 2. Luminous wireframe geodesic shell
    const wireGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.38, 1));
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.45,
    });
    const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    rootGroup.add(wireMesh);

    // 3. Primary metallic indigo orbital ring
    const ringGeoA = new THREE.TorusGeometry(1.92, 0.042, 16, 96);
    const ringMatA = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      metalness: 0.9,
      roughness: 0.18,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.4,
    });
    const ringA = new THREE.Mesh(ringGeoA, ringMatA);
    ringA.rotation.x = Math.PI * 0.34;
    ringA.rotation.y = Math.PI * 0.18;
    rootGroup.add(ringA);

    // 4. Secondary slender cyan counter-tilted ring
    const ringGeoB = new THREE.TorusGeometry(2.26, 0.022, 12, 96);
    const ringMatB = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      metalness: 0.85,
      roughness: 0.22,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.65,
    });
    const ringB = new THREE.Mesh(ringGeoB, ringMatB);
    ringB.rotation.x = -Math.PI * 0.28;
    ringB.rotation.z = Math.PI * 0.16;
    rootGroup.add(ringB);

    // 5. Instanced orbital satellite nodes
    const nodeCount = 32;
    const nodeGeo = new THREE.OctahedronGeometry(0.055, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      metalness: 0.7,
      roughness: 0.25,
      emissive: 0x6366f1,
      emissiveIntensity: 0.5,
    });
    const satellites = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    const nodeSeeds = Array.from({length: nodeCount}, (_, i) => ({
      angle: (i / nodeCount) * Math.PI * 2,
      radius: 2.0 + (i % 3) * 0.38,
      height: Math.sin(i * 1.9) * 0.72,
      speed: 0.18 + (i % 4) * 0.06,
      scale: 0.7 + (i % 3) * 0.28,
    }));
    satellites.frustumCulled = false;
    rootGroup.add(satellites);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onPointerMove = (e: PointerEvent) => {
      _targetPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      _targetPointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointerMove, {passive: true});

    const onResize = () => {
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      _currentPointer.x = THREE.MathUtils.damp(_currentPointer.x, _targetPointer.x, 4.5, delta);
      _currentPointer.y = THREE.MathUtils.damp(_currentPointer.y, _targetPointer.y, 4.5, delta);

      rootGroup.rotation.y = elapsed * 0.14 + _currentPointer.x * 0.45;
      rootGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.08 - _currentPointer.y * 0.28;
      rootGroup.position.y = Math.sin(elapsed * 0.8) * 0.12;

      coreMesh.rotation.y = -elapsed * 0.24;
      coreMesh.rotation.x = elapsed * 0.12;
      wireMesh.rotation.y = elapsed * 0.1;
      ringA.rotation.z = elapsed * 0.22;
      ringB.rotation.y = -elapsed * 0.28;

      for (let i = 0; i < nodeCount; i++) {
        const seed = nodeSeeds[i];
        const a = seed.angle + elapsed * seed.speed;
        _dummy.position.set(
          Math.cos(a) * seed.radius,
          seed.height + Math.sin(elapsed + i) * 0.1,
          Math.sin(a) * seed.radius,
        );
        _dummy.rotation.set(elapsed + i, elapsed * 0.7, 0);
        _dummy.scale.setScalar(seed.scale);
        _dummy.updateMatrix();
        satellites.setMatrixAt(i, _dummy.matrix);
      }
      satellites.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);

      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeoA.dispose();
      ringMatA.dispose();
      ringGeoB.dispose();
      ringMatB.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="h-full w-full" aria-hidden="true" />;
};

export default HeroScene3D;
