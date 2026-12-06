// WebGL renderer: one fragment-shader pass applies sharpening, adjustments
// and the selected filter. Used for the live preview, filter thumbnails and export.
import { FILTER_BY_ID } from './edits.js';

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  // Texture row 0 is the top of the image, so flip y here instead of on upload.
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform vec2 u_grainRes;
uniform float u_split;

uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_temperature;
uniform float u_saturation;
uniform float u_sharpness;

uniform float u_intensity;
uniform float u_fExposure;
uniform float u_fContrast;
uniform float u_fSat;
uniform float u_fMono;
uniform vec3 u_fMul;
uniform vec3 u_fShadow;
uniform vec3 u_fHigh;
uniform float u_fFade;
uniform float u_fVignette;
uniform float u_fGrain;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec4 src = texture2D(u_tex, v_uv);
  if (v_uv.x < u_split) {
    gl_FragColor = src;
    return;
  }
  vec3 c = src.rgb;

  // Detail: unsharp mask against a 3x3 blur.
  if (u_sharpness > 0.0) {
    vec2 t = u_texel;
    vec3 blur = (
      texture2D(u_tex, v_uv + vec2(-t.x, 0.0)).rgb +
      texture2D(u_tex, v_uv + vec2( t.x, 0.0)).rgb +
      texture2D(u_tex, v_uv + vec2(0.0, -t.y)).rgb +
      texture2D(u_tex, v_uv + vec2(0.0,  t.y)).rgb
    ) * 0.15 + (
      texture2D(u_tex, v_uv + vec2(-t.x, -t.y)).rgb +
      texture2D(u_tex, v_uv + vec2( t.x, -t.y)).rgb +
      texture2D(u_tex, v_uv + vec2(-t.x,  t.y)).rgb +
      texture2D(u_tex, v_uv + vec2( t.x,  t.y)).rgb
    ) * 0.05 + c * 0.2;
    c = c + (c - blur) * u_sharpness * 2.5;
  }

  // Light.
  c *= exp2(u_exposure * 1.5);
  c = pow(max(c, 0.0), vec3(1.0 / (1.0 + u_brightness * 0.45)));
  float k = u_contrast > 0.0 ? 1.0 + u_contrast * 0.8 : 1.0 + u_contrast * 0.6;
  c = (c - 0.5) * k + 0.5;

  // Color.
  float t = u_temperature;
  c *= vec3(1.0 + 0.10 * t, 1.0 + 0.01 * t, 1.0 - 0.12 * t);
  float l = luma(c);
  c = mix(vec3(l), c, 1.0 + u_saturation);
  c = clamp(c, 0.0, 1.0);

  // Filter.
  vec3 f = c * exp2(u_fExposure);
  f = (f - 0.5) * u_fContrast + 0.5;
  f = clamp(f, 0.0, 1.0);
  l = luma(f);
  f = mix(vec3(l), f, u_fSat);
  f = mix(f, vec3(l), u_fMono);
  f *= u_fMul;
  f += u_fShadow * (1.0 - smoothstep(0.0, 0.6, l)) + u_fHigh * smoothstep(0.4, 1.0, l);
  f = f * (1.0 - u_fFade * 1.1) + u_fFade;
  float d = distance(v_uv, vec2(0.5)) * 1.41421;
  f *= 1.0 - u_fVignette * smoothstep(0.35, 1.05, d);
  if (u_fGrain > 0.0) {
    float n = vnoise(v_uv * u_grainRes) - 0.5;
    f += n * u_fGrain * (1.2 - abs(l - 0.5));
  }
  f = clamp(f, 0.0, 1.0);

  gl_FragColor = vec4(mix(c, f, u_intensity), src.a);
}`;

const UNIFORMS = [
  'u_tex', 'u_texel', 'u_grainRes', 'u_split',
  'u_exposure', 'u_brightness', 'u_contrast', 'u_temperature', 'u_saturation', 'u_sharpness',
  'u_intensity', 'u_fExposure', 'u_fContrast', 'u_fSat', 'u_fMono', 'u_fMul',
  'u_fShadow', 'u_fHigh', 'u_fFade', 'u_fVignette', 'u_fGrain',
];

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'Shader compile failed');
  }
  return s;
}

export class Renderer {
  constructor(canvas, { preserve = false } = {}) {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: preserve,
      antialias: false,
    });
    if (!gl) throw new Error('WebGL is not available in this browser.');
    this.gl = gl;
    this.canvas = canvas;
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || 'Program link failed');
    }
    gl.useProgram(prog);
    this.prog = prog;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.buf = buf;

    this.u = {};
    for (const name of UNIFORMS) this.u[name] = gl.getUniformLocation(prog, name);

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(this.u.u_tex, 0);
    this.texW = 1;
    this.texH = 1;
  }

  /** Upload an image, ImageBitmap or canvas as the source texture. */
  setImage(source) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.texW = source.width;
    this.texH = source.height;
  }

  /** Draw `edits` into the full canvas. `split` (0..1) shows the original left of it. */
  render(edits, { split = -1 } = {}) {
    const { gl, u } = this;
    const a = edits.adjust;
    const filter = FILTER_BY_ID[edits.filter] || FILTER_BY_ID.none;
    const p = filter.params;
    const amount = filter.id === 'none' ? 0 : edits.intensity / 100;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.u_texel, 1 / this.texW, 1 / this.texH);
    // Grain cells are sized relative to the image so preview and export match.
    const long = 1400;
    const aspect = this.texW / this.texH;
    gl.uniform2f(u.u_grainRes, aspect >= 1 ? long : long * aspect, aspect >= 1 ? long / aspect : long);
    gl.uniform1f(u.u_split, split);

    gl.uniform1f(u.u_exposure, a.exposure / 100);
    gl.uniform1f(u.u_brightness, a.brightness / 100);
    gl.uniform1f(u.u_contrast, a.contrast / 100);
    gl.uniform1f(u.u_temperature, a.temperature / 100);
    gl.uniform1f(u.u_saturation, a.saturation / 100);
    gl.uniform1f(u.u_sharpness, a.sharpness / 100);

    gl.uniform1f(u.u_intensity, amount);
    gl.uniform1f(u.u_fExposure, p.exposure);
    gl.uniform1f(u.u_fContrast, p.contrast);
    gl.uniform1f(u.u_fSat, p.sat);
    gl.uniform1f(u.u_fMono, p.mono);
    gl.uniform3fv(u.u_fMul, p.mul);
    gl.uniform3fv(u.u_fShadow, p.shadow);
    gl.uniform3fv(u.u_fHigh, p.high);
    gl.uniform1f(u.u_fFade, p.fade);
    gl.uniform1f(u.u_fVignette, p.vignette);
    gl.uniform1f(u.u_fGrain, p.grain);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Free GPU resources. Pass `lose: false` when the canvas will be reused. */
  dispose({ lose = true } = {}) {
    const { gl } = this;
    gl.deleteTexture(this.tex);
    gl.deleteBuffer(this.buf);
    gl.deleteProgram(this.prog);
    if (lose) gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
