/**
 * Reads a skinned glTF and applies its joints, morphs, and clips.
 * A named target with a zero delta does not count as a working morph.
 */
const fs = require("fs");

const COMPONENT = { 5120: 1, 5121: 1, 5123: 2, 5125: 4, 5126: 4 };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function readGlb(file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 20 || buf.toString("utf8", 0, 4) !== "glTF") return null;
  const jsonLength = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLength).toString("utf8"));
  let bin = Buffer.alloc(0);
  let cursor = 20 + jsonLength;
  while (cursor + 8 <= buf.length) {
    const length = buf.readUInt32LE(cursor);
    const type = buf.toString("utf8", cursor + 4, cursor + 8);
    if (type === "BIN\0") {
      bin = buf.subarray(cursor + 8, cursor + 8 + length);
      break;
    }
    cursor += 8 + length;
  }
  return { json, bin };
}

function readAccessor(doc, index) {
  const accessor = doc.json.accessors[index];
  const view = doc.json.bufferViews[accessor.bufferView];
  const width = WIDTH[accessor.type];
  const component = COMPONENT[accessor.componentType];
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const values = [];
  for (let item = 0; item < accessor.count; item += 1) {
    const row = [];
    for (let column = 0; column < width; column += 1) {
      const at = start + (item * width + column) * component;
      if (accessor.componentType === 5126) row.push(doc.bin.readFloatLE(at));
      else if (accessor.componentType === 5123) row.push(doc.bin.readUInt16LE(at));
      else if (accessor.componentType === 5125) row.push(doc.bin.readUInt32LE(at));
      else row.push(doc.bin.readUInt8(at));
    }
    values.push(width === 1 ? row[0] : row);
  }
  return values;
}

function trs(translation = [0, 0, 0], rotation = [0, 0, 0, 1]) {
  const [x, y, z, w] = rotation;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
    translation[0], translation[1], translation[2], 1,
  ];
}

function multiply(left, right) {
  const out = new Array(16).fill(0);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += left[k * 4 + row] * right[column * 4 + k];
      out[column * 4 + row] = sum;
    }
  }
  return out;
}

function apply(matrix, point) {
  return [
    matrix[0] * point[0] + matrix[4] * point[1] + matrix[8] * point[2] + matrix[12],
    matrix[1] * point[0] + matrix[5] * point[1] + matrix[9] * point[2] + matrix[13],
    matrix[2] * point[0] + matrix[6] * point[1] + matrix[10] * point[2] + matrix[14],
  ];
}

