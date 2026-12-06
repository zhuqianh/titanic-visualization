import * as THREE from "../assets/vendor/three.module.min.js";
import { DECK_ZONES } from "./deck-config.js";

const COLORS = {
  hullUpper: 0xe2dedb,
  hullLower: 0x2a2825,
  deck: 0x8e877e,
  white: 0xcdc6be,
  funnel: 0xc03f13,
  funnelTip: 0x171818,
  window: 0xe2dedb,
  water: 0x1d1d1b,
};

function createHullGeometry() {
  const stations = 54;
  const section = [
    [1, 2.1],
    [1, 1.25],
    [0.98, 0.35],
    [0.83, -0.7],
    [0.5, -1.45],
    [0, -1.72],
    [-0.5, -1.45],
    [-0.83, -0.7],
    [-0.98, 0.35],
    [-1, 1.25],
    [-1, 2.1],
  ];
  const positions = [];
  const colors = [];
  const indices = [];

  for (let stationIndex = 0; stationIndex < stations; stationIndex += 1) {
    const t = stationIndex / (stations - 1);
    const z = -16 + t * 32;
    let halfWidth;
    if (t > 0.5) {
      const bow = (t - 0.5) * 2;
      halfWidth = 4.3 * Math.pow(Math.max(0, 1 - bow), 0.42) + 0.025;
    } else {
      const stern = (0.5 - t) * 2;
      halfWidth = 4.3 * (1 - Math.pow(stern, 2.2) * 0.75);
    }
    const sternLift = t < 0.1 ? (0.1 - t) * 1.6 : 0;

    section.forEach(([xFactor, y]) => {
      positions.push(xFactor * halfWidth, y + sternLift, z);
      const lower = y < 0.2;
      const color = new THREE.Color(
        lower ? COLORS.hullLower : COLORS.hullUpper,
      );
      if (y < -0.8) color.multiplyScalar(0.8);
      colors.push(color.r, color.g, color.b);
    });
  }

  for (let stationIndex = 0; stationIndex < stations - 1; stationIndex += 1) {
    for (let sectionIndex = 0; sectionIndex < section.length - 1; sectionIndex += 1) {
      const a = stationIndex * section.length + sectionIndex;
      const b = a + section.length;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addBox(group, size, position, material, rotation = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  group.add(mesh);
  return mesh;
}

function addCylinder(group, radius, height, position, material, segments = 20) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, segments),
    material,
  );
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

export class TitanicShip {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, window.innerWidth <= 900 ? 1.5 : 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x1d1d1b, 0);
    container.appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock();
    this.cameraState = {
      theta: Math.PI / 2.15,
      phi: 1.17,
      radius: 43,
    };
    this.targetCameraState = { ...this.cameraState };
    this.pointer = {
      down: false,
      x: 0,
      y: 0,
      velocityX: 0,
      velocityY: 0,
    };
    this.night = false;
    this.autoRotate = true;
    this.lastInteraction = performance.now();
    this.windowLights = [];
    this.deckGroups = new Map();
    this.deckMaterials = new Map();
    this.deckOutlines = new Map();
    this.deckHitMeshes = [];
    this.structureMaterials = [];
    this.hullOutline = null;
    this.selectedDeck = null;
    this.stars = null;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.cameraSpherical = new THREE.Spherical();
    this.cameraOffset = new THREE.Vector3();
    this.isInView = true;
    this.animationFrame = null;
    this.isDestroyed = false;
    this.intersectionObserver = null;
    this.handleVisibilityChange = () => this.syncRenderingActivity();

    this.buildScene();
    this.buildLights();
    this.bindEvents();
    this.bindVisibility();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.syncRenderingActivity();
  }

  buildScene() {
    this.ship = new THREE.Group();
    this.ship.rotation.y = -0.08;
    this.scene.add(this.ship);

    const hullMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.73,
      metalness: 0.12,
    });
    this.registerStructureMaterial(hullMaterial, 0.13);
    const hullGeometry = createHullGeometry();
    const hull = new THREE.Mesh(hullGeometry, hullMaterial);
    this.ship.add(hull);
    this.hullOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(hullGeometry, 24),
      new THREE.LineBasicMaterial({
        color: 0xa8abb1,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    );
    this.hullOutline.visible = false;
    this.ship.add(this.hullOutline);

    const cream = new THREE.MeshStandardMaterial({
      color: COLORS.white,
      roughness: 0.63,
      metalness: 0.08,
    });
    this.registerStructureMaterial(cream, 0.2);
    const deckMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.deck,
      roughness: 0.88,
    });
    this.registerStructureMaterial(deckMaterial, 0.16);
    const dark = new THREE.MeshStandardMaterial({
      color: 0x222a29,
      roughness: 0.68,
      metalness: 0.18,
    });
    this.registerStructureMaterial(dark, 0.16);
    const funnelMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.funnel,
      roughness: 0.6,
      metalness: 0.08,
    });
    this.registerStructureMaterial(funnelMaterial, 0.14);
    const funnelTipMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.funnelTip,
      roughness: 0.74,
    });
    this.registerStructureMaterial(funnelTipMaterial, 0.14);

    addBox(this.ship, [7.5, 0.22, 22.5], [0, 2.08, -0.25], deckMaterial);
    addBox(this.ship, [6.7, 1.12, 19.6], [0, 2.68, -0.6], cream);
    addBox(this.ship, [5.7, 0.75, 14.4], [0, 3.58, -1.0], cream);
    addBox(this.ship, [5.1, 0.62, 8.6], [0, 4.2, -1.7], cream);
    addBox(this.ship, [4.3, 0.55, 3.1], [0, 4.75, 4.45], cream);

    const bridgeMaterial = new THREE.MeshStandardMaterial({
      color: 0x7f6850,
      roughness: 0.72,
    });
    this.registerStructureMaterial(bridgeMaterial, 0.16);
    addBox(this.ship, [4.01, 0.27, 0.52], [0, 4.79, 6.0], bridgeMaterial);

    const funnelZ = [6.3, 3.45, 0.4, -2.85];
    funnelZ.forEach((z, index) => {
      const funnel = addCylinder(
        this.ship,
        index === 0 ? 0.72 : 0.68,
        3.0,
        [0, 6.05, z],
        funnelMaterial,
        22,
      );
      funnel.rotation.x = -0.055;
      const tip = addCylinder(
        this.ship,
        index === 0 ? 0.735 : 0.695,
        0.62,
        [0, 7.44, z - 0.17],
        funnelTipMaterial,
        22,
      );
      tip.rotation.x = -0.055;
      const stay = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 4.1, 5),
        dark,
      );
      stay.position.set(0, 6.05, z);
      stay.rotation.z = 0.62;
      this.ship.add(stay);
    });

    [8.4, -9.0].forEach((z, index) => {
      const mast = addCylinder(
        this.ship,
        index === 0 ? 0.075 : 0.06,
        index === 0 ? 6.1 : 5.1,
        [0, index === 0 ? 5.75 : 5.0, z],
        dark,
        8,
      );
      mast.rotation.x = index === 0 ? -0.03 : 0.03;
      addBox(
        this.ship,
        [0.9, 0.06, 0.06],
        [0, index === 0 ? 7.2 : 6.5, z],
        dark,
      );
    });

    const boatMaterial = new THREE.MeshStandardMaterial({
      color: 0xd7d4c5,
      roughness: 0.86,
    });
    this.registerStructureMaterial(boatMaterial, 0.16);
    for (let index = 0; index < 8; index += 1) {
      const z = 4.8 - index * 1.36;
      [-3.8, 3.8].forEach((x) => {
        const boat = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.16, 0.72, 4, 10),
          boatMaterial,
        );
        boat.position.set(x, 3.64, z);
        boat.rotation.z = Math.PI / 2;
        boat.rotation.y = Math.PI / 2;
        this.ship.add(boat);
      });
    }

    const railMaterial = new THREE.MeshStandardMaterial({
      color: 0xd8d1c2,
      roughness: 0.75,
    });
    this.registerStructureMaterial(railMaterial, 0.2);
    [-3.82, 3.82].forEach((x) => {
      addBox(this.ship, [0.03, 0.42, 19.1], [x, 3.54, -0.6], railMaterial);
    });

    const windowGeometry = new THREE.SphereGeometry(0.052, 8, 8);
    const litMaterial = new THREE.MeshBasicMaterial({
      color: 0x4b3b30,
      transparent: true,
      opacity: 0.82,
    });
    for (let index = 0; index < 62; index += 1) {
      const z = 8.8 - index * 0.31;
      const taper = Math.max(0.35, 1 - Math.abs((z + 2) / 25));
      [-1, 1].forEach((side) => {
        const light = new THREE.Mesh(windowGeometry, litMaterial.clone());
        this.registerStructureMaterial(light.material, 0.08);
        light.position.set(side * (3.86 * taper + 0.03), 2.75, z);
        light.userData.baseOpacity = 0.76;
        this.ship.add(light);
        this.windowLights.push(light);
      });
    }

    const propellerMaterial = new THREE.MeshStandardMaterial({
      color: 0x8c7452,
      roughness: 0.48,
      metalness: 0.52,
    });
    this.registerStructureMaterial(propellerMaterial, 0.16);
    [-0.9, 0, 0.9].forEach((x) => {
      const propeller = new THREE.Mesh(
        new THREE.ConeGeometry(0.25, 0.85, 4),
        propellerMaterial,
      );
      propeller.position.set(x, -0.22, -16.28);
      propeller.rotation.x = Math.PI / 2;
      this.ship.add(propeller);
    });

    const waterMaterial = new THREE.MeshStandardMaterial({
      color: COLORS.water,
      transparent: true,
      opacity: 0.78,
      roughness: 0.28,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120, 40, 40),
      waterMaterial,
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = -0.82;
    this.scene.add(this.water);

    const starGeometry = new THREE.BufferGeometry();
    const starPositions = [];
    for (let index = 0; index < 420; index += 1) {
      starPositions.push(
        THREE.MathUtils.randFloatSpread(82),
        THREE.MathUtils.randFloat(7, 38),
        THREE.MathUtils.randFloatSpread(82),
      );
    }
    starGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(starPositions, 3),
    );
    this.stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({
        color: 0xf8e7c3,
        size: 0.08,
        transparent: true,
        opacity: 0.36,
        sizeAttenuation: true,
      }),
    );
    this.scene.add(this.stars);

    this.buildDeckZones();
  }

  registerStructureMaterial(material, ghostOpacity) {
    material.userData.shipGhost = {
      color: material.color?.clone() || null,
      opacity: material.opacity,
      transparent: material.transparent,
      depthWrite: material.depthWrite,
      vertexColors: material.vertexColors,
      ghostOpacity,
    };
    this.structureMaterials.push(material);
  }

  buildDeckZones() {
    DECK_ZONES.forEach((zone) => {
      const material = new THREE.MeshStandardMaterial({
        color: zone.color,
        emissive: zone.color,
        emissiveIntensity: 0.08,
        roughness: 0.48,
        metalness: 0.16,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      this.deckMaterials.set(zone.code, material);

      const group = new THREE.Group();
      const sideGeometry = new THREE.BoxGeometry(0.11, 0.2, zone.length);
      [-1, 1].forEach((side) => {
        const sideBand = new THREE.Mesh(sideGeometry, material);
        sideBand.position.set(side * zone.width, zone.y, zone.z);
        sideBand.userData.deckCode = zone.code;
        group.add(sideBand);
        this.deckHitMeshes.push(sideBand);
      });

      const topBand = new THREE.Mesh(
        new THREE.BoxGeometry(zone.width * 1.8, 0.035, zone.length * 0.96),
        material,
      );
      topBand.position.set(0, zone.y + 0.11, zone.z);
      topBand.userData.deckCode = zone.code;
      group.add(topBand);
      this.deckHitMeshes.push(topBand);

      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(
          new THREE.BoxGeometry(
            zone.width * 1.88,
            0.055,
            zone.length * 1.015,
          ),
        ),
        new THREE.LineBasicMaterial({
          color: zone.color,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        }),
      );
      outline.position.set(0, zone.y + 0.12, zone.z);
      outline.renderOrder = 30;
      outline.visible = false;
      group.add(outline);
      this.deckOutlines.set(zone.code, outline);

      this.deckGroups.set(zone.code, group);
      this.ship.add(group);
    });
  }

  buildLights() {
    this.ambient = new THREE.HemisphereLight(0xcce4e5, 0x10252e, 1.55);
    this.scene.add(this.ambient);
    this.keyLight = new THREE.DirectionalLight(0xfff0d7, 2.6);
    this.keyLight.position.set(18, 27, 20);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.DirectionalLight(0x6aa6a7, 1.0);
    this.rimLight.position.set(-22, 10, -18);
    this.scene.add(this.rimLight);
  }

  bindEvents() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", (event) => {
      this.pointer.down = true;
      this.pointer.moved = 0;
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      canvas.setPointerCapture(event.pointerId);
      this.lastInteraction = performance.now();
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!this.pointer.down) return;
      const dx = event.clientX - this.pointer.x;
      const dy = event.clientY - this.pointer.y;
      this.pointer.moved += Math.abs(dx) + Math.abs(dy);
      this.targetCameraState.theta -= dx * 0.008;
      this.targetCameraState.phi = THREE.MathUtils.clamp(
        this.targetCameraState.phi + dy * 0.006,
        0.35,
        1.5,
      );
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.autoRotate = false;
      this.lastInteraction = performance.now();
    });
    const release = (event) => {
      const deckCode = this.deckAtEvent(event);
      const clickedDeck = this.pointer.down && this.pointer.moved < 7;
      this.pointer.down = false;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
      if (clickedDeck && deckCode) {
        this.autoRotate = false;
        this.lastInteraction = performance.now();
        this.options.onDeckSelect?.(deckCode);
      }
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("pointermove", (event) => {
      if (this.pointer.down) return;
      const deckCode = this.deckAtEvent(event);
      canvas.style.cursor = deckCode ? "pointer" : "grab";
      this.options.onDeckHover?.(deckCode);
    });
    canvas.addEventListener("pointerleave", () => {
      if (!this.pointer.down) {
        canvas.style.cursor = "grab";
        this.options.onDeckHover?.(null);
      }
    });
    canvas.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        this.targetCameraState.radius = THREE.MathUtils.clamp(
          this.targetCameraState.radius + event.deltaY * 0.015,
          30,
          58,
        );
        this.lastInteraction = performance.now();
      },
      { passive: false },
    );
  }

  bindVisibility() {
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    if (typeof IntersectionObserver !== "function") return;
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        this.isInView = entry ? entry.isIntersecting : true;
        this.syncRenderingActivity();
      },
      { threshold: 0.01 },
    );
    this.intersectionObserver.observe(this.container);
  }

  deckAtEvent(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const intersection = this.raycaster.intersectObjects(
      this.deckHitMeshes,
      false,
    )[0];
    return intersection?.object.userData.deckCode || null;
  }

  setView(view) {
    this.autoRotate = false;
    this.lastInteraction = performance.now();
    if (view === "profile") {
      this.targetCameraState = {
        theta: Math.PI / 2.12,
        phi: 1.18,
        radius: 43,
      };
    } else if (view === "bow") {
      this.targetCameraState = {
        theta: -0.28,
        phi: 1.2,
        radius: 40,
      };
    } else {
      this.targetCameraState = {
        theta: Math.PI * 0.92,
        phi: 0.46,
        radius: 48,
      };
    }
  }

  setNight(enabled) {
    this.night = enabled;
    this.keyLight.intensity = enabled ? 0.8 : 2.6;
    this.rimLight.intensity = enabled ? 1.9 : 1.0;
    this.ambient.intensity = enabled ? 0.62 : 1.55;
    this.ambient.color.set(enabled ? 0x244457 : 0xcce4e5);
    this.renderer.toneMappingExposure = enabled ? 0.88 : 1.05;
    this.windowLights.forEach((light) => {
      light.material.color.set(enabled ? COLORS.window : 0x4b3b30);
      light.material.opacity = enabled ? 1 : 0.82;
      const ghost = light.material.userData.shipGhost;
      if (ghost) {
        ghost.color?.copy(light.material.color);
        ghost.opacity = light.material.opacity;
      }
    });
    if (this.stars) this.stars.material.opacity = enabled ? 0.8 : 0.23;
    this.water.material.color.set(enabled ? 0x0b2836 : COLORS.water);
    this.applyDeckFocus(Boolean(this.selectedDeck));
  }

  setDeckData(deckData, selectedDeck = null) {
    this.deckData = new Map(deckData.map((item) => [item.code, item]));
    this.selectDeck(selectedDeck);
  }

  selectDeck(deckCode) {
    this.selectedDeck = deckCode || null;
    const focused = Boolean(this.selectedDeck);
    DECK_ZONES.forEach((zone) => {
      const material = this.deckMaterials.get(zone.code);
      if (!material) return;
      const hasData = this.deckData?.has(zone.code);
      const active = !this.selectedDeck || this.selectedDeck === zone.code;
      const emphasized = focused && active;
      material.color.set(
        hasData ? (active ? zone.color : 0xc5c3c9) : 0x8a8178,
      );
      material.emissive.set(
        hasData ? (active ? zone.color : 0x17191d) : 0x8a8178,
      );
      material.transparent = !emphasized;
      let deckOpacity = 0.025;
      if (emphasized) deckOpacity = 1;
      else if (active) deckOpacity = hasData ? 0.92 : 0.08;
      else if (hasData) deckOpacity = 0.16;
      material.opacity = deckOpacity;
      material.depthWrite = active;
      material.depthTest = active;
      material.emissiveIntensity = emphasized ? 0.92 : active ? 0.12 : 0;
      material.needsUpdate = true;
      this.deckGroups
        .get(zone.code)
        ?.children.forEach((child) => {
          if (child === this.deckOutlines.get(zone.code)) return;
          child.renderOrder = emphasized ? 20 : active ? 10 : 1;
        });
      const outline = this.deckOutlines.get(zone.code);
      if (outline) {
        outline.visible = emphasized;
        outline.material.opacity = emphasized ? 0.94 : 0;
        outline.renderOrder = 30;
      }
    });
    this.applyDeckFocus(focused);
  }

  applyDeckFocus(focused) {
    this.structureMaterials.forEach((material) => {
      const ghost = material.userData.shipGhost;
      if (!ghost) return;
      if (focused) {
        material.transparent = true;
        material.opacity = ghost.opacity
          ? Math.min(ghost.opacity, ghost.ghostOpacity)
          : ghost.ghostOpacity;
        material.depthWrite = false;
        material.color?.set(0xb6bac0);
        material.vertexColors = false;
      } else {
        material.transparent = ghost.transparent;
        material.opacity = ghost.opacity;
        material.depthWrite = ghost.depthWrite;
        if (ghost.color) material.color?.copy(ghost.color);
        material.vertexColors = ghost.vertexColors;
      }
      material.needsUpdate = true;
    });
    if (this.hullOutline) this.hullOutline.visible = focused;
  }

  resize() {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const aspect = width / height;
    if (aspect < 1.25) {
      this.targetCameraState.radius = Math.max(
        this.targetCameraState.radius,
        52,
      );
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  syncRenderingActivity = () => {
    if (this.isDestroyed) return;
    const shouldAnimate =
      this.isInView && document.visibilityState !== "hidden";
    this.container.dataset.rendering = shouldAnimate ? "active" : "paused";
    if (shouldAnimate) {
      if (this.animationFrame === null) {
        this.clock.start();
        this.animate();
      }
      return;
    }
    this.stopAnimation();
    this.clock.stop();
  };

  stopAnimation() {
    if (this.animationFrame === null) return;
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = null;
  }

  animate = () => {
    if (this.isDestroyed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    const delta = Math.min(this.clock.getDelta(), 0.05);
    const now = performance.now();

    if (!this.pointer.down && !this.autoRotate && now - this.lastInteraction > 7000) {
      this.autoRotate = true;
    }
    if (this.autoRotate && !this.pointer.down) {
      this.targetCameraState.theta += delta * 0.075;
    }

    this.cameraState.theta +=
      (this.targetCameraState.theta - this.cameraState.theta) * 0.07;
    this.cameraState.phi +=
      (this.targetCameraState.phi - this.cameraState.phi) * 0.07;
    this.cameraState.radius +=
      (this.targetCameraState.radius - this.cameraState.radius) * 0.06;

    this.cameraSpherical.set(
      this.cameraState.radius,
      this.cameraState.phi,
      this.cameraState.theta,
    );
    this.cameraOffset.setFromSpherical(this.cameraSpherical);
    this.camera.position.copy(this.cameraOffset);
    this.camera.position.y += 0.8;
    this.camera.lookAt(0, 1.5, 0);

    const time = now * 0.00012;
    this.water.position.y = -0.82 + Math.sin(time * 1.8) * 0.035;
    this.stars.rotation.y += delta * 0.003;

    if (this.selectedDeck) {
      const material = this.deckMaterials.get(this.selectedDeck);
      if (material) {
        material.emissiveIntensity =
          0.92 + Math.sin(now * 0.004) * 0.08;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  destroy() {
    this.isDestroyed = true;
    this.stopAnimation();
    document.removeEventListener(
      "visibilitychange",
      this.handleVisibilityChange,
    );
    this.intersectionObserver?.disconnect();
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
    this.container.innerHTML = "";
  }
}
