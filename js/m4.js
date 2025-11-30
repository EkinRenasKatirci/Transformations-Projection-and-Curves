
// 4x4 identity matrix.
export function identity(){
  return new Float32Array([
    1,0,0,0,
    0,1,0,0,
    0,0,1,0,
    0,0,0,1
  ]);
}

// Matrix multiply (column-major): c = a * b.
export function multiply(a,b){
  const c=new Float32Array(16);
  for(let j=0;j<4;++j){
    for(let i=0;i<4;++i){
      let s=0.0;
      for(let k=0;k<4;++k) s+=a[i+4*k]*b[k+4*j];
      c[i+4*j]=s;
    }
  }
  return c;
}

// Translation T(tx,ty,tz).
export function translate(tx,ty,tz){
  const out=identity();
  out[12]=tx; out[13]=ty; out[14]=tz;
  return out;
}

// Non-uniform scale S(sx,sy,sz).
export function scale(sx,sy,sz){
  const out=new Float32Array(16);
  out[0]=sx; out[5]=sy; out[10]=sz; out[15]=1;
  return out;
}

// Right-handed rotation around +X by rad.
export function rotateX(rad){
  const c=Math.cos(rad), s=Math.sin(rad);
  return new Float32Array([
    1,0,0,0,
    0,c,s,0,
    0,-s,c,0,
    0,0,0,1
  ]);
}

// Right-handed rotation around +Y by rad.
export function rotateY(rad){
  const c=Math.cos(rad), s=Math.sin(rad);
  return new Float32Array([
    c,0,-s,0,
    0,1,0,0,
    s,0,c,0,
    0,0,0,1
  ]);
}

// Right-handed rotation around +Z by rad.
export function rotateZ(rad){
  const c=Math.cos(rad), s=Math.sin(rad);
  return new Float32Array([
    c,s,0,0,
    -s,c,0,0,
    0,0,1,0,
    0,0,0,1
  ]);
}

// Perspective projection (OpenGL clip space). fovRad is vertical FOV; aspect = w/h.
export function perspective(fovRad,aspect,near,far){
  const f=1/Math.tan(fovRad/2), nf=1/(near-far);
  const out=new Float32Array(16);
  out[0]=f/aspect; out[5]=f; out[10]=(far+near)*nf; out[11]=-1; out[14]=(2*far*near)*nf;
  return out;
}

// Orthographic projection with bounds l,r,b,t and near/far (OpenGL clip space).
export function orthographic(l,r,b,t,n,f){
  const out=new Float32Array(16);
  out[0]=2/(r-l); out[5]=2/(t-b); out[10]=2/(n-f); out[15]=1;
  out[12]=(l+r)/(l-r); out[13]=(b+t)/(b-t); out[14]=(n+f)/(n-f);
  return out;
}

// View matrix from eye(ex,ey,ez) to target(tx,ty,tz) with up(ux,uy,uz).
export function lookAt(ex,ey,ez, tx,ty,tz, ux,uy,uz){
  const zx=ex-tx, zy=ey-ty, zz=ez-tz;
  const zl=1/Math.hypot(zx,zy,zz);
  const zx2=zx*zl, zy2=zy*zl, zz2=zz*zl;
  const xx=uy*zz2-uz*zy2, xy=uz*zx2-ux*zz2, xz=ux*zy2-uy*zx2;
  const xl=1/Math.hypot(xx,xy,xz);
  const x0=xx*xl, x1=xy*xl, x2=xz*xl;
  const y0=zy2*x2-zz2*x1, y1=zz2*x0-zx2*x2, y2=zx2*x1-zy2*x0;
  const out=new Float32Array(16);
  out[0]=x0; out[4]=x1; out[8]=x2;  out[12]=-(x0*ex+x1*ey+x2*ez);
  out[1]=y0; out[5]=y1; out[9]=y2;  out[13]=-(y0*ex+y1*ey+y2*ez);
  out[2]=zx2;out[6]=zy2;out[10]=zz2;out[14]=-(zx2*ex+zy2*ey+zz2*ez);
  out[3]=0; out[7]=0; out[11]=0; out[15]=1;
  return out;
}

// Transpose of a 4x4 matrix.
export function transpose(m){
  const out = new Float32Array(16);
  out[0]=m[0];  out[1]=m[4];  out[2]=m[8];  out[3]=m[12];
  out[4]=m[1];  out[5]=m[5];  out[6]=m[9];  out[7]=m[13];
  out[8]=m[2];  out[9]=m[6];  out[10]=m[10]; out[11]=m[14];
  out[12]=m[3]; out[13]=m[7]; out[14]=m[11]; out[15]=m[15];
  return out;
}

export function invert(m){
  const a00=m[0], a01=m[1], a02=m[2], a03=m[3];
  const a10=m[4], a11=m[5], a12=m[6], a13=m[7];
  const a20=m[8], a21=m[9], a22=m[10], a23=m[11];
  const a30=m[12],a31=m[13],a32=m[14],a33=m[15];

// Inverse via adjugate/determinant.
  const b00 = a00*a11 - a01*a10;
  const b01 = a00*a12 - a02*a10;
  const b02 = a00*a13 - a03*a10;
  const b03 = a01*a12 - a02*a11;
  const b04 = a01*a13 - a03*a11;
  const b05 = a02*a13 - a03*a12;
  const b06 = a20*a31 - a21*a30;
  const b07 = a20*a32 - a22*a30;
  const b08 = a20*a33 - a23*a30;
  const b09 = a21*a32 - a22*a31;
  const b10 = a21*a33 - a23*a31;
  const b11 = a22*a33 - a23*a32;

// If singular, return identity.
  let det = b00*b11 - b01*b10 + b02*b09 + b03*b08 - b04*b07 + b05*b06;
  if (!det) return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  det = 1.0/det;

  const out = new Float32Array(16);
  out[0]  = ( a11*b11 - a12*b10 + a13*b09) * det;
  out[1]  = (-a01*b11 + a02*b10 - a03*b09) * det;
  out[2]  = ( a31*b05 - a32*b04 + a33*b03) * det;
  out[3]  = (-a21*b05 + a22*b04 - a23*b03) * det;
  out[4]  = (-a10*b11 + a12*b08 - a13*b07) * det;
  out[5]  = ( a00*b11 - a02*b08 + a03*b07) * det;
  out[6]  = (-a30*b05 + a32*b02 - a33*b01) * det;
  out[7]  = ( a20*b05 - a22*b02 + a23*b01) * det;
  out[8]  = ( a10*b10 - a11*b08 + a13*b06) * det;
  out[9]  = (-a00*b10 + a01*b08 - a03*b06) * det;
  out[10] = ( a30*b04 - a31*b02 + a33*b00) * det;
  out[11] = (-a20*b04 + a21*b02 - a23*b00) * det;
  out[12] = (-a10*b09 + a11*b07 - a12*b06) * det;
  out[13] = ( a00*b09 - a01*b07 + a02*b06) * det;
  out[14] = (-a30*b03 + a31*b01 - a32*b00) * det;
  out[15] = ( a20*b03 - a21*b01 + a22*b00) * det;
  return out;
}


export function toPrettyString(m,prec=3){
  const p=n=>(Math.abs(n)<1e-12?0:n).toFixed(prec);
  let rows=[];
  for(let r=0;r<4;++r) rows.push(`${p(m[r+0])}\t${p(m[r+4])}\t${p(m[r+8])}\t${p(m[r+12])}`);
  return rows.join('\n');
}