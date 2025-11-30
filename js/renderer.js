
import * as M4 from './m4.js';
// Shaders: triangles (cube) and lines (helpers)

// Vertex shader for triangles
const vsTri=`
attribute vec3 aPos;
attribute vec3 aCol;
uniform mat4 uM, uV, uP;
varying vec3 vC;
void main(){ vC=aCol; gl_Position = uP * uV * uM * vec4(aPos,1.0); }
`;
// Fragment shader for triangles
const fsTri=`
precision mediump float;
varying vec3 vC;
void main(){ gl_FragColor = vec4(vC,1.0); }
`;
// Vertex shader for lines (axes, frustum, curve, polygon, points)
const vsLine=`
attribute vec3 aPos;
attribute vec3 aCol;
uniform mat4 uM, uV, uP;
varying vec3 vC;
void main(){ vC=aCol; gl_Position = uP * uV * uM * vec4(aPos,1.0); }
`;
// Fragment shader for lines
const fsLine=`
precision mediump float;
varying vec3 vC;
void main(){ gl_FragColor = vec4(vC,1.0); }
`;

// Compile + link a shader program 
function prog(gl,vs,fs){
  const v=gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(v,vs); gl.compileShader(v);
  const f=gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(f,fs); gl.compileShader(f);
  const p=gl.createProgram(); gl.attachShader(p,v); gl.attachShader(p,f); gl.linkProgram(p);
  return p;
}