function distance(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function parseModel(file) {
  const doc = readGlb(file);
  if (!doc) return null;
  const nodes = doc.json.nodes.map((node, index) => ({
    index,
    name: node.name || `node_${index}`,
    parent: null,
    translation: node.translation || [0, 0, 0],
    rotation: node.rotation || [0, 0, 0, 1],
    mesh: node.mesh == null ? null : node.mesh,
    children: node.children || [],
  }));
  for (const node of nodes) {
    for (const child of node.children) nodes[child].parent = node.index;
  }
  const meshes = (doc.json.meshes || []).map((mesh) => {
    const primitive = mesh.primitives[0];
    const names = mesh.extras?.targetNames || [];
    return {
      name: mesh.name,
      positions: readAccessor(doc, primitive.attributes.POSITION),
      joints: primitive.attributes.JOINTS_0 == null ? null : readAccessor(doc, primitive.attributes.JOINTS_0),
      weights: primitive.attributes.WEIGHTS_0 == null ? null : readAccessor(doc, primitive.attributes.WEIGHTS_0),
      indices: readAccessor(doc, primitive.indices),
      targets: (primitive.targets || []).map((target, index) => ({
        name: names[index] || `morph_${index}`,
        deltas: readAccessor(doc, target.POSITION),
      })),
    };
  });
  const skin = doc.json.skins?.[0] || null;
  const ibms = skin ? readAccessor(doc, skin.inverseBindMatrices) : [];
  const animations = (doc.json.animations || []).map((clip) => ({
    name: clip.name,
    channels: clip.channels.map((channel) => {
      const sampler = clip.samplers[channel.sampler];
      return {
        node: channel.target.node,
        path: channel.target.path,
        times: readAccessor(doc, sampler.input),
        values: readAccessor(doc, sampler.output),
      };
    }),
  }));
  return { json: doc.json, nodes, meshes, skin, ibms, animations };
}

function globalsFor(model, overrides = new Map()) {
  const locals = model.nodes.map((node) => {
    const pose = overrides.get(node.index) || {};
    return trs(pose.translation || node.translation, pose.rotation || node.rotation);
  });
  const globals = new Array(model.nodes.length);
  const visit = (index, parent) => {
    globals[index] = parent ? multiply(parent, locals[index]) : locals[index];
    for (const child of model.nodes[index].children) visit(child, globals[index]);
  };
  model.nodes.forEach((node, index) => {
    if (node.parent == null && globals[index] == null) visit(index, null);
  });
  return globals;
}

function skinVertex(model, mesh, vertex, globals) {
  const joints = mesh.joints[vertex];
  const weights = mesh.weights[vertex];
  const point = mesh.positions[vertex];
  const out = [0, 0, 0];
  for (let slot = 0; slot < 4; slot += 1) {
    if (!weights[slot]) continue;
    const joint = model.skin.joints[joints[slot]];
    const moved = apply(multiply(globals[joint], model.ibms[joints[slot]]), point);
    out[0] += weights[slot] * moved[0];
    out[1] += weights[slot] * moved[1];
    out[2] += weights[slot] * moved[2];
  }
  return out;
}

function isolatedVertex(mesh, joint) {
  return mesh.joints.findIndex((joints, index) => joints[0] === joint && mesh.weights[index][0] > 0.99);
}

function sampleChannel(channel, time) {
  const { times, values } = channel;
  const vector = Array.isArray(values[0]);
  const width = vector ? 1 : values.length / times.length;
  const frame = (index) => (vector ? values[index] : values.slice(index * width, (index + 1) * width));
  if (time <= times[0]) return frame(0);
  if (time >= times[times.length - 1]) return frame(times.length - 1);
  let next = 1;
  while (times[next] < time) next += 1;
  const span = times[next] - times[next - 1] || 1;
  const blend = (time - times[next - 1]) / span;
  return frame(0).map((_, component) => frame(next - 1)[component] * (1 - blend) + frame(next)[component] * blend);
}

function poseAt(model, clipName, time) {
  const clip = model.animations.find((item) => item.name === clipName);
  const pose = new Map();
  if (!clip) return pose;
  for (const channel of clip.channels) {
    const current = pose.get(channel.node) || {};
    current[channel.path] = sampleChannel(channel, time);
    pose.set(channel.node, current);
  }
  return pose;
}

function nodeNamed(model, name) {
  return model.nodes.find((node) => node.name === name && node.mesh == null) || model.nodes.find((node) => node.name === name);
}

function meshNamed(model, name) {
  return model.meshes.find((mesh) => mesh.name === name);
}

function missingAsset(file, code) {
  return { ok: false, code, asset: "ASSET_MISSING", file: file || null, blocked: true };
}

function inspectSkinned(file) {
  if (!file || !fs.existsSync(file)) return missingAsset(file, "BLOCKED");
  let model;
  try {
    model = parseModel(file);
  } catch {
    return { ok: false, code: "AVATAR_LOAD_FAILED", asset: "ASSET_MISSING", file, blocked: true };
  }
  if (!model?.skin) return { ok: false, code: "AVATAR_LOAD_FAILED", asset: "ASSET_MISSING", file, blocked: true };
  const extras = model.json.extras || {};
  const names = model.meshes.map((mesh) => mesh.name);
  const head = meshNamed(model, "head");
  const morphs = head ? head.targets.map((target) => target.name) : [];
  const clips = model.animations.map((clip) => clip.name);
  const restGlobals = globalsFor(model);
  const forearm = meshNamed(model, "forearm_l");
  const upper = meshNamed(model, "upper_arm_l");
  const forearmJoint = model.skin.joints.indexOf(nodeNamed(model, "forearm_l").index);
  const upperJoint = model.skin.joints.indexOf(nodeNamed(model, "upper_arm_l").index);
  const forearmVertex = isolatedVertex(forearm, forearmJoint);
  const upperVertex = isolatedVertex(upper, upperJoint);
  const restFore = skinVertex(model, forearm, forearmVertex, restGlobals);
  const restUpper = skinVertex(model, upper, upperVertex, restGlobals);
  const bindError = Math.max(distance(restFore, forearm.positions[forearmVertex]), distance(restUpper, upper.positions[upperVertex]));
  const bent = new Map([[nodeNamed(model, "forearm_l").index, { rotation: [Math.sin(-0.4), 0, 0, Math.cos(-0.4)] }]]);
  const bentGlobals = globalsFor(model, bent);
  const forearmMotion = distance(skinVertex(model, forearm, forearmVertex, bentGlobals), restFore);
  const upperArmLeak = distance(skinVertex(model, upper, upperVertex, bentGlobals), restUpper);
  const jaw = head.targets.find((target) => target.name === "jawOpen");
  let jawVertex = 0;
  let jawDelta = 0;
  jaw.deltas.forEach((delta, index) => {
    const size = Math.max(...delta.map(Math.abs));
    if (size > jawDelta) {
      jawDelta = size;
      jawVertex = index;
    }
  });
  const brow = head.targets.find((target) => target.name === "browUp");
  const played = {};
  for (const clipName of clips) {
    const clip = model.animations.find((item) => item.name === clipName);
    const end = Math.max(...clip.channels.map((channel) => channel.times[channel.times.length - 1]));
    const early = poseAt(model, clipName, 0);
    const later = poseAt(model, clipName, end * 0.5);
    played[clipName] = JSON.stringify([...later]) !== JSON.stringify([...early]);
  }
  const triangles = model.meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0);
  const vertices = model.meshes.reduce((sum, mesh) => sum + mesh.positions.length, 0);
  const workingMorphs = (head?.targets || []).filter((target) => target.deltas.some((delta) => Math.max(...delta.map(Math.abs)) > 0.005)).map((target) => target.name);
  return {
    ok: bindError < 1e-3 && forearmMotion > 0.02 && upperArmLeak < 1e-3 && jawDelta > 0.01 && workingMorphs.length >= 7,
    file,
    vertices,
    triangles,
    joints: model.skin.joints.length,
    meshes: names,
    morphs,
    workingMorphs,
    clips,
    played,
    bindError,
    forearmMotion,
    upperArmLeak,
    jawDelta,
    jawLeavesBrow: Math.max(...brow.deltas[jawVertex].map(Math.abs)) < 1e-6,
    scannedBody: extras.scannedBody === true,
    photoreal: extras.photoreal === true,
    digitalHuman: extras.digitalHuman === true,
    limits: extras.limits || [],
    sources: extras.sources || [],
  };
}

