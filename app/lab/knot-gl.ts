import { projectKnot } from "./draw";

// One unit disk with a separate rim, instanced in the same painter's order
// as the 2D version. Offset along the ellipse normal for a constant line width.
const vertex = `#version 300 es
layout(location=0) in vec4 edge;
layout(location=1) in vec4 ellipse;
layout(location=2) in vec3 shade;
uniform vec3 view;
out vec3 color;
void main() {
  vec2 p = edge.xy * ellipse.zw;
  if (edge.z != 0.0) {
    vec2 n = edge.xy * ellipse.wz;
    float len = length(n);
    // Collapse the inner rim at the axis when a ring turns edge-on.
    float offset = max(edge.z * view.z, -ellipse.w * len / ellipse.z);
    p += n * (offset / len);
  }
  p = ellipse.xy + mat2(shade.x, shade.y, -shade.y, shade.x) * p;
  gl_Position = vec4((p / view.xy * 2.0 - 1.0) * vec2(1.0,-1.0), 0.0, 1.0);
  color = mix(vec3(16.0), round(vec3(255.0,74.0,23.0)*shade.z), edge.w) / 255.0;
}`;
const fragment = `#version 300 es
precision mediump float;
in vec3 color;
out vec4 pixel;
void main() { pixel = vec4(color, 1.0); }`;

function disk() {
  // At a 140-device-pixel ring radius the chord error is below 0.14 px.
  // This cuts both vertex and triangle work without removing any rings.
  const segments = 72;
  const vertices = [0, 0, 0, 0], indices = [];
  for (let i = 0; i < segments; i++) {
    const t = 2 * Math.PI * i / segments;
    const x = Math.cos(t), y = Math.sin(t);
    // Fill and stroke share an edge but not their colors.
    vertices.push(x,y,-1,0, x,y,-1,1, x,y,1,1);
    const a = 1 + i * 3, b = 1 + ((i + 1) % segments) * 3;
    indices.push(0,a,b, a+1,a+2,b+1, b+1,a+2,b+2);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

export function createKnotRenderer(canvas: OffscreenCanvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: true, depth: false, failIfMajorPerformanceCaveat: true,
    powerPreference: "low-power",
  });
  if (!gl || !gl.getContextAttributes()?.antialias) return null;
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { gl.deleteProgram(program); return null; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  gl.useProgram(program);
  const view = gl.getUniformLocation(program, "view");
  const mesh = disk();
  const vertices = gl.createBuffer(), indices = gl.createBuffer(), instances = gl.createBuffer();
  const data = new Float32Array(224 * 7);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16);
  gl.vertexAttribDivisor(2, 1);
  gl.clearColor(16 / 255, 16 / 255, 16 / 255, 1);
  return {
    draw(w: number, h: number, time: number, angle: number, tilt: number) {
      const { rings, lineWidth } = projectKnot(w, h, time, angle, tilt);
      let i = 0;
      for (const ring of rings) {
        data[i++] = ring.x; data[i++] = ring.y;
        data[i++] = ring.r; data[i++] = ring.minor;
        data[i++] = Math.cos(ring.rotation); data[i++] = Math.sin(ring.rotation);
        data[i++] = ring.light;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(view, w, h, lineWidth / 2);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0, rings.length);
    },
  };
}