export class Renderer{
  constructor(gl){
    // Init programs, locations, buffers, and defaults
    this.gl=gl;
    this.pTri=prog(gl,vsTri,fsTri);
    this.pLine=prog(gl,vsLine,fsLine);
    this.locTri={
      aPos:gl.getAttribLocation(this.pTri,"aPos"),
      aCol:gl.getAttribLocation(this.pTri,"aCol"),
      uM:gl.getUniformLocation(this.pTri,"uM"),
      uV:gl.getUniformLocation(this.pTri,"uV"),
      uP:gl.getUniformLocation(this.pTri,"uP")
    };
    this.locLine={
      aPos:gl.getAttribLocation(this.pLine,"aPos"),
      aCol:gl.getAttribLocation(this.pLine,"aCol"),
      uM:gl.getUniformLocation(this.pLine,"uM"),
      uV:gl.getUniformLocation(this.pLine,"uV"),
      uP:gl.getUniformLocation(this.pLine,"uP")
    };
    this.initCube();
    this.initAxes();
    this.initFrustum();
    this.initDynamic();
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.06,0.09,0.12,1);
    this.V=M4.identity();
    this.P=M4.identity();
    this.opts={
      showAxes:false,
      showFrustum:false,
      showNDC:false,
      showCurve:false,
      showCtrlPoly:false,
      showCtrlPts:false,
      fov:60,
      aspect:1,
      near:0.1,
      far:100,
      projType:'persp',
      orthoSize:2.0
    };
  }

  // Build cube geometry (VBO) and per-face colors
  initCube(){
    const gl=this.gl;
    const idx=[0,1,2, 0,2,3, 1,5,6, 1,6,2, 5,4,7, 5,7,6, 4,0,3, 4,3,7, 3,2,6, 3,6,7, 4,5,1, 4,1,0];
    const pos8=new Float32Array([
      -1,-1, 1,  1,-1, 1,  1, 1, 1, -1, 1, 1,
      -1,-1,-1,  1,-1,-1,  1, 1,-1, -1, 1,-1
    ]);
    const v=new Float32Array(3*36);
    for(let i=0;i<36;++i){ const id=idx[i]; v[3*i]=pos8[3*id]; v[3*i+1]=pos8[3*id+1]; v[3*i+2]=pos8[3*id+2]; }
    const cTop=[0.75,0.90,1.00], cLeft=[0.55,0.85,0.66], cRight=[0.44,0.55,1.00], cFront=[0.82,0.82,0.90], cBack=[0.92,0.82,0.60];
    const faceCols=[cFront,cFront,cRight,cRight,cBack,cBack,cLeft,cLeft,cTop,cTop,cFront,cFront];
    const cols=[];
    for(let f=0;f<12;++f){ for(let i=0;i<3;++i){ cols.push(...faceCols[f]); } }
    this.cubeVBO=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.cubeVBO); gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
    this.cubeCol=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.cubeCol); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cols),gl.STATIC_DRAW);
    this.cubeCount=36;
  }

  // World axes: X (red), Y (green), Z (blue)
  initAxes(){
    const gl=this.gl;
    const s=2.0;
    const pos=new Float32Array([
      0,0,0,  s,0,0,
      0,0,0,  0,s,0,
      0,0,0,  0,0,-s
    ]);
    const col=new Float32Array([
      1,0,0, 1,0,0,
      0,1,0, 0,1,0,
      0,0,1, 0,0,1
    ]);
    this.axesVBO=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.axesVBO); gl.bufferData(gl.ARRAY_BUFFER,pos,gl.STATIC_DRAW);
    this.axesCBO=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.axesCBO); gl.bufferData(gl.ARRAY_BUFFER,col,gl.STATIC_DRAW);
    this.axesCount=6;
  }

  // Allocate frustum buffers 
  initFrustum(){
    const gl=this.gl;
    this.frPos=gl.createBuffer();
    this.frCol=gl.createBuffer();
    this.frCount=0;
  }

  // Buffers for Bézier curve, control polygon, and control-point crosses
  initDynamic(){
    const gl=this.gl;
    this.bezPos=gl.createBuffer(); this.bezCol=gl.createBuffer(); this.bezCount=0;
    this.polyPos=gl.createBuffer(); this.polyCol=gl.createBuffer(); this.polyCount=0;
    this.ptPos=gl.createBuffer(); this.ptCol=gl.createBuffer(); this.ptCount=0;
  }

  // Resize canvas for device pixel ratio and set viewport
  resize(){
    const gl=this.gl, c=gl.canvas;
    const dpr=Math.max(1,window.devicePixelRatio||1);
    const w=Math.floor(c.clientWidth*dpr), h=Math.floor(c.clientHeight*dpr);
    if(c.width!==w||c.height!==h){ c.width=w; c.height=h; }
    gl.viewport(0,0,c.width,c.height);
  }

  // Set view matrix
  setView(V){ this.V=V; }
  // Set projection matrix
  setProj(P){ this.P=P; }
  // Merge options and refresh frustum buffers
  setOptions(o){ this.opts={...this.opts,...o}; this.updateFrustumBuffers(); }

  // Recompute frustum edge lines from current projection/near/far
  updateFrustumBuffers(){
    // Orthographic uses box at near/far; perspective uses scaled planes 
    const gl=this.gl;
    const aspect=this.opts.aspect, n=this.opts.near, f=this.opts.far;
    let corners;
    if(this.opts.projType==='ortho'){
      const s=this.opts.orthoSize;
      const l=-s*aspect, r=s*aspect, b=-s, t=s;
      corners=[
        l,b,-n,  r,b,-n,  r,t,-n,  l,t,-n,
        l,b,-f,  r,b,-f,  r,t,-f,  l,t,-f
      ];
    }else{
      const tn=Math.tan((this.opts.fov*Math.PI/180)/2);
      const hn=n*tn, wn=hn*aspect, hf=f*tn, wf=hf*aspect;
      corners=[
        -wn,-hn,-n,  wn,-hn,-n,  wn, hn,-n, -wn, hn,-n,
        -wf,-hf,-f,  wf,-hf,-f,  wf, hf,-f, -wf, hf,-f
      ];
    }
    const L=[0,1,1,2,2,3,3,0, 4,5,5,6,6,7,7,4, 0,4,1,5,2,6,3,7];
    const pos=new Float32Array(3*L.length);
    for(let i=0;i<L.length;++i){ const id=L[i]; pos[3*i]=corners[3*id]; pos[3*i+1]=corners[3*id+1]; pos[3*i+2]=corners[3*id+2]; }
    const col=new Float32Array(pos.length);
    for(let i=0;i<col.length;i+=3){ col[i]=0.92; col[i+1]=0.92; col[i+2]=0.92; }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.frPos); gl.bufferData(gl.ARRAY_BUFFER,pos,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.frCol); gl.bufferData(gl.ARRAY_BUFFER,col,gl.DYNAMIC_DRAW);
    this.frCount=L.length;
  }

  
  setBezier(curve,poly,points){
    const gl=this.gl;
    if(curve){
      const n=curve.length/3; const col=new Float32Array(3*n); for(let i=0;i<col.length;i+=3){ col[i]=1; col[i+1]=1; col[i+2]=1; }
      gl.bindBuffer(gl.ARRAY_BUFFER,this.bezPos); gl.bufferData(gl.ARRAY_BUFFER,curve,gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.bezCol); gl.bufferData(gl.ARRAY_BUFFER,col,gl.DYNAMIC_DRAW);
      this.bezCount=n;
    } else this.bezCount=0;
    if(poly){
      const n=poly.length/3; const col=new Float32Array(3*n); for(let i=0;i<col.length;i+=3){ col[i]=1; col[i+1]=0.9; col[i+2]=0.3; }
      gl.bindBuffer(gl.ARRAY_BUFFER,this.polyPos); gl.bufferData(gl.ARRAY_BUFFER,poly,gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.polyCol); gl.bufferData(gl.ARRAY_BUFFER,col,gl.DYNAMIC_DRAW);
      this.polyCount=n;
    } else this.polyCount=0;
    if(points){
      const n=points.length/3; const col=new Float32Array(3*n); for(let i=0;i<col.length;i+=3){ col[i]=1; col[i+1]=1; col[i+2]=1; }
      this.ptCount=n;
      gl.bindBuffer(gl.ARRAY_BUFFER,this.ptPos); gl.bufferData(gl.ARRAY_BUFFER,points,gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.ptCol); gl.bufferData(gl.ARRAY_BUFFER,col,gl.DYNAMIC_DRAW);
    } else this.ptCount=0;
  }

  // Draw the cube with the triangle program
  drawCube(M){
    const gl=this.gl;
    gl.useProgram(this.pTri);
    gl.uniformMatrix4fv(this.locTri.uM,false,M);
    gl.uniformMatrix4fv(this.locTri.uV,false,this.V);
    gl.uniformMatrix4fv(this.locTri.uP,false,this.P);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.cubeVBO);
    gl.enableVertexAttribArray(this.locTri.aPos);
    gl.vertexAttribPointer(this.locTri.aPos,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.cubeCol);
    gl.enableVertexAttribArray(this.locTri.aCol);
    gl.vertexAttribPointer(this.locTri.aCol,3,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,this.cubeCount);
  }

  // Draw arbitrary line data with the line program
  drawLines(pos,col,count,M,prim){
    const gl=this.gl;
    gl.useProgram(this.pLine);
    gl.uniformMatrix4fv(this.locLine.uM,false,M);
    gl.uniformMatrix4fv(this.locLine.uV,false,this.V);
    gl.uniformMatrix4fv(this.locLine.uP,false,this.P);
    gl.bindBuffer(gl.ARRAY_BUFFER,pos);
    gl.enableVertexAttribArray(this.locLine.aPos);
    gl.vertexAttribPointer(this.locLine.aPos,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,col);
    gl.enableVertexAttribArray(this.locLine.aCol);
    gl.vertexAttribPointer(this.locLine.aCol,3,gl.FLOAT,false,0,0);
    gl.drawArrays(prim||gl.LINES,0,count);
  }

  
  draw(M){
    const gl=this.gl;
    this.resize();
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    this.drawCube(M);

    
    const hadDepth1=gl.isEnabled(gl.DEPTH_TEST);
    gl.disable(gl.DEPTH_TEST);
    const oM=M;
    if(this.bezCount>0 && this.opts.showCurve)     this.drawLines(this.bezPos,this.bezCol,this.bezCount,oM,gl.LINE_STRIP);
    if(this.polyCount>0 && this.opts.showCtrlPoly) this.drawLines(this.polyPos,this.polyCol,this.polyCount,oM,gl.LINE_STRIP);
    if(this.ptCount>0 && this.opts.showCtrlPts)    this.drawLines(this.ptPos,this.ptCol,this.ptCount,oM,gl.LINES);
    if(hadDepth1) gl.enable(gl.DEPTH_TEST);

    // Draw axes/frustum in camera space so they track the viewer
    const invV = M4.invert(this.V);
    const hadDepth2 = gl.isEnabled(gl.DEPTH_TEST);
    gl.disable(gl.DEPTH_TEST);
    const camShift = M4.translate(0,0,-Math.max(0.001, this.opts.near*1.2));
    if(this.opts.showAxes)    this.drawLines(this.axesVBO,this.axesCBO,this.axesCount,M4.multiply(invV,camShift),gl.LINES);
    if(this.opts.showFrustum) this.drawLines(this.frPos,this.frCol,this.frCount,invV,gl.LINES);
    if(hadDepth2) gl.enable(gl.DEPTH_TEST);
  }
}