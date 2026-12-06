/* Student Education Flow — animated AI Robot Mentor.
 * The EXACT source illustration is preserved and animated in place. WebGL
 * performs tiny localized image-space deformations in the headset, hands,
 * and book; an aligned SVG adds independently rotating dial light, orbital
 * accents and book/hand energy trails. Not a rigged 3D character model.
 */
(() => {
  'use strict';
  const panel = document.getElementById('sef-showcase');
  const art = document.getElementById('sef-mentor-art');
  const canvas = document.getElementById('sef-mentor-motion-canvas');
  const image = document.getElementById('sef-mentor-image');
  const login = document.getElementById('login-screen');
  if (!panel || !art || !canvas || !image || !login) return;

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mouseX = 0, mouseY = 0, currentX = 0, currentY = 0;
  let animationFrame = null;
  let lastTime = 0;
  let gl = null;
  let shaderProgram = null;
  let texture = null;
  let uniforms = null;
  let gpuReady = false;
  let startTime = performance.now();
  // These elements are aligned to the 1672 x 941 source PNG. Updates occur in
  // actual SVG coordinates, so rotation remains visible even when WebGL fails.
  const clockDial = document.getElementById('sef-mentor-headset-clockwise');
  const counterDial = document.getElementById('sef-mentor-headset-counter');
  const backWheel = document.getElementById('sef-mentor-back-wheel');
  const backOrb1 = document.getElementById('sef-mentor-back-orb-1');
  const backOrb2 = document.getElementById('sef-mentor-back-orb-2');
  const backOrb3 = document.getElementById('sef-mentor-back-orb-3');
  const backAura = document.querySelector('.sef-mentor-back-aura');
  const baseOuter = document.getElementById('sef-mentor-base-outer');
  const baseMid = document.getElementById('sef-mentor-base-mid');
  const baseInner = document.getElementById('sef-mentor-base-inner');
  const baseHalo = document.getElementById('sef-mentor-blue-halo');
  const baseRipple = document.getElementById('sef-mentor-base-ripple');
  const baseSparks = [...document.querySelectorAll('#sef-mentor-base-sparks circle')];
  const baseBeads = [...document.querySelectorAll('#sef-mentor-base-beads circle')];

  const TAU = Math.PI * 2;
  function animateDialAndFloor(now) {
    // Clockwise in screen coordinates (SVG Y grows downward): ~3 seconds/revolution.
    const t = now * 0.001;
    if (clockDial) clockDial.setAttribute('transform',`rotate(${(t*124)%360} 1299 186)`);
    if (counterDial) counterDial.setAttribute('transform',`rotate(${(-t*61)%360} 1299 186)`);
    if (backWheel) backWheel.setAttribute('transform',`rotate(${(t*110)%360} 1292 266)`);
    if (backAura) backAura.setAttribute('transform',`rotate(${(-t*28)%360} 1292 266)`);
    // Independent moving orbiters make the large background dial obviously alive.
    if (backOrb1) {
      const a = t*1.92;
      backOrb1.setAttribute('cx',(1292 + 233*Math.cos(a)).toFixed(1));
      backOrb1.setAttribute('cy',(266 + 233*Math.sin(a)).toFixed(1));
      backOrb1.setAttribute('opacity',(.72 + .26*(.5+.5*Math.sin(a*1.6))).toFixed(2));
    }
    if (backOrb2) {
      const a = -t*1.34 + 1.2;
      backOrb2.setAttribute('cx',(1292 + 254*Math.cos(a)).toFixed(1));
      backOrb2.setAttribute('cy',(266 + 254*Math.sin(a)).toFixed(1));
      backOrb2.setAttribute('opacity',(.55 + .24*(.5+.5*Math.sin(a*1.8))).toFixed(2));
    }
    if (backOrb3) {
      const a = t*2.28 + 2.3;
      backOrb3.setAttribute('cx',(1292 + 212*Math.cos(a)).toFixed(1));
      backOrb3.setAttribute('cy',(266 + 212*Math.sin(a)).toFixed(1));
      backOrb3.setAttribute('opacity',(.44 + .26*(.5+.5*Math.sin(a*1.7))).toFixed(2));
    }

    // Real traveling energy along the stationary elliptical rings, not a
    // static glow with only an opacity animation.
    if (baseOuter) baseOuter.setAttribute('stroke-dashoffset',String((-t*230)%1030));
    if (baseMid) baseMid.setAttribute('stroke-dashoffset',String((t*185)%965));
    if (baseInner) baseInner.setAttribute('stroke-dashoffset',String((-t*160)%550));

    const swell = .5 + .5*Math.sin(t*3.8);
    if (baseHalo) {
      baseHalo.setAttribute('rx',(158 + 18*swell).toFixed(1));
      baseHalo.setAttribute('ry',(32 + 8*swell).toFixed(1));
      baseHalo.setAttribute('opacity',(.55 + .27*swell).toFixed(2));
    }
    if (baseRipple) {
      baseRipple.setAttribute('rx',(222 + 32*swell).toFixed(1));
      baseRipple.setAttribute('ry',(27 + 9*swell).toFixed(1));
      baseRipple.setAttribute('opacity',(.16 + .24*(1-swell)).toFixed(2));
    }
    // Bright points trace each ring: the motion is obvious in a few frames.
    for (let i=0; i<baseBeads.length; i++) {
      const a=t*(i===1? -2.9 : 3.7)+i*TAU/3;
      const x=1142 + (i===1?255:312)*Math.cos(a);
      const y=(i===1?816:807) + (i===1?34:49)*Math.sin(a);
      baseBeads[i].setAttribute('cx',x.toFixed(1));
      baseBeads[i].setAttribute('cy',y.toFixed(1));
      baseBeads[i].setAttribute('opacity',(.62+.35*(.5+.5*Math.sin(a))).toFixed(2));
    }
    // Particles rise outward from the power core; each resets seamlessly.
    for (let i=0; i<baseSparks.length; i++) {
      const progress=((t*.55+i/6)%1+1)%1;
      const sway=Math.sin(t*2.0+i*2.3)*9;
      const x=1145+(i-2.5)*24+sway;
      const y=817-progress*(75 + (i%3)*16);
      baseSparks[i].setAttribute('cx',x.toFixed(1));
      baseSparks[i].setAttribute('cy',y.toFixed(1));
      baseSparks[i].setAttribute('opacity',(.66*(1-progress)).toFixed(2));
    }
  }

  const vertexShaderSource = `
    attribute vec2 aPosition;
    void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
  `;
  const fragmentShaderSource = `
    precision highp float;
    uniform sampler2D uTexture;
    uniform vec2 uCanvasSize;
    uniform vec2 uOriginalSize;
    uniform float uTime;
    const float PI = 3.14159265359;

    float softEllipse(vec2 xy, vec2 center, vec2 radius) {
      vec2 d = (xy - center) / radius;
      return exp(-2.5 * dot(d, d));
    }
    mat2 rotate2D(float angle) {
      float c = cos(angle), s = sin(angle);
      return mat2(c, s, -s, c);
    }
    void main() {
      // Fit the exact illustration as object-fit: contain, preserving its ratio.
      float fit = min(uCanvasSize.x/uOriginalSize.x, uCanvasSize.y/uOriginalSize.y);
      vec2 imageSize = uOriginalSize * fit;
      vec2 offset = (uCanvasSize - imageSize) * 0.5;
      vec2 visibleUV = (gl_FragCoord.xy - offset) / imageSize;
      if(visibleUV.x < 0.0 || visibleUV.y < 0.0 || visibleUV.x > 1.0 || visibleUV.y > 1.0) discard;
      vec2 xy = vec2(visibleUV.x, 1.0-visibleUV.y);

      // Rotate textured concentric parts of the illuminated circular ear dial.
      // The transition is feathered to keep the rest of the robot unchanged.
      vec2 center = vec2(1299.0/1672.0, 186.0/941.0);
      vec2 dialPixels = (xy-center)*uOriginalSize;
      float r = length(dialPixels);
      float rim = smoothstep(13.0, 27.0, r) * (1.0-smoothstep(56.0, 64.0, r));
      vec2 spun = center + (rotate2D(-uTime*0.70)*dialPixels)/uOriginalSize;
      xy = mix(xy, spun, rim*0.94);

      // A gentle rise/fall of the left hand and the right supporting palm.
      // Maximum displacement <7 original pixels; nearby pixels move smoothly.
      float leftHand = softEllipse(xy, vec2(748.0/1672.0, 639.0/941.0), vec2(.090,.092));
      float rightHand = softEllipse(xy, vec2(974.0/1672.0, 650.0/941.0), vec2(.108,.093));
      xy.x += leftHand  * (0.0029*sin(uTime*2.25) + 0.0013*sin(uTime*1.55));
      xy.y += leftHand  * (0.0055*sin(uTime*2.10 + .7));
      xy.x += rightHand * (-0.0026*sin(uTime*2.15 + 1.0));
      xy.y += rightHand * (0.0057*sin(uTime*2.08 + 2.2));

      // More natural floating for the open book and graduation cap above it.
      float book = softEllipse(xy, vec2(884.0/1672.0, 519.0/941.0), vec2(.195,.155));
      float leftPage  = softEllipse(xy, vec2(728.0/1672.0, 464.0/941.0), vec2(.060,.058));
      float rightPage = softEllipse(xy, vec2(1040.0/1672.0, 454.0/941.0), vec2(.064,.056));
      float cap = softEllipse(xy, vec2(889.0/1672.0, 333.0/941.0), vec2(.100,.078));
      float bookFloat = 0.0045*sin(uTime*2.10+0.25) + 0.0014*sin(uTime*3.8+1.2);
      xy.y += book * bookFloat;
      xy.x += book * 0.0014*sin(uTime*1.85+0.6);
      xy.y += 0.0034*sin(uTime*3.45+xy.x*13.0)*(leftPage + rightPage);
      // The cap hovers with a slightly different phase so it feels independently suspended.
      xy.y += cap * (0.0052*sin(uTime*1.95+1.4) + 0.0016*sin(uTime*3.2));
      xy.x += cap * 0.0017*sin(uTime*1.48+0.4);

      xy = clamp(xy, vec2(0.001), vec2(0.999));
      gl_FragColor = vec4(texture2D(uTexture, vec2(xy.x, 1.0-xy.y)).rgb, 1.0);
    }
  `;

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message || 'Could not compile motion shader');
    }
    return shader;
  }

  function configureGPU() {
    try {
      gl = canvas.getContext('webgl', {
        alpha:true, antialias:false, depth:false, stencil:false,
        premultipliedAlpha:false, preserveDrawingBuffer:false,
        powerPreference:'low-power'
      });
      if (!gl) return;
      const vertex = compileShader(gl.VERTEX_SHADER, vertexShaderSource);
      const fragment = compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
      shaderProgram = gl.createProgram();
      gl.attachShader(shaderProgram, vertex);
      gl.attachShader(shaderProgram, fragment);
      gl.linkProgram(shaderProgram);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(shaderProgram));
      gl.useProgram(shaderProgram);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(shaderProgram, 'aPosition');
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
      texture=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      uniforms = {
        canvas:gl.getUniformLocation(shaderProgram,'uCanvasSize'),
        source:gl.getUniformLocation(shaderProgram,'uOriginalSize'),
        time:gl.getUniformLocation(shaderProgram,'uTime'),
        texture:gl.getUniformLocation(shaderProgram,'uTexture')
      };
      gl.uniform1i(uniforms.texture,0);
      gl.uniform2f(uniforms.source, image.naturalWidth, image.naturalHeight);
      gpuReady=true;
    } catch (error) {
      console.warn('AI Robot Mentor animation: displaying original image fallback.',error);
      gpuReady=false;
      art.classList.remove('sef-mentor-gpu-ready');
    }
  }

  function draw(time) {
    if (!gpuReady || !gl || gl.isContextLost()) return;
    const rect=art.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const density=Math.min(window.devicePixelRatio||1,1.5);
    const width=Math.max(1,Math.round(rect.width*density));
    const height=Math.max(1,Math.round(rect.height*density));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);}
    gl.useProgram(shaderProgram);
    gl.uniform2f(uniforms.canvas,width,height);
    gl.uniform1f(uniforms.time,time);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if (!art.classList.contains('sef-mentor-gpu-ready')) art.classList.add('sef-mentor-gpu-ready');
  }

  function isVisible() {
    return !preference.matches && !login.classList.contains('hidden') && !document.hidden;
  }

  function tick(now) {
    animationFrame=null;
    if (!isVisible()) return;
    currentX+=(mouseX-currentX)*.16;
    currentY+=(mouseY-currentY)*.16;
    const floatY=Math.sin(now/1000)*5.1;
    animateDialAndFloor(now);
    art.style.setProperty('--mentor-x', `${(currentX*12).toFixed(2)}px`);
    art.style.setProperty('--mentor-y', `${(currentY*8+floatY).toFixed(2)}px`);
    // The light weight 30fps shader runs only while the login view is active.
    if(now-lastTime>16){lastTime=now;draw((now-startTime)/1000);}
    animationFrame=requestAnimationFrame(tick);
  }
  function stop(){if(animationFrame!==null){cancelAnimationFrame(animationFrame);animationFrame=null;}}
  function start(){if(isVisible()&&animationFrame===null){startTime=performance.now() - (lastTime?lastTime:0);animationFrame=requestAnimationFrame(tick);}}

  panel.addEventListener('pointermove',event=>{
    const bounds=panel.getBoundingClientRect();
    mouseX=Math.max(-1,Math.min(1,(event.clientX-bounds.left-bounds.width/2)/(bounds.width/2)));
    mouseY=Math.max(-1,Math.min(1,(event.clientY-bounds.top-bounds.height/2)/(bounds.height/2)));
  },{passive:true});
  panel.addEventListener('pointerleave',()=>{mouseX=0;mouseY=0});
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  window.addEventListener('sef:authenticated',stop);
  window.addEventListener('sef:signed-out',start);
  preference.addEventListener('change',()=>{
    if (preference.matches) {
      stop();
      art.classList.remove('sef-mentor-gpu-ready');
      art.style.removeProperty('--mentor-x');
      art.style.removeProperty('--mentor-y');
    } else start();
  });
  canvas.addEventListener('webglcontextlost', event=>{
    event.preventDefault();gpuReady=false;
    art.classList.remove('sef-mentor-gpu-ready');stop();
  });
  canvas.addEventListener('webglcontextrestored',()=>{configureGPU();start();});
  function initialize(){
    if(!image.complete||!image.naturalWidth)return;
    if(!preference.matches) configureGPU();
    start();
  }
  if(image.complete&&image.naturalWidth) initialize();
  else image.addEventListener('load',initialize,{once:true});
})();
