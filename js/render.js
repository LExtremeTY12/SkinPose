"use strict";

const SkinRenderer = (() => {
  const rad = Math.PI / 180;
  const vertexSize = 10;
  const poses = [
    { id: "andar", arms: [[31, 0, -8], [-30, 0, 7]], legs: [[-27, 0, -5], [25, 0, 5]], head: [0, -7, 0] },
    { id: "acenar", arms: [[0, 0, -146], [7, 0, 7]], legs: [[0, 0, -3], [0, 0, 3]], head: [0, 3, 5] },
    { id: "correr", arms: [[-65, 0, -9], [60, 0, 8]], legs: [[53, 0, -4], [-52, 0, 4]], head: [-7, -8, 0], body: [14, 0, 0] },
    { id: "sentar", arms: [[-23, 0, -12], [-23, 0, 12]], legs: [[-86, 0, -8], [-86, 0, 8]], head: [0, 5, -2] },
    { id: "saltar", arms: [[-26, 0, -120], [-12, 0, 133]], legs: [[-53, 0, -12], [22, 0, 15]], head: [6, 0, 0] },
    {
      id: "cruzar",
      crossedArms: [[[-5.9, 20.25, 4.65], [-.3, 22.25, 5.45]], [[5.9, 19.2, 3.5], [.35, 17.45, 4.95]]],
      legs: [[0, 0, -3], [0, 0, 3]], head: [-3, -6, -2]
    },
    { id: "vitoria", arms: [[-12, 0, -153], [-12, 0, 153]], legs: [[0, 0, -12], [0, 0, 12]], head: [6, 0, 0] },
    { id: "espreitar", arms: [[-17, 0, -12], [-23, 0, 8]], legs: [[12, 0, -4], [-16, 0, 5]], head: [-5, -14, 8], body: [8, 6, -9] },
    { id: "voar", arms: [[4, -11, -80], [4, 11, 80]], legs: [[8, 0, -4], [-10, 0, 4]], head: [-18, 0, 0], body: [48, 0, 0] },
    { id: "apontar", arms: [[-86, 13, -10], [4, 0, 7]], legs: [[0, 0, -4], [6, 0, 3]], head: [0, -18, 0] },
    { id: "dancar", arms: [[-17, 0, -94], [-14, 0, 152]], legs: [[-21, 0, -21], [13, 0, 9]], head: [4, 0, 7], body: [0, -10, 9] },
    { id: "parado", arms: [[0, 0, -4], [0, 0, 4]], legs: [[0, 0, 0], [0, 0, 0]], head: [0, 0, 0] }
  ];
  const neutral = [0, 0, 0];

  function matrix(rotation) {
    const [x, y, z] = rotation.map(angle => angle * rad);
    const sx = Math.sin(x), sy = Math.sin(y), sz = Math.sin(z);
    const cx = Math.cos(x), cy = Math.cos(y), cz = Math.cos(z);
    return [
      cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
      sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
      -sy, cy * sx, cy * cx
    ];
  }

  function transform([x, y, z], m) {
    return [
      m[0] * x + m[1] * y + m[2] * z,
      m[3] * x + m[4] * y + m[5] * z,
      m[6] * x + m[7] * y + m[8] * z
    ];
  }

  function part(mesh, config, bodyMatrix) {
    const { bounds, pivot, uv, inflate, bodyPivot, limbMatrix, sleeve = 0 } = config;
    const [w, h, d] = uv[2];
    const [u, v] = uv;
    const sideV = v + d + sleeve;
    const [x1, x2, y1, y2, z1, z2] = bounds.map((value, i) => value + (i % 2 ? inflate : -inflate));
    const a = [x1, y2, z2], b = [x2, y2, z2], c = [x2, y1, z2], e = [x1, y1, z2];
    const f = [x1, y2, z1], g = [x2, y2, z1], j = [x2, y1, z1], k = [x1, y1, z1];
    // Corners run clockwise from the top left of each unfolded texture face.
    const faces = [
      [[a, b, c, e], u + d, sideV, w, h, 1],
      [[g, f, k, j], u + d + w + d, sideV, w, h, .77],
      [[f, a, e, k], u, sideV, d, h, .80],
      [[b, g, j, c], u + d + w, sideV, d, h, .91],
      [[f, g, b, a], u + d, v, w, d, 1.10],
      [[e, c, j, k], u + d + w, v, w, d, .64]
    ];
    for (const [corners, tx, ty, tw, th, light] of faces) {
      const points = corners.map(point => {
        const limb = transform(point, limbMatrix).map((value, i) => value + pivot[i] - bodyPivot[i]);
        return transform(limb, bodyMatrix).map((value, i) => value + bodyPivot[i]);
      });
      const tex = [[tx, ty], [tx + tw, ty], [tx + tw, ty + th], [tx, ty + th]];
      // Multisampled edges can shade just outside a face. Keep those
      // samples inside its atlas tile, away from neighboring faces.
      const tile = [tx + .5, ty + .5, tx + tw - .5, ty + th - .5].map(value => value / 64);
      for (const i of [0, 1, 2, 0, 2, 3]) {
        mesh.push(...points[i], tex[i][0] / 64, tex[i][1] / 64, light, ...tile);
      }
    }
  }

  function armSegment(piece, start, end, sleeve) {
    const [dx, dy, dz] = start.map((value, i) => value - end[i]);
    const length = Math.hypot(dx, dy, dz);
    const y = [dx / length, dy / length, dz / length];
    const side = Math.hypot(dx, dy);
    const x = [dy / side, -dx / side, 0];
    const z = [x[1] * y[2], -x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const [left, right, , , back, front] = piece.bounds;
    return {
      ...piece, pivot: start, sleeve, size: [piece.size[0], 6, 4],
      bounds: [left, right, -length, 0, back, front],
      limbMatrix: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]
    };
  }

  function geometry(pose, slim, layers, flatHead) {
    const data = [];
    const torso = matrix(pose.body || neutral);
    const width = slim ? 3 : 4;
    const arm = [-width / 2, width / 2, -10, 2, -2, 2];
    const leg = [-2, 2, -12, 0, -2, 2];
    const arms = [
      { bounds: arm, pivot: [-4.3 - width / 2, 22, 0], size: [width, 12, 4], base: [40, 16], outer: [40, 32] },
      { bounds: arm, pivot: [4.3 + width / 2, 22, 0], size: [width, 12, 4], base: [32, 48], outer: [48, 48] }
    ].flatMap((piece, index) => {
      if (!pose.crossedArms) return { ...piece, rotation: pose.arms[index] };
      const shoulder = [piece.pivot[0], 24, 0];
      const [elbow, wrist] = pose.crossedArms[index];
      return [armSegment(piece, shoulder, elbow, 0), armSegment(piece, elbow, wrist, 6)];
    });
    const pieces = [
      { bounds: [-4, 4, 0, 8, -4, 4], pivot: [0, 24.25, 0], rotation: pose.head, size: [8, 8, 8], base: [0, 0], outer: [32, 0], expansion: .45 },
      { bounds: [-4, 4, -12, 0, -2, 2], pivot: [0, 24, 0], rotation: neutral, size: [8, 12, 4], base: [16, 16], outer: [16, 32] },
      ...arms,
      { bounds: leg, pivot: [-2.2, 12, 0], rotation: pose.legs[0], size: [4, 12, 4], base: [0, 16], outer: [0, 32] },
      { bounds: leg, pivot: [2.2, 12, 0], rotation: pose.legs[1], size: [4, 12, 4], base: [16, 48], outer: [0, 48] }
    ].map(piece => ({
      ...piece, limbMatrix: piece.limbMatrix || matrix(piece.rotation), bodyPivot: [0, 12, 0]
    }));
    for (const piece of pieces) {
      part(data, { ...piece, uv: [...piece.base, piece.size], inflate: 0 }, torso);
    }
    if (layers) {
      for (const piece of flatHead ? pieces.slice(1) : pieces) {
        part(data, { ...piece, uv: [...piece.outer, piece.size], inflate: piece.expansion || .18 }, torso);
      }
    }
    return data;
  }

  function shader(gl, type, source) {
    const item = gl.createShader(type);
    gl.shaderSource(item, source);
    gl.compileShader(item);
    if (!gl.getShaderParameter(item, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(item));
    return item;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext("webgl", { alpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!gl) throw new Error("WebGL unavailable");
      this.gl = gl;
      this.maxSize = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
      this.program = gl.createProgram();
      gl.attachShader(this.program, shader(gl, gl.VERTEX_SHADER, `
        attribute vec3 position;
        attribute vec2 texcoord;
        attribute float shade;
        attribute vec4 tile;
        varying mediump vec2 uv;
        varying mediump float light;
        varying mediump vec4 uvBounds;
        void main() {
          gl_Position = vec4(position, 1.0);
          uv = texcoord;
          light = shade;
          uvBounds = tile;
        }
      `));
      gl.attachShader(this.program, shader(gl, gl.FRAGMENT_SHADER, `
        precision mediump float;
        uniform sampler2D skin;
        varying mediump vec2 uv;
        varying mediump float light;
        varying mediump vec4 uvBounds;
        void main() {
          vec4 texel = texture2D(skin, clamp(uv, uvBounds.xy, uvBounds.zw));
          if (texel.a < 0.02) discard;
          gl_FragColor = vec4(min(texel.rgb * light, vec3(1.0)) * texel.a, texel.a);
        }
      `));
      gl.linkProgram(this.program);
      if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program));
      gl.useProgram(this.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      for (const [name, size, offset] of [["position", 3, 0], ["texcoord", 2, 3], ["shade", 1, 5], ["tile", 4, 6]]) {
        const location = gl.getAttribLocation(this.program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, vertexSize * 4, offset * 4);
      }
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.frontFace(gl.CW);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    setSkin(skin) {
      this.skin = skin;
    }

    draw(pose, options) {
      const { gl, canvas } = this;
      const flatHead = options.layers && this.skin.flatHead;
      const texture = flatHead || this.skin.canvas;
      if (texture !== this.texture) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
        this.texture = texture;
      }
      const key = `${pose.id}-${options.slim}-${options.layers}-${Boolean(flatHead)}`;
      if (this.key !== key) {
        this.mesh = geometry(pose, options.slim, options.layers, flatHead);
        this.key = key;
      }
      const result = new Float32Array(this.mesh);
      const yaw = matrix([0, options.yaw, 0]);
      const pitch = matrix([options.pitch, 0, 0]);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < result.length; i += vertexSize) {
        const point = [result[i], result[i + 1] - 16, result[i + 2]];
        const [x, y, z] = transform(transform(point, yaw), pitch);
        result[i] = x;
        result[i + 1] = y;
        result[i + 2] = -z / 96;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      const aspect = canvas.width / canvas.height;
      const fit = options.fit || .80;
      const scale = fit * 2 * options.zoom / Math.max(maxY - minY, (maxX - minX) / aspect, options.minHeight || 0);
      for (let i = 0; i < result.length; i += vertexSize) {
        result[i] = (result[i] - (minX + maxX) / 2) * scale / aspect;
        result[i + 1] = (result[i + 1] - (minY + maxY) / 2) * scale + (options.offset || 0);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, result, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, result.length / vertexSize);
    }
  }

  function normalize(image) {
    const { naturalWidth: width, naturalHeight: height } = image;
    const scale = width / 64;
    if (!Number.isInteger(scale) || scale < 1 || scale > 16 || (height !== width && height !== width / 2)) {
      throw new Error("invalidDimensions");
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, 64, height / scale);
    const legacy = height !== width;
    if (legacy) {
      function mirror(tx, sx, w, h) {
        const d = 4;
        const ty = 48;
        const sy = 16;
        const faces = [[d, 0, d, 0, w, d], [d + w, 0, d + w, 0, w, d],
          [0, d, d + w, d, d, h], [d, d, d, d, w, h],
          [d + w, d, 0, d, d, h], [d + w + d, d, d + w + d, d, w, h]];
        for (const [dx, dy, ox, oy, fw, fh] of faces) {
          ctx.save();
          ctx.translate(tx + dx + fw, ty + dy);
          ctx.scale(-1, 1);
          ctx.drawImage(canvas, sx + ox, sy + oy, fw, fh, 0, 0, fw, fh);
          ctx.restore();
        }
      }
      mirror(16, 0, 4, 12);
      mirror(32, 40, 4, 12);
    }
    const pixels = ctx.getImageData(0, 0, 64, 64).data;
    const transparent = (x, y) => pixels[(y * 64 + x) * 4 + 3] === 0;
    const slim = !legacy && [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]
      .every(y => transparent(55, y) && transparent(54, y));
    let visible = false;
    for (let y = 8; y < 16; y++) {
      for (let x = 8; x < 16; x++) visible ||= !transparent(x, y);
    }
    if (!visible) throw new Error("emptyFace");
    // Small details on the front can sit directly on the face.
    // Full masks and textures wrapping around the head keep their depth.
    let frontPixels = 0, raisedDetail = false;
    for (let y = 0; y < 16; y++) {
      for (let x = 32; x < 64; x++) {
        if (transparent(x, y)) continue;
        if (x >= 40 && x < 48 && y >= 8) frontPixels++;
        else raisedDetail = true;
      }
    }
    let flatHead = null;
    if (frontPixels > 0 && frontPixels <= 32 && !raisedDetail) {
      flatHead = document.createElement("canvas");
      flatHead.width = flatHead.height = 64;
      const flat = flatHead.getContext("2d");
      flat.drawImage(canvas, 0, 0);
      flat.drawImage(canvas, 40, 8, 8, 8, 8, 8, 8, 8);
      flat.clearRect(32, 0, 32, 16);
    }
    return { canvas, flatHead, width, height, legacy, slim };
  }

  return { Renderer, normalize, poses };
})();
