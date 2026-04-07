/**
 * Floating Lines - Professional Three.js Wave Animation
 * Inspired by React Bits FloatingLines component
 * Uses custom shaders for smooth wave effects with mouse interaction
 */

(function() {
  'use strict';

  // Vertex Shader - Handles wave deformation and mouse bending
  const vertexShader = `
    uniform float uTime;
    uniform float uWaveAmplitude;
    uniform float uWaveFrequency;
    uniform float uWaveSpeed;
    uniform float uBendStrength;
    uniform vec2 uMouse;
    uniform float uMouseInfluence;
    
    varying vec2 vUv;
    varying float vWave;
    varying float vDistFromMouse;
    
    void main() {
      vUv = uv;
      
      vec3 pos = position;
      
      // Multi-layered wave animation
      float wave1 = sin(pos.x * uWaveFrequency + uTime * uWaveSpeed) * uWaveAmplitude;
      float wave2 = sin(pos.x * uWaveFrequency * 0.5 + uTime * uWaveSpeed * 0.7 + 1.0) * uWaveAmplitude * 0.5;
      float wave3 = cos(pos.x * uWaveFrequency * 0.3 + uTime * uWaveSpeed * 1.3 + 2.0) * uWaveAmplitude * 0.3;
      
      float totalWave = wave1 + wave2 + wave3;
      pos.y += totalWave;
      
      // Mouse interaction - create smooth bend around mouse position
      float mouseX = uMouse.x * 10.0;
      float distFromMouse = abs(pos.x - mouseX);
      float influence = exp(-distFromMouse * distFromMouse / (2.0 * uMouseInfluence * uMouseInfluence));
      
      // Bend effect - lines curve towards/away from mouse
      float bendAmount = influence * uBendStrength * uMouse.y;
      pos.y += bendAmount;
      
      // Store for fragment shader
      vWave = totalWave;
      vDistFromMouse = distFromMouse;
      
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  // Fragment Shader - Handles color gradient and glow
  const fragmentShader = `
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uGlow;
    
    varying vec2 vUv;
    varying float vWave;
    varying float vDistFromMouse;
    
    void main() {
      // Create gradient along the line
      float gradient = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
      
      // Glow intensity varies with wave
      float glowIntensity = 0.5 + 0.5 * sin(vWave * 10.0);
      
      // Mouse proximity glow
      float mouseGlow = exp(-vDistFromMouse * vDistFromMouse * 0.5) * uGlow;
      
      // Final color with glow
      vec3 finalColor = uColor + vec3(mouseGlow * 0.3);
      float finalOpacity = uOpacity * gradient * (0.6 + 0.4 * glowIntensity);
      
      gl_FragColor = vec4(finalColor, finalOpacity);
    }
  `;

  const defaultConfig = {
    linesGradient: ['#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#d4a373'],
    enabledWaves: ['top', 'middle', 'bottom'],
    lineCount: [8, 6, 8],
    lineDistance: [4, 5, 4],
    topWavePosition: { x: 0, y: 1.2, rotate: 0 },
    middleWavePosition: { x: 0, y: 0, rotate: 0 },
    bottomWavePosition: { x: 2.0, y: -0.8, rotate: -0.5 },
    animationSpeed: 1.0,
    interactive: true,
    bendRadius: 3.0,
    bendStrength: 2.0,
    mouseDamping: 0.03,
    parallax: true,
    parallaxStrength: 0.3,
    mixBlendMode: 'screen'
  };

  class FloatingLines {
    constructor(container, config = {}) {
      this.config = { ...defaultConfig, ...config };
      this.container = container;
      this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
      this.time = 0;
      this.animationId = null;
      this.materials = [];
      this.init();
    }

    init() {
      const { width, height } = this.getSize();
      
      // Scene setup
      this.scene = new THREE.Scene();
      
      // Use perspective camera for 3D depth effect
      this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
      this.camera.position.z = 15;

      // Renderer with transparency
      this.renderer = new THREE.WebGLRenderer({ 
        antialias: true, 
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setClearColor(0x000000, 0);
      
      this.container.appendChild(this.renderer.domElement);
      this.canvas = this.renderer.domElement;
      this.canvas.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: -1;
        pointer-events: none;
        mix-blend-mode: ${this.config.mixBlendMode};
      `;

      this.createWaves();
      this.bindEvents();
      this.animate();
    }

    getSize() {
      return {
        width: window.innerWidth,
        height: window.innerHeight
      };
    }

    createWaves() {
      const { lineCount, lineDistance, enabledWaves } = this.config;
      const gradients = this.config.linesGradient || defaultConfig.linesGradient;
      
      const waveConfigs = [];
      
      if (enabledWaves.includes('top')) {
        waveConfigs.push({
          name: 'top',
          position: this.config.topWavePosition || defaultConfig.topWavePosition,
          count: Array.isArray(lineCount) ? lineCount[0] : lineCount,
          distance: Array.isArray(lineDistance) ? lineDistance[0] : lineDistance
        });
      }
      
      if (enabledWaves.includes('middle')) {
        waveConfigs.push({
          name: 'middle',
          position: this.config.middleWavePosition || defaultConfig.middleWavePosition,
          count: Array.isArray(lineCount) ? (lineCount[1] || lineCount[0]): lineCount,
          distance: Array.isArray(lineDistance) ? (lineDistance[1] || lineDistance[0]) : lineDistance
        });
      }
      
      if (enabledWaves.includes('bottom')) {
        waveConfigs.push({
          name: 'bottom',
          position: this.config.bottomWavePosition || defaultConfig.bottomWavePosition,
          count: Array.isArray(lineCount) ? (lineCount[2] || lineCount[0]) : lineCount,
          distance: Array.isArray(lineDistance) ? (lineDistance[2] || lineDistance[0]) : lineDistance
        });
      }

      waveConfigs.forEach((waveConfig, waveIndex) => {
        this.createWaveLayer(waveConfig, waveIndex, gradients);
      });
    }

    createWaveLayer(config, waveIndex, gradients) {
      const { position, count, distance } = config;
      
      for (let i = 0; i < count; i++) {
        // Create curve points for smooth wave
        const points = [];
        const segments = 128;
        const width = 40;
        
        for (let j = 0; j <= segments; j++) {
          const t = j / segments;
          const x = (t - 0.5) * width;
          points.push(new THREE.Vector3(x, 0, 0));
        }
        
        // Create smooth curve
        const curve = new THREE.CatmullRomCurve3(points);
        const tubeGeometry = new THREE.TubeGeometry(curve, segments, 0.015, 4, false);
        
        // Cycle through gradient colors
        const colorIndex = (waveIndex * count + i) % gradients.length;
        const baseColor = new THREE.Color(gradients[colorIndex]);
        
        // Create shader material
        const material = new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uWaveAmplitude: { value: 0.3 + Math.random() * 0.2 },
            uWaveFrequency: { value: 0.3 + Math.random() * 0.2 },
            uWaveSpeed: { value: 0.5 + Math.random() * 0.5 },
            uBendStrength: { value: this.config.bendStrength },
            uMouse: { value: new THREE.Vector2(0, 0) },
            uMouseInfluence: { value: this.config.bendRadius },
            uColor: { value: baseColor },
            uOpacity: { value: 0.4 - (i * 0.02) },
            uGlow: { value: 0.5 + Math.random() * 0.3 }
          },
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        
        this.materials.push(material);
        
        // Create mesh
        const mesh = new THREE.Mesh(tubeGeometry, material);
        
        // Position the wave
        mesh.position.x = position.x;
        mesh.position.y = position.y + (i - count / 2) * (distance * 0.08);
        mesh.position.z = waveIndex * 2 - 2;
        mesh.rotation.z = position.rotate || 0;
        
        // Store base position for animation
        mesh.userData = {
          baseY: mesh.position.y,
          baseX: mesh.position.x,
          waveIndex: waveIndex,
          lineIndex: i
        };
        
        this.scene.add(mesh);
      }
    }

    bindEvents() {
      window.addEventListener('resize', () => this.onResize());
      
      if (this.config.interactive) {
        window.addEventListener('mousemove', (e) => this.onMouseMove(e));
        window.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: true });
        window.addEventListener('touchstart', (e) => this.onTouchMove(e), { passive: true });
      }
    }

    onResize() {
      const { width, height } = this.getSize();
      
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    }

    onMouseMove(e) {
      this.mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    }

    onTouchMove(e) {
      if (e.touches.length > 0) {
        this.mouse.targetX = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
        this.mouse.targetY = -(e.touches[0].clientY / window.innerHeight) * 2 + 1;
      }
    }

    animate() {
      const speed = this.config.animationSpeed;
      this.time += 0.016 * speed;

      // Smooth mouse interpolation
      const damping = this.config.mouseDamping;
      this.mouse.x += (this.mouse.targetX - this.mouse.x) * damping;
      this.mouse.y += (this.mouse.targetY - this.mouse.y) * damping;

      // Update all materials and meshes
      const mouseVec = new THREE.Vector2(this.mouse.x, this.mouse.y);
      
      this.scene.children.forEach((mesh) => {
        if (!(mesh instanceof THREE.Mesh)) return;
        
        const material = mesh.material;
        if (!material.uniforms) return;
        
        // Update shader uniforms
        material.uniforms.uTime.value = this.time;
        material.uniforms.uMouse.value = mouseVec;
        
        // Parallax effect
        if (this.config.parallax) {
          const { parallaxStrength } = this.config;
          const userData = mesh.userData;
          
          mesh.position.x = userData.baseX + this.mouse.x * parallaxStrength * (1 + userData.lineIndex * 0.1);
          mesh.position.y = userData.baseY + this.mouse.y * parallaxStrength * 0.3;
          
          // Subtle rotation based on mouse
          const targetRotation = (userData.waveIndex === 2 ? -0.5 : 0) + this.mouse.x * parallaxStrength * 0.05;
          mesh.rotation.z += (targetRotation - mesh.rotation.z) * 0.05;
        }
      });

      this.renderer.render(this.scene, this.camera);
      this.animationId = requestAnimationFrame(() => this.animate());
    }

    destroy() {
      if (this.animationId) {
        cancelAnimationFrame(this.animationId);
      }
      
      // Dispose materials and geometries
      this.scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(m => m.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      
      this.renderer.dispose();
      
      if (this.canvas && this.canvas.parentNode) {
        this.canvas.parentNode.removeChild(this.canvas);
      }
    }
  }

  // Auto-initialize
  function init() {
    if (typeof THREE === 'undefined') {
      console.error('Floating Lines requires Three.js');
      return;
    }

    // Remove existing instance
    const existing = document.getElementById('floating-lines-container');
    if (existing) existing.remove();

    const container = document.createElement('div');
    container.id = 'floating-lines-container';
    container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      z-index: -1;
    `;
    document.body.insertBefore(container, document.body.firstChild);

    const config = window.floatingLinesConfig || {};
    return new FloatingLines(container, config);
  }

  // Load Three.js from CDN
  function loadThreeAndInit() {
    if (typeof THREE !== 'undefined') {
      init();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = init;
    script.onerror = () => console.error('Failed to load Three.js');
    document.head.appendChild(script);
  }

  // Expose to global scope
  window.FloatingLines = FloatingLines;
  window.initFloatingLines = loadThreeAndInit;

  // Auto-init
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadThreeAndInit);
  } else {
    loadThreeAndInit();
  }
})();
