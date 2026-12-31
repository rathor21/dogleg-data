// A WebGL2 context with what this view needs of it and no more: programs, buffers, textures, and a count of what they cost.
const SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** A context for `canvas`, or null when the device has none worth using. `anyKind` takes a software one too. */
export function openContext(canvas, anyKind) {
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: true, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !anyKind,
  });
  if (!gl || gl.isContextLost()) return null;
  const about = gl.getExtension("WEBGL_debug_renderer_info"), name = String(gl.getParameter(about ? about.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!anyKind && SOFT.test(name)) return null;
  return gl;
}

export function createKit(gl) {
  const spent = { draws: 0, triangles: 0, mostDraws: 0, mostTriangles: 0, textureBytes: 0, bufferBytes: 0 }, sizes = new Map();
  const quick = gl.getExtension("KHR_parallel_shader_compile"), sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const note = (what, thing, bytes) => {
    spent[what] += bytes - (sizes.get(thing) ?? 0);
    sizes.set(thing, bytes);
  };

  /** Starts a program. `ready()` says whether it is built, `finish()` checks it and finds its uniforms. Checking sooner makes the page wait. */
  function program([vertex, fragment]) {
    const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, text]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    const at = {};
    return {
      p, at,
      ready: () => !quick || gl.getProgramParameter(p, quick.COMPLETION_STATUS_KHR),
      finish() {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader: ${gl.getProgramInfoLog(p) || parts.map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
        for (const s of parts) gl.deleteShader(s);
        for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
          const { name } = gl.getActiveUniform(p, i), place = gl.getUniformLocation(p, name);
          if (place) at[name] = place;
        }
        const block = gl.getUniformBlockIndex(p, "Frame");
        if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
      },
    };
  }

  function buffer(target, bytes = 0) {
    const b = gl.createBuffer();
    if (bytes) {
      gl.bindBuffer(target, b);
      gl.bufferData(target, bytes, gl.DYNAMIC_DRAW);
      note("bufferBytes", b, bytes);
    }
    return {
      b,
      fill(data) {
        gl.bindBuffer(target, b);
        gl.bufferData(target, data, gl.STATIC_DRAW);
        note("bufferBytes", b, data.byteLength);
      },
      patch(data, count) {
        gl.bindBuffer(target, b);
        gl.bufferSubData(target, 0, data, 0, count);
      },
    };
  }

  /** Rows of `parts`: [place, how many numbers, type, whole numbers as shares of 1, offset]. */
  function shape(from, stride, parts, index = null, each = 0) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, from.b);
    for (const [place, n, type, share, offset] of parts) {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, n, type, share, stride, offset);
      if (each) gl.vertexAttribDivisor(place, each);
    }
    if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index.b);
    gl.bindVertexArray(null);
    return v;
  }

  function texture(w, h, { repeat = false, data = null, crisp = 0 } = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (sharp && crisp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(crisp, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    note("textureBytes", t, Math.round(w * h * 4 * 4 / 3));
    const out = {
      t, w, h,
      fill(bytes) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        gl.generateMipmap(gl.TEXTURE_2D);
      },
    };
    if (data) out.fill(data);
    return out;
  }

  /** Lets `paint` draw into a texture, then makes its smaller copies. */
  function bake(to, paint) {
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to.t, 0);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (good) {
      gl.viewport(0, 0, to.w, to.h);
      paint();
    }
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    if (!good) throw new Error("a texture cannot be drawn to");
    gl.bindTexture(gl.TEXTURE_2D, to.t);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  return { gl, spent, program, buffer, shape, texture, bake };
}