function inspectRoom(file) {
  if (!file || !fs.existsSync(file)) return missingAsset(file, "BLOCKED");
  let model;
  try {
    model = parseModel(file);
  } catch {
    return { ok: false, code: "ROOM_LOAD_FAILED", asset: "ASSET_MISSING", file, blocked: true };
  }
  if (!model) return { ok: false, code: "ROOM_LOAD_FAILED", asset: "ASSET_MISSING", file, blocked: true };
  const extras = model.json.extras || {};
  const camera = nodeNamed(model, "camera");
  const anchor = nodeNamed(model, "pusat_anchor");
  const start = poseAt(model, "camera_tour", 0).get(camera.index).translation;
  const side = poseAt(model, "camera_tour", 2).get(camera.index).translation;
  const walkStart = poseAt(model, "walk_to_desk", 0).get(anchor.index).translation;
  const walkEnd = poseAt(model, "walk_to_desk", 3).get(anchor.index).translation;
  const sitEnd = poseAt(model, "sit", 1.5).get(anchor.index).translation;
  const chair = meshNamed(model, "chair");
  const chairCenter = chair.positions.reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]], [0, 0, 0]).map((value) => value / chair.positions.length);
  const desk = meshNamed(model, "desk");
  const deskCenter = desk.positions.reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]], [0, 0, 0]).map((value) => value / desk.positions.length);
  const walkCloser = Math.abs(walkEnd[2] - deskCenter[2]) < Math.abs(walkStart[2] - deskCenter[2]);
  return {
    ok: distance(start, side) > 1 && walkCloser && distance([sitEnd[0], 0, sitEnd[2]], [chairCenter[0], 0, chairCenter[2]]) < 0.4,
    meshes: model.meshes.map((mesh) => mesh.name),
    clips: model.animations.map((clip) => clip.name),
    cameraTravel: distance(start, side),
    walkDelta: distance(walkStart, walkEnd),
    walkCloser,
    sitNearChair: distance([sitEnd[0], 0, sitEnd[2]], [chairCenter[0], 0, chairCenter[2]]) < 0.4,
    scannedRoom: extras.scannedRoom === true,
    photoreal: extras.photoreal === true,
    estimated: extras.estimated || [],
    sources: extras.sources || [],
  };
}

module.exports = { inspectSkinned, inspectRoom, parseModel };
