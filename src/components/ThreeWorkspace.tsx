import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SlicerSettings, LayerData } from '../types';

interface ThreeWorkspaceProps {
  vertices: Float32Array;
  settings: SlicerSettings;
  currentLayerIndex: number;
  layers: LayerData[];
  showToolpaths: boolean;
  showModel: boolean;
  activePointIndex: number; // For nozzle path simulation scrubbing
}

export const ThreeWorkspace: React.FC<ThreeWorkspaceProps> = ({
  vertices,
  settings: _settings,
  currentLayerIndex,
  layers,
  showToolpaths,
  showModel,
  activePointIndex
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  // References to meshes and lines so we can update them without rebuilds
  const modelMeshRef = useRef<THREE.Mesh | null>(null);
  const clipPlaneRef = useRef<THREE.Plane | null>(null);
  const toolpathLinesRef = useRef<THREE.Group | null>(null);
  const nozzleMeshRef = useRef<THREE.Mesh | null>(null);

  // 1. Initialize Scene, Camera, Renderer, Lights, and OrbitControls
  useEffect(() => {
    if (!containerRef.current) return;

    // Create scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020617); // Deep slate-950
    sceneRef.current = scene;

    // Create camera
    const camera = new THREE.PerspectiveCamera(
      45,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, -180, 140);
    camera.up.set(0, 0, 1); // Z is up in 3D printing!
    cameraRef.current = camera;

    // Create renderer with antialiasing
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.localClippingEnabled = true; // Required for slicing clipping plane!
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Create OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.01; // Don't go below ground level
    controls.minDistance = 30;
    controls.maxDistance = 400;
    controls.target.set(0, 0, 20);
    controlsRef.current = controls;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight1.position.set(80, -100, 150);
    dirLight1.castShadow = true;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x38bdf8, 0.3); // Cyber blue accent light
    dirLight2.position.set(-100, 80, 50);
    scene.add(dirLight2);

    // Build Plate / Grid (standard 220mm x 220mm bed, like Ender 3)
    const bedSize = 200;
    const gridHelper = new THREE.GridHelper(bedSize, 20, 0x475569, 0x1e293b);
    gridHelper.rotation.x = Math.PI / 2; // Lie flat on XY plane
    gridHelper.position.set(0, 0, 0);
    scene.add(gridHelper);

    // Bed Border / Glass Plate
    const bedGeo = new THREE.BoxGeometry(bedSize + 10, bedSize + 10, 2);
    const bedMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.8,
      metalness: 0.2,
      flatShading: true
    });
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    bedMesh.position.set(0, 0, -1);
    bedMesh.receiveShadow = true;
    scene.add(bedMesh);

    // Bed leveling / calibration markings (cool design details!)
    const frameGeo = new THREE.RingGeometry(bedSize / 2 - 2, bedSize / 2, 4);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x334155, side: THREE.DoubleSide });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.set(0, 0, 0.1);
    scene.add(frameMesh);

    // Nozzle simulator mesh (a small conical extruder head)
    const nozzleGeo = new THREE.ConeGeometry(3, 8, 5);
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 });
    const nozzleMesh = new THREE.Mesh(nozzleGeo, nozzleMat);
    nozzleMesh.rotation.x = -Math.PI / 2; // Point down
    nozzleMesh.position.set(0, 0, 20);
    scene.add(nozzleMesh);
    nozzleMeshRef.current = nozzleMesh;

    // Slicing local clipping plane (cuts model at selected layer height)
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 20);
    clipPlaneRef.current = clipPlane;

    // Group for containing sliced line paths
    const toolpathGroup = new THREE.Group();
    scene.add(toolpathGroup);
    toolpathLinesRef.current = toolpathGroup;

    // Animation Loop
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize Observer for fluid grid container responsiveness
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      if (cameraRef.current && rendererRef.current) {
        cameraRef.current.aspect = width / height;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(width, height);
      }
    });
    resizeObserver.observe(containerRef.current);

    // Cleanup
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // 2. Handle 3D model geometry updates
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || vertices.length === 0) return;

    // Remove existing model mesh
    if (modelMeshRef.current) {
      scene.remove(modelMeshRef.current);
      modelMeshRef.current.geometry.dispose();
      modelMeshRef.current = null;
    }

    // Build geometry from Float32Array of vertices
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();

    // Slicing clipping plane setup
    const clipPlane = clipPlaneRef.current;
    const clippingPlanes = clipPlane ? [clipPlane] : [];

    const material = new THREE.MeshStandardMaterial({
      color: 0x4f46e5, // Elegant blue-indigo
      roughness: 0.4,
      metalness: 0.1,
      side: THREE.DoubleSide,
      flatShading: true,
      clippingPlanes: clippingPlanes,
      clipShadows: true,
      transparent: true,
      opacity: showModel ? 0.85 : 0.0 // Hide completely but keep shadow casting if requested
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    modelMeshRef.current = mesh;

  }, [vertices, showModel]);

  // 3. Handle clipping plane Z position and visibility
  useEffect(() => {
    const clipPlane = clipPlaneRef.current;
    if (!clipPlane || layers.length === 0) return;

    // Set height of cutting plane to current selected layer Z height
    const currentLayer = layers[currentLayerIndex] || layers[0];
    clipPlane.constant = currentLayer.z;

  }, [currentLayerIndex, layers]);

  // 4. Handle Toolpath Line rendering based on layer data
  useEffect(() => {
    const group = toolpathLinesRef.current;
    const scene = sceneRef.current;
    if (!group || !scene || layers.length === 0) return;

    // Clear previous line representations
    while (group.children.length > 0) {
      const child = group.children[0];
      if (child instanceof THREE.LineSegments || child instanceof THREE.Line) {
        child.geometry.dispose();
        if (child.material instanceof THREE.Material) child.material.dispose();
      }
      group.remove(child);
    }

    if (!showToolpaths) return;

    // Draw previous layers in semi-transparent light blue so user sees the 3D stack,
    // and draw the current active layer in high contrast glowing colors!
    const activeLayerIdx = currentLayerIndex;

    // 1. Render historic layers (subtle stack)
    const maxPrevLayers = 15;
    const startL = Math.max(0, activeLayerIdx - maxPrevLayers);

    for (let l = startL; l < activeLayerIdx; l++) {
      const layer = layers[l];
      if (!layer) continue;

      const pts = layer.points;
      const positions: number[] = [];
      const colors: number[] = [];

      for (let i = 1; i < pts.length; i++) {
        const p1 = pts[i - 1];
        const p2 = pts[i];
        if (p2.type === 'travel') continue; // Hide travel lines for older layers

        positions.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        
        // Dim faded layer color
        const r = 0.1, g = 0.4, b = 0.6;
        colors.push(r, g, b, r, g, b);
      }

      if (positions.length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        const mat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.25, // very light
          linewidth: 1
        });

        const line = new THREE.LineSegments(geo, mat);
        group.add(line);
      }
    }

    // 2. Render current active layer (detailed colors!)
    const activeLayer = layers[activeLayerIdx];
    if (activeLayer) {
      const pts = activeLayer.points;
      
      // We will group line segments by color to render them in efficient single batches
      const segmentBatches: Record<string, { pos: number[], col: THREE.Color }> = {
        'wall-outer': { pos: [], col: new THREE.Color(0xef4444) }, // Red
        'wall-inner': { pos: [], col: new THREE.Color(0x22c55e) }, // Green
        'infill': { pos: [], col: new THREE.Color(0xf59e0b) },     // Amber
        'support': { pos: [], col: new THREE.Color(0x06b6d4) },    // Cyan
        'adhesion': { pos: [], col: new THREE.Color(0xa855f7) },   // Purple
        'travel': { pos: [], col: new THREE.Color(0x64748b) }      // Slate
      };

      for (let i = 1; i < pts.length; i++) {
        const p1 = pts[i - 1];
        const p2 = pts[i];
        
        let batchKey: string = p2.type;
        if (batchKey === 'skirt' || batchKey === 'brim' || batchKey === 'raft') {
          batchKey = 'adhesion';
        }

        const batch = segmentBatches[batchKey];
        if (batch) {
          batch.pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
      }

      // Add each batch to the group
      Object.keys(segmentBatches).forEach(key => {
        const batch = segmentBatches[key];
        if (batch.pos.length > 0) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));

          const mat = new THREE.LineBasicMaterial({
            color: batch.col,
            transparent: true,
            opacity: key === 'travel' ? 0.2 : 0.95, // make travels faint
            linewidth: key === 'wall-outer' ? 2 : 1.2
          });

          const line = new THREE.LineSegments(geo, mat);
          group.add(line);
        }
      });

      // 3. Position the Nozzle Mesh on the active printing point
      const nozzle = nozzleMeshRef.current;
      if (nozzle) {
        const pointCount = pts.length;
        if (pointCount > 0) {
          // Clamp active index or default to last point
          const activeIdx = Math.min(pointCount - 1, activePointIndex === -1 ? pointCount - 1 : activePointIndex);
          const pt = pts[activeIdx];
          if (pt) {
            nozzle.position.set(pt.x, pt.y, pt.z + 4); // cone tip touches Z
            nozzle.visible = true;
          }
        } else {
          nozzle.visible = false;
        }
      }
    }

  }, [layers, currentLayerIndex, showToolpaths, activePointIndex]);

  return (
    <div id="three-container" className="w-full h-full relative" ref={containerRef}>
      {/* Legend overlays */}
      <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur border border-slate-800 p-3 rounded-lg flex flex-col gap-1.5 text-xs z-10 font-sans pointer-events-none">
        <div className="text-slate-400 font-semibold mb-1 uppercase tracking-wider text-[10px]">Color Legend</div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-1.5 bg-red-500 rounded"></div>
          <span className="text-slate-300">Outer Walls</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-1.5 bg-green-500 rounded"></div>
          <span className="text-slate-300">Inner Walls</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-1.5 bg-amber-500 rounded"></div>
          <span className="text-slate-300">Infill Layers</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-1.5 bg-cyan-500 rounded"></div>
          <span className="text-slate-300">Support Pillars</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-1.5 bg-purple-500 rounded"></div>
          <span className="text-slate-300">Bed Adhesion</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-1.5 bg-slate-500/50 rounded"></div>
          <span className="text-slate-300">Travel Moves</span>
        </div>
      </div>
    </div>
  );
};
