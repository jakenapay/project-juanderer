  const THREE = window.THREE;
  const brandColor=h=>new THREE.Color(h).convertSRGBToLinear();   // brand hex → scene colour, so a logo-orange shirt renders as that orange, not washed out

  const SKY=0xd8e3f2, GROUND=0xc5c8ca, GRID=0xaeb1b3, CREAM=0xf4efe6;
  const PASTELS=[0xf6a192,0x8fd4c1,0xffd683,0xa3b4f0,0xe6a3d9,0x9ed5e0,0xf4c08a];

  // ---- renderer / scene / camera ----
  // anti-aliasing is always on (it can only be chosen when the renderer is created)
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.25));   // the real ratio is set in 40-settings-save.js (basePR)
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;   // low shadows (fixed, see 40-settings-save.js)
  renderer.outputEncoding=THREE.sRGBEncoding;
  document.body.appendChild(renderer.domElement);

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(SKY);
  scene.fog=new THREE.Fog(SKY,62,138);   // tuned so chunks fade in before they pop
  const camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,0.1,500);

  const hemi=new THREE.HemisphereLight(0xffffff,GROUND,0.75); scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xfff4e0,1.05);
  sun.position.set(24,40,18); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024);
  const sd=40; Object.assign(sun.shadow.camera,{left:-sd,right:sd,top:sd,bottom:-sd,near:1,far:110});
  sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.03; scene.add(sun,sun.target);

