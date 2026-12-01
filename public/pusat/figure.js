/* Plays the standing photograph from pusat.glb.
   The side of the body is still the edge of that one photograph. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PusatFigure = api;
})(typeof self !== "undefined" ? self : this, function () {
  const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const DRAW = ["mouth_cavity", "tongue", "gums_lower", "gums_upper", "teeth_lower", "teeth_upper", "figure"];

  function parseGlb(buffer) {
    const view = new DataView(buffer);
    const jsonLength = view.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
    const binStart = 20 + jsonLength;
    const binLength = view.getUint32(binStart, true);
    const bin = buffer.slice(binStart + 8, binStart + 8 + binLength);
    return { json, bin };
  }

  function readAccessor(json, bin, index) {
    const acc = json.accessors[index];
    const bv = json.bufferViews[acc.bufferView];
    const width = WIDTH[acc.type];
    const size = acc.componentType === 5126 ? 4 : acc.componentType === 5123 ? 2 : 1;
    const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const bytes = new Uint8Array(bin, offset, acc.count * width * size);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    let array;
    if (acc.componentType === 5126) array = new Float32Array(copy.buffer);
    else if (acc.componentType === 5123) array = new Uint16Array(copy.buffer);
    else array = new Uint8Array(copy.buffer);
    return { width, count: acc.count, array };
  }

  function loadModel(buffer) {
    const { json, bin } = parseGlb(buffer);
    const nodes = json.nodes.map((node, index) => ({
      index,
      name: node.name || "",
      translation: node.translation ? node.translation.slice() : [0, 0, 0],
      rotation: node.rotation ? node.rotation.slice() : [0, 0, 0, 1],
      children: node.children ? node.children.slice() : [],
      mesh: node.mesh == null ? -1 : node.mesh,
    }));
    const parent = nodes.map(() => -1);
    nodes.forEach((node) => node.children.forEach((child) => { parent[child] = node.index; }));
    const meshes = json.meshes.map((mesh) => {
      const primitive = mesh.primitives[0];
      const material = json.materials[primitive.material] || {};
      const pbr = material.pbrMetallicRoughness || {};
      const names = (mesh.extras && mesh.extras.targetNames) || [];
      return {
        name: mesh.name,
        positions: readAccessor(json, bin, primitive.attributes.POSITION),
        uvs: primitive.attributes.TEXCOORD_0 == null ? null : readAccessor(json, bin, primitive.attributes.TEXCOORD_0),
        joints: readAccessor(json, bin, primitive.attributes.JOINTS_0),
        weights: readAccessor(json, bin, primitive.attributes.WEIGHTS_0),
        indices: readAccessor(json, bin, primitive.indices),
        targets: (primitive.targets || []).map((target, order) => ({
          name: names[order] || `morph_${order}`,
          deltas: readAccessor(json, bin, target.POSITION),
        })),
        color: pbr.baseColorFactor || [1, 1, 1, 1],
        textured: Boolean(pbr.baseColorTexture),
      };
    });
    const skin = json.skins[0];
    const ibms = readAccessor(json, bin, skin.inverseBindMatrices);
    const clips = {};
    for (const clip of json.animations || []) {
      clips[clip.name] = clip.channels.map((channel) => {
        const sampler = clip.samplers[channel.sampler];
        return {
          node: channel.target.node,
          path: channel.target.path,
          times: readAccessor(json, bin, sampler.input).array,
          values: readAccessor(json, bin, sampler.output).array,
        };
      });
    }
    return { nodes, parent, meshes, joints: skin.joints, ibms, clips, extras: json.extras || {} };
  }

  function trs(translation, rotation, out) {
    const x = rotation[0];
    const y = rotation[1];
    const z = rotation[2];
    const w = rotation[3];
    const r00 = 1 - 2 * (y * y + z * z);
    const r01 = 2 * (x * y - z * w);
    const r02 = 2 * (x * z + y * w);
    const r10 = 2 * (x * y + z * w);
    const r11 = 1 - 2 * (x * x + z * z);
    const r12 = 2 * (y * z - x * w);
    const r20 = 2 * (x * z - y * w);
    const r21 = 2 * (y * z + x * w);
    const r22 = 1 - 2 * (x * x + y * y);
    out[0] = r00; out[1] = r10; out[2] = r20; out[3] = 0;
    out[4] = r01; out[5] = r11; out[6] = r21; out[7] = 0;
    out[8] = r02; out[9] = r12; out[10] = r22; out[11] = 0;
    out[12] = translation[0]; out[13] = translation[1]; out[14] = translation[2]; out[15] = 1;
  }

  function multiply(a, b, out) {
    for (let col = 0; col < 4; col += 1) {
      for (let row = 0; row < 4; row += 1) {
        out[col * 4 + row] =
          a[row] * b[col * 4] +
          a[4 + row] * b[col * 4 + 1] +
          a[8 + row] * b[col * 4 + 2] +
          a[12 + row] * b[col * 4 + 3];
      }
    }
  }

  function sample(times, values, width, time, out) {
    const last = times.length - 1;
    const read = (index) => {
      for (let i = 0; i < width; i += 1) out[i] = values[index * width + i];
    };
    if (time <= times[0]) return read(0);
    if (time >= times[last]) return read(last);
    let next = 1;
    while (times[next] < time) next += 1;
    const span = times[next] - times[next - 1] || 1;
    const blend = (time - times[next - 1]) / span;
    for (let i = 0; i < width; i += 1) {
      out[i] = values[(next - 1) * width + i] * (1 - blend) + values[next * width + i] * blend;
    }
    return out;
  }

  function normalizeQuat(q) {
    const length = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    q[0] /= length; q[1] /= length; q[2] /= length; q[3] /= length;
  }

  function poseGlobals(model, clipName, time, mouth) {
    const count = model.nodes.length;
    const localT = model.nodes.map((node) => node.translation.slice());
    const localR = model.nodes.map((node) => node.rotation.slice());
    const morphs = new Map();
    const channels = model.clips[clipName] || [];
    const scratch = new Float32Array(16);
    for (const channel of channels) {
      const width = channel.values.length / channel.times.length;
      sample(channel.times, channel.values, width, time, scratch);
      if (channel.path === "translation") localT[channel.node] = [scratch[0], scratch[1], scratch[2]];
      else if (channel.path === "rotation") {
        const q = [scratch[0], scratch[1], scratch[2], scratch[3]];
        normalizeQuat(q);
        localR[channel.node] = q;
      } else if (channel.path === "weights") {
        morphs.set(channel.node, Array.from(scratch.subarray(0, width)));
      }
    }
    if (mouth > 0) {
      for (const node of model.nodes) {
        if (!["figure", "teeth_lower", "gums_lower", "tongue"].includes(node.name)) continue;
        const current = morphs.get(node.index) || [0, 0, 0, 0, 0, 0, 0];
        current[0] = Math.max(current[0], mouth);
        current[5] = Math.max(current[5], mouth * 0.2);
        current[6] = Math.max(current[6], mouth * 0.7);
        morphs.set(node.index, current);
      }
    }
    const locals = new Array(count);
    const globals = new Array(count);
    for (let index = 0; index < count; index += 1) {
      locals[index] = new Float32Array(16);
      globals[index] = new Float32Array(16);
      trs(localT[index], localR[index], locals[index]);
    }
    const visit = (index, parentMatrix) => {
      if (parentMatrix) multiply(parentMatrix, locals[index], globals[index]);
      else globals[index].set(locals[index]);
      for (const child of model.nodes[index].children) visit(child, globals[index]);
    };
    model.nodes.forEach((node, index) => {
      if (model.parent[index] < 0) visit(index, null);
    });
    return { globals, morphs };
  }

  function skinMesh(model, mesh, nodeIndex, globals, morphs, out) {
    const weights = morphs.get(nodeIndex) || [];
    const pos = mesh.positions.array;
    const joints = mesh.joints.array;
    const skinWeights = mesh.weights.array;
    const skin = new Float32Array(16);
    const temp = new Float32Array(16);
    const palette = model.joints.map((joint, slot) => {
      const ibm = model.ibms.array.subarray(slot * 16, slot * 16 + 16);
      multiply(globals[joint], ibm, temp);
      const copy = new Float32Array(16);
      copy.set(temp);
      return copy;
    });
    for (let vertex = 0; vertex < mesh.positions.count; vertex += 1) {
      let x = pos[vertex * 3];
      let y = pos[vertex * 3 + 1];
      let z = pos[vertex * 3 + 2];
      for (let target = 0; target < mesh.targets.length; target += 1) {
        const weight = weights[target] || 0;
        if (!weight) continue;
        const delta = mesh.targets[target].deltas.array;
        x += delta[vertex * 3] * weight;
        y += delta[vertex * 3 + 1] * weight;
        z += delta[vertex * 3 + 2] * weight;
      }
      let ox = 0;
      let oy = 0;
      let oz = 0;
      for (let slot = 0; slot < 4; slot += 1) {
        const weight = skinWeights[vertex * 4 + slot];
        if (weight <= 0) continue;
        const bone = palette[joints[vertex * 4 + slot]];
        ox += weight * (bone[0] * x + bone[4] * y + bone[8] * z + bone[12]);
        oy += weight * (bone[1] * x + bone[5] * y + bone[9] * z + bone[13]);
        oz += weight * (bone[2] * x + bone[6] * y + bone[10] * z + bone[14]);
      }
      out[vertex * 3] = ox;
      out[vertex * 3 + 1] = oy;
      out[vertex * 3 + 2] = oz;
    }
    return skin;
  }

  function bindCheck(buffer) {
    const model = loadModel(buffer);
    const figure = model.meshes.find((mesh) => mesh.name === "figure");
    const node = model.nodes.find((item) => item.name === "figure");
    const rest = poseGlobals(model, "live", 0, 0);
    const posed = new Float32Array(figure.positions.count * 3);
    skinMesh(model, figure, node.index, rest.globals, rest.morphs, posed);
    let restError = 0;
    const source = figure.positions.array;
    for (let vertex = 0; vertex < figure.positions.count; vertex += 10) {
      for (let axis = 0; axis < 3; axis += 1) {
        restError = Math.max(restError, Math.abs(posed[vertex * 3 + axis] - source[vertex * 3 + axis]));
      }
    }
    const moved = poseGlobals(model, "live", 2.4, 0);
    const later = new Float32Array(posed.length);
    skinMesh(model, figure, node.index, moved.globals, moved.morphs, later);
    let headMotion = 0;
    for (let vertex = 0; vertex < figure.positions.count; vertex += 40) {
      if (source[vertex * 3 + 1] < 1.55) continue;
      const dx = later[vertex * 3] - posed[vertex * 3];
      const dy = later[vertex * 3 + 1] - posed[vertex * 3 + 1];
      headMotion = Math.max(headMotion, Math.hypot(dx, dy));
    }
    const blinkPose = poseGlobals(model, "live", 1.28, 0);
    const open = new Float32Array(posed.length);
    const blinked = new Float32Array(posed.length);
    const saved = [];
    for (const weights of blinkPose.morphs.values()) {
      saved.push(weights.slice());
      weights[2] = 0;
      weights[3] = 0;
    }
    skinMesh(model, figure, node.index, blinkPose.globals, blinkPose.morphs, open);
    let order = 0;
    for (const weights of blinkPose.morphs.values()) {
      weights[2] = saved[order][2];
      weights[3] = saved[order][3];
      order += 1;
    }
    skinMesh(model, figure, node.index, blinkPose.globals, blinkPose.morphs, blinked);
    const blink = figure.targets.find((target) => target.name === "eyeBlinkLeft");
    let blinkShift = 0;
    const deltas = blink.deltas.array;
    for (let vertex = 0; vertex < figure.positions.count; vertex += 1) {
      if (Math.abs(deltas[vertex * 3 + 1]) < 0.008) continue;
      blinkShift = Math.max(blinkShift, Math.abs(blinked[vertex * 3 + 1] - open[vertex * 3 + 1]));
    }
    return {
      restError,
      headMotion,
      blinkShift,
      clips: Object.keys(model.clips),
      photoreal: model.extras.photoreal === true,
      scannedBody: model.extras.scannedBody === true,
      digitalHuman: model.extras.digitalHuman === true,
    };
  }

  function mount(canvas, options) {
    const frame = (options && options.frame) || "body";
    const src = (options && options.src) || "/public/pusat/figure.glb";
    const textureSrc = (options && options.texture) || "/public/pusat/figure.png";
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) return Promise.reject(new Error("webgl"));
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, "attribute vec3 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p,1.0);}");
    gl.compileShader(vs);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, "precision mediump float;varying vec2 v;uniform sampler2D tex;uniform vec4 color;uniform float textured;void main(){vec4 c=textured>0.5?texture2D(tex,v):color;if(c.a<0.45) discard;gl_FragColor=c;}");
    gl.compileShader(fs);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "p");
    gl.bindAttribLocation(program, 1, "uv");
    gl.linkProgram(program);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS) || !gl.getShaderParameter(fs, gl.COMPILE_STATUS) || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(program) || "shader");
    }
    gl.useProgram(program);
    const bounds = frame === "bust"
      ? { x0: -0.2, x1: 0.2, y0: 1.28, y1: 1.84 }
      : { x0: -0.46, x1: 0.46, y0: -0.02, y1: 1.86 };
    let mouth = 0;
    let stopped = false;
    let model = null;
    const started = performance.now();

    function project(skinned, mesh, clip) {
      const count = mesh.positions.count;
      for (let vertex = 0; vertex < count; vertex += 1) {
        const x = skinned[vertex * 3];
        const y = skinned[vertex * 3 + 1];
        const z = skinned[vertex * 3 + 2];
        clip[vertex * 5] = ((x - bounds.x0) / (bounds.x1 - bounds.x0)) * 2 - 1;
        clip[vertex * 5 + 1] = ((y - bounds.y0) / (bounds.y1 - bounds.y0)) * 2 - 1;
        // The camera sits on +z, so a larger model z is closer. WebGL keeps the smaller clip z.
        clip[vertex * 5 + 2] = -z;
        if (mesh.uvs) {
          clip[vertex * 5 + 3] = mesh.uvs.array[vertex * 2];
          clip[vertex * 5 + 4] = mesh.uvs.array[vertex * 2 + 1];
        }
      }
    }

    function draw(time) {
      if (stopped || !model) return;
      const loop = 4.8;
      const pose = poseGlobals(model, "live", (time / 1000) % loop, mouth);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.09, 0.09, 0.09, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      for (const name of DRAW) {
        const mesh = model.meshes.find((item) => item.name === name);
        const node = model.nodes.find((item) => item.name === name);
        if (!mesh || !node) continue;
        const skinned = new Float32Array(mesh.positions.count * 3);
        skinMesh(model, mesh, node.index, pose.globals, pose.morphs, skinned);
        const clip = mesh.clip;
        project(skinned, mesh, clip);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, clip);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
        const stride = 20;
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 12);
        gl.uniform1f(gl.getUniformLocation(program, "textured"), mesh.textured ? 1 : 0);
        gl.uniform4fv(gl.getUniformLocation(program, "color"), mesh.color);
        if (mesh.textured) gl.bindTexture(gl.TEXTURE_2D, model.texture);
        gl.drawElements(gl.TRIANGLES, mesh.indices.count, gl.UNSIGNED_SHORT, 0);
      }
      if (!stopped) requestAnimationFrame(draw);
    }

    return fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error("figure");
        return response.arrayBuffer();
      })
      .then((buffer) => {
        model = loadModel(buffer);
        for (const mesh of model.meshes) {
          mesh.buffer = gl.createBuffer();
          mesh.clip = new Float32Array(mesh.positions.count * 5);
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
          gl.bufferData(gl.ARRAY_BUFFER, mesh.clip.byteLength, gl.DYNAMIC_DRAW);
          mesh.indexBuffer = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices.array, gl.STATIC_DRAW);
        }
        return fetch(textureSrc);
      })
      .then((response) => {
        if (!response.ok) throw new Error("texture");
        return response.blob();
      })
      .then((blob) => new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("texture decode"));
        image.src = URL.createObjectURL(blob);
      }))
      .then((bitmap) => {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        model.texture = texture;
        requestAnimationFrame(draw);
        return {
          setMouth(level) { mouth = Math.max(0, Math.min(1, level || 0)); },
          stop() { stopped = true; },
        };
      });
  }

  return { mount, bindCheck, loadModel };
});
