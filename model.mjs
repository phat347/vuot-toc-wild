// Front camera, y up. Mesh, UV coordinates, rigging and individual locks exported from Blender.
const {sin,cos,min,max,abs}=Math
export class Wild{
 constructor(bin,photo){
  const [n,m]=new Uint32Array(bin,0,2),s=new Int16Array(bin),b=new Uint8Array(bin)
  this.n=n;this.photo=photo;this.faces=new Uint16Array(bin,8+12*n,m)
  this.v=new Float32Array(n*3);this.rest=new Float32Array(n*3)
  this.uv=new Float32Array(n*2);this.weights=new Float32Array(n*4)
  for(let i=0;i<n;i++){
   let p=4+6*i
   for(let k=0;k<3;k++)this.rest[i*3+k]=s[p+k]/8000
   this.uv[i*2]=(s[p+3]&65535)/65535;this.uv[i*2+1]=(s[p+4]&65535)/65535
   let x=this.rest[i*3],y=this.rest[i*3+1]
   this.weights[i*4]=b[p*2+10]/255
   this.weights[i*4+1]=b[p*2+11]/255
   this.weights[i*4+2]=min(1,max(0,(.85-y)/2.9))
   this.weights[i*4+3]=cos(x*19+y*4)
  }
 }
 pose(yaw,pitch,tilt,left,right,joy,bob=0,breeze=0){
  const {rest:v,v:p,weights:w}=this,cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),ct=cos(tilt),st=sin(tilt)
  for(let i=0,k=0;i<this.n;i++,k+=3){
   let x=v[k],y=v[k+1],z=v[k+2],head=w[4*i],hair=w[4*i+1]
   if(hair>0){
    const side=x>0?1:-1,fall=w[4*i+2],curl=w[4*i+3],chain=side>0?right:left
    const f=fall*5,lo=min(4,f|0),t=f-lo
    const push=typeof chain==='number'?chain:chain[lo]*(1-t)+chain[lo+1]*t
    const swing=hair*push
    x+=side*swing*(.048+.22*fall+.029*curl)+hair*breeze*.086*fall
    y+=swing*(.032+.131*fall)+.016*side*hair*breeze*fall
    z+=swing*(.067+.23*fall+.045*curl)+hair*fall*.05*breeze
   }
   const rx=x*cy+z*sy,rz=z*cy-x*sy,py=y*cp-rz*sp
   p[k]=x+head*(rx*ct-py*st-x)
   p[k+1]=y+head*(py*ct+rx*st-y+bob+.012*joy)+.24*(1-head)*bob
   p[k+2]=z+head*(y*sp+rz*cp-z)
  }
 }
}
export function gpu(canvas,model){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true})
 if(!gl)return
 const program=gl.createProgram()
 for(const [type,source] of [[gl.VERTEX_SHADER,`#version 300 es
 in vec3 position;in vec2 texCoord;out vec2 uv;
 uniform vec3 frame;
 void main(){gl_Position=vec4(position.x*frame.x,position.y*frame.y+frame.z,-.4*position.z,1.);uv=texCoord;}`],
 [gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec2 uv;out vec4 pixel;uniform sampler2D albedo;
 void main(){vec4 a=texture(albedo,uv);if(a.a<.055)discard;pixel=vec4(a.rgb*a.a,a.a);}`]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link')
 gl.useProgram(program)
 const loc=gl.getUniformLocation(program,'frame')
 function attribute(slot,data,size,usage){
  const a=gl.getAttribLocation(program,slot),buf=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,usage)
  gl.vertexAttribPointer(a,size,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(a)
  return buf
 }
 attribute('texCoord',model.uv,2,gl.STATIC_DRAW)
 const pos=attribute('position',model.v,3,gl.DYNAMIC_DRAW)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.faces,gl.STATIC_DRAW)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,model.photo)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.generateMipmap(gl.TEXTURE_2D)
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0)
 return (w,h,scale,top)=>{
  gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform3f(loc,scale*2/w,scale*2/h,1-2*top/h)
  gl.bindBuffer(gl.ARRAY_BUFFER,pos);gl.bufferSubData(gl.ARRAY_BUFFER,0,model.v)
  gl.drawElements(gl.TRIANGLES,model.faces.length,gl.UNSIGNED_SHORT,0)
 }
}
// CPU fallback retains depth testing, UV textures and the same physical pose as WebGL.
export function cpu(model){
 const photo=model.photo,W=photo.naturalWidth,H=photo.naturalHeight
 const surface=document.createElement('canvas')
 surface.width=W;surface.height=H
 const c=surface.getContext('2d',{willReadFrequently:true})
 c.drawImage(photo,0,0)
 const tex=new Uint32Array(c.getImageData(0,0,W,H).data.buffer)
 let zbuf,buf,out,xy=new Float32Array(model.v.length)
 const scaled=new Float32Array(model.v.length)
 for(let i=0;i<model.n;i++){scaled[i*3]=model.uv[i*2]*W;scaled[i*3+1]=model.uv[i*2+1]*H}
 return function(w,h,scale,top,ctx){
  if(!zbuf||w*h!==zbuf.length||out.width!==w){
   out=ctx.createImageData(w,h)
   buf=new Uint32Array(out.data.buffer);zbuf=new Float32Array(w*h)
  }
  buf.fill(0);zbuf.fill(-20)
  let {v,faces:f}=model
  for(let i=0;i<v.length;i+=3){xy[i]=v[i]*scale+w*.5;xy[i+1]=top-v[i+1]*scale}
  for(let k=0;k<f.length;k+=3){
   let a=f[k]*3,b=f[k+1]*3,d=f[k+2]*3
   let ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],dx=xy[d],dy=xy[d+1]
   let x0=max(0,Math.ceil(min(ax,bx,dx))),x1=min(w-1,max(ax,bx,dx))
   if(x0>x1)continue
   let y0=max(0,Math.ceil(min(ay,by,dy))),y1=min(h-1,max(ay,by,dy))
   if(y0>y1)continue
   let area=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax)
   if(abs(area)<.0001)continue
   let ua=(by-dy)/area,va=(dx-bx)/area,ub=(dy-ay)/area,vb=(ax-dx)/area
   let l=(x0-dx)*ua+(y0-dy)*va,r=(x0-dx)*ub+(y0-dy)*vb
   for(let y=y0;y<=y1;y++,l+=va,r+=vb){
    let u=l,t=r,id=y*w+x0
    for(let x=x0;x<=x1;x++,u+=ua,t+=ub,id++){
     let j=1-u-t
     if(u<-.00003||t<-.00003||j<-.00003)continue
     let z=u*v[a+2]+t*v[b+2]+j*v[d+2]
     if(z<zbuf[id])continue
     const pixel=tex[(scaled[a]*u+scaled[b]*t+scaled[d]*j|0)+(scaled[a+1]*u+scaled[b+1]*t+scaled[d+1]*j|0)*W]
     if((pixel>>>24)<14)continue
     zbuf[id]=z;buf[id]=pixel
    }
   }
  }
  ctx.putImageData(out,0,0)
 }
}
