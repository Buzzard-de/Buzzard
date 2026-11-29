#!/usr/bin/env python3
"""Build Pusat's skinned body and constructed office.

The photographs supply proportions, colours, and the front of the face.
They are not a scan. Unseen surfaces stay marked as estimated.
"""
import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
AVATAR = ROOT / "data" / "models" / "avatars"
OFFICE = ROOT / "public" / "council" / "pusat-office"

# Stature is not written in the photographs. The suit's span in the standing
# frame is used only as a ratio. 1.78 m is an assumed scale, not a measurement.
STATURE = 1.78


def sample_color(path, pred):
    image = np.asarray(Image.open(path).convert("RGB"))
    hit = pred(image)
    if not np.any(hit):
        raise SystemExit(f"no sample in {path}")
    return [float(v) / 255.0 for v in image[hit].mean(axis=0)]


def quat(axis, angle):
    half = angle * 0.5
    s = math.sin(half)
    return (axis[0] * s, axis[1] * s, axis[2] * s, math.cos(half))


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def mat_from_trs(translation, rotation=(0, 0, 0, 1)):
    x, y, z, w = rotation
    matrix = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), translation[0]],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), translation[1]],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), translation[2]],
        [0, 0, 0, 1],
    ], dtype=np.float32)
    return matrix


def invert_rigid(matrix):
    rotation = matrix[:3, :3]
    translation = matrix[:3, 3]
    out = np.eye(4, dtype=np.float32)
    out[:3, :3] = rotation.T
    out[:3, 3] = -rotation.T @ translation
    return out


class Builder:
    def __init__(self):
        self.joints = []
        self.meshes = []
        self.animations = []
        self.materials = []
        self.images = []

    def joint(self, name, parent, translation, rotation=(0, 0, 0, 1)):
        index = len(self.joints)
        self.joints.append({
            "name": name,
            "parent": parent,
            "translation": tuple(float(v) for v in translation),
            "rotation": tuple(float(v) for v in rotation),
        })
        return index

    def material(self, name, color, texture=None, alpha_mode=None):
        index = len(self.materials)
        self.materials.append({
            "name": name,
            "color": [float(c) for c in color] + [1],
            "texture": texture,
            "alphaMode": alpha_mode,
        })
        return index

    def mesh(self, name, positions, indices, joints, weights, material, targets=None, uvs=None, shown=True):
        self.meshes.append({
            "name": name,
            "positions": np.asarray(positions, dtype=np.float32),
            "indices": np.asarray(indices, dtype=np.uint32),
            "joints": np.asarray(joints, dtype=np.uint8),
            "weights": np.asarray(weights, dtype=np.float32),
            "material": material,
            "targets": targets or [],
            "uvs": None if uvs is None else np.asarray(uvs, dtype=np.float32),
            "shown": shown,
        })

    def globals_at(self, rotations=None, translations=None):
        rotations = rotations or {}
        translations = translations or {}
        out = [None] * len(self.joints)
        for index, joint in enumerate(self.joints):
            local = mat_from_trs(
                translations.get(joint["name"], joint["translation"]),
                rotations.get(joint["name"], joint["rotation"]),
            )
            out[index] = local if joint["parent"] is None else out[joint["parent"]] @ local
        return out

    def bind_globals(self):
        return self.globals_at()


def weights_for(count, pairs):
    joints = np.zeros((count, 4), dtype=np.uint8)
    weights = np.zeros((count, 4), dtype=np.float32)
    for index, (pair, blend) in enumerate(pairs):
        joints[index, 0] = pair[0]
        weights[index, 0] = blend
        if len(pair) > 1:
            joints[index, 1] = pair[1]
            weights[index, 1] = 1 - blend
        else:
            weights[index, 0] = 1
    return joints, weights


def add_capsule(builder, name, start, end, radius, material, bone, parent_bone=None, child_bone=None, sides=10):
    axis = end - start
    length = float(np.linalg.norm(axis))
    if length < 1e-5:
        raise SystemExit(f"empty bone {name}")
    direction = axis / length
    helper = np.array([1, 0, 0], dtype=np.float64) if abs(direction[0]) < 0.9 else np.array([0, 1, 0], dtype=np.float64)
    side = np.cross(direction, helper)
    side /= np.linalg.norm(side)
    up = np.cross(side, direction)
    rings = 6
    positions = []
    pairs = []
    for ring in range(rings + 1):
        u = ring / rings
        center = start + axis * u
        for step in range(sides):
            theta = step / sides * math.tau
            offset = (math.cos(theta) * side + math.sin(theta) * up) * radius
            positions.append(center + offset)
            if u < 0.18 and parent_bone is not None:
                pairs.append(((bone, parent_bone), 0.35 + u))
            elif u > 0.82 and child_bone is not None:
                pairs.append(((bone, child_bone), 0.85))
            elif 0.35 < u < 0.65:
                pairs.append(((bone,), 1))
            else:
                pairs.append(((bone,), 1))
    indices = []
    for ring in range(rings):
        for step in range(sides):
            a = ring * sides + step
            b = ring * sides + (step + 1) % sides
            c = a + sides
            d = b + sides
            indices.extend((a, c, b, b, c, d))
    joints, weights = weights_for(len(positions), pairs)
    builder.mesh(name, positions, indices, joints, weights, material)


def build_human(builder):
    suit = sample_color(ROOT / "public/council/pusat-body.png", lambda image: (
        (image.mean(axis=2) < 28)
        & (np.arange(image.shape[0])[:, None] > 480)
        & (np.arange(image.shape[0])[:, None] < 760)
        & (np.arange(image.shape[1])[None, :] > 160)
        & (np.arange(image.shape[1])[None, :] < 420)
    ))
    skin = sample_color(AVATAR / "pusat-face.png", lambda image: (
        (image[:, :, 0] > 130) & (image[:, :, 0] < 210)
        & (image[:, :, 0] > image[:, :, 1] + 15)
        & (image[:, :, 1] > image[:, :, 2])
        & (np.arange(image.shape[0])[:, None] > 180)
        & (np.arange(image.shape[0])[:, None] < 520)
        & (np.arange(image.shape[1])[None, :] > 180)
        & (np.arange(image.shape[1])[None, :] < 460)
    ))
    hair = sample_color(AVATAR / "pusat-side.png", lambda image: (
        (image.mean(axis=2) < 40)
        & (np.arange(image.shape[0])[:, None] > 20)
        & (np.arange(image.shape[0])[:, None] < 120)
    ))
    skin_m = builder.material("skin", skin)
    head_m = builder.material("head", [1, 1, 1], texture=0)
    suit_m = builder.material("suit", suit)
    hair_m = builder.material("hair", hair)
    eye_m = builder.material("eye", [0.12, 0.09, 0.07])
    builder.images.append("pusat-face.png")

    hips = builder.joint("hips", None, (0, 0.96, 0))
    spine = builder.joint("spine", hips, (0, 0.12, 0))
    chest = builder.joint("chest", spine, (0, 0.18, 0))
    neck = builder.joint("neck", chest, (0, 0.20, 0))
    head = builder.joint("head", neck, (0, 0.12, 0))
    jaw = builder.joint("jaw", head, (0, -0.045, 0.02))
    eye_l = builder.joint("eye_l", head, (-0.028, 0.018, 0.086))
    eye_r = builder.joint("eye_r", head, (0.028, 0.018, 0.086))
    clav_l = builder.joint("clavicle_l", chest, (-0.06, 0.14, 0))
    arm_l = builder.joint("upper_arm_l", clav_l, (-0.14, -0.02, 0))
    fore_l = builder.joint("forearm_l", arm_l, (0, -0.28, 0))
    hand_l = builder.joint("hand_l", fore_l, (-0.015, -0.24, 0.05))
    clav_r = builder.joint("clavicle_r", chest, (0.06, 0.14, 0))
    arm_r = builder.joint("upper_arm_r", clav_r, (0.14, -0.02, 0))
    fore_r = builder.joint("forearm_r", arm_r, (0, -0.28, 0))
    hand_r = builder.joint("hand_r", fore_r, (0.015, -0.24, 0.05))
    fingers = {}
    for side, hand in (("l", hand_l), ("r", hand_r)):
        sign = -1 if side == "l" else 1
        for order, finger in enumerate(("thumb", "index", "middle", "ring", "pinky")):
            spread = (order - 2) * 0.013 * sign
            forward = 0.028 if finger == "thumb" else 0.016
            proximal = builder.joint(f"{finger}_{side}", hand, (spread, -0.018, forward), quat((1, 0, 0), 0.22))
            distal = builder.joint(f"{finger}_{side}_distal", proximal, (0, -0.028, 0), quat((1, 0, 0), 0.35))
            fingers[f"{finger}_{side}"] = (proximal, distal)
    thigh_l = builder.joint("thigh_l", hips, (-0.10, -0.04, 0))
    shin_l = builder.joint("shin_l", thigh_l, (0, -0.44, 0))
    foot_l = builder.joint("foot_l", shin_l, (0, -0.42, 0.02))
    thigh_r = builder.joint("thigh_r", hips, (0.10, -0.04, 0))
    shin_r = builder.joint("shin_r", thigh_r, (0, -0.44, 0))
    foot_r = builder.joint("foot_r", shin_r, (0, -0.42, 0.02))

    world = builder.bind_globals()

    def at(index):
        return world[index][:3, 3].astype(np.float64)

    add_capsule(builder, "neck", at(chest) + np.array([0, 0.06, 0]), at(head) + np.array([0, -0.02, 0]), 0.06, skin_m, neck, chest, head)
    add_capsule(builder, "torso", at(hips) + np.array([0, -0.10, 0]), at(chest) + np.array([0, 0.16, 0]), 0.16, suit_m, chest, spine, neck)
    add_capsule(builder, "upper_arm_l", at(arm_l), at(fore_l), 0.045, suit_m, arm_l, clav_l, fore_l)
    add_capsule(builder, "forearm_l", at(fore_l), at(hand_l), 0.038, suit_m, fore_l, arm_l, hand_l)
    add_capsule(builder, "hand_l", at(hand_l), at(hand_l) + np.array([0, -0.045, 0.02]), 0.02, skin_m, hand_l, fore_l, None)
    add_capsule(builder, "upper_arm_r", at(arm_r), at(fore_r), 0.045, suit_m, arm_r, clav_r, fore_r)
    add_capsule(builder, "forearm_r", at(fore_r), at(hand_r), 0.038, suit_m, fore_r, arm_r, hand_r)
    add_capsule(builder, "hand_r", at(hand_r), at(hand_r) + np.array([0, -0.045, 0.02]), 0.02, skin_m, hand_r, fore_r, None)
    add_capsule(builder, "thigh_l", at(thigh_l), at(shin_l), 0.07, suit_m, thigh_l, hips, shin_l)
    add_capsule(builder, "shin_l", at(shin_l), at(foot_l), 0.05, suit_m, shin_l, thigh_l, foot_l)
    add_capsule(builder, "foot_l", at(foot_l), at(foot_l) + np.array([0, -0.028, 0.16]), 0.032, suit_m, foot_l, shin_l, None)
    add_capsule(builder, "thigh_r", at(thigh_r), at(shin_r), 0.07, suit_m, thigh_r, hips, shin_r)
    add_capsule(builder, "shin_r", at(shin_r), at(foot_r), 0.05, suit_m, shin_r, thigh_r, foot_r)
    add_capsule(builder, "foot_r", at(foot_r), at(foot_r) + np.array([0, -0.028, 0.16]), 0.032, suit_m, foot_r, shin_r, None)
    for name, (proximal, distal) in fingers.items():
        add_capsule(builder, name, at(proximal), at(distal) + (world[distal][:3, :3] @ np.array([0, -0.026, 0])), 0.007, skin_m, proximal, hand_l if name.endswith("_l") else hand_r, distal)

    head_center = at(head)
    rings, segs = 24, 32
    positions = []
    uvs = []
    local = []
    for ring in range(rings + 1):
        phi = ring / rings * math.pi
        for step in range(segs):
            theta = step / segs * math.tau
            x = math.sin(phi) * math.cos(theta) * 0.082
            y = math.cos(phi) * 0.118
            z = math.sin(phi) * math.sin(theta) * 0.096
            sx, sy, sz = x, y, z
            # Smooth falloff only. A hard shelf turns the portrait into stripes.
            # The side photograph does not measure the far side of the nose or the ear folds.
            if z > 0.015:
                def bump(px, py, sig):
                    return math.exp(-((sx - px) ** 2 + (sy - py) ** 2) / (2 * sig * sig))
                sx *= 1 - 0.08 * max(0.0, z) / 0.096
                sz += 0.012 * bump(0, -0.002, 0.018) * math.exp(-(sx * sx) / (2 * 0.011 * 0.011))
                sz -= 0.007 * (bump(-0.028, 0.018, 0.013) + bump(0.028, 0.018, 0.013))
                sz += 0.004 * bump(0, 0.055, 0.022)
                sz += 0.003 * bump(0, -0.032, 0.016)
                if sy < -0.015:
                    taper = min(1.0, (-0.015 - sy) / 0.07)
                    sx *= 1 - 0.18 * taper
                    sz += 0.006 * taper * math.exp(-(sx * sx) / (2 * 0.016 * 0.016))
            positions.append(head_center + np.array([sx, sy, sz]))
            local.append((sx, sy, sz))
            # Portrait is 632x1320. Pupils sit near v=0.142. Chin skin ends near v=0.29.
            if y > 0.085 or z <= 0.015 or y < -0.09:
                uvs.append((0.50, 0.03))
            else:
                u = 0.5665 - (x / 0.028) * 0.0695
                v = 0.062 + (0.07 - y) / 0.14 * 0.210
                uvs.append((min(0.74, max(0.36, u)), min(0.285, max(0.048, v))))
    indices = []
    for ring in range(rings):
        for step in range(segs):
            a = ring * segs + step
            b = ring * segs + (step + 1) % segs
            c = a + segs
            d = b + segs
            indices.extend((a, c, b, b, c, d))
    count = len(positions)
    joints = np.zeros((count, 4), dtype=np.uint8)
    weights = np.zeros((count, 4), dtype=np.float32)
    names = ["jawOpen", "mouthSmile", "eyeBlinkLeft", "eyeBlinkRight", "browUp", "mouthFunnel", "viseme_aa"]
    deltas = {name: np.zeros((count, 3), dtype=np.float32) for name in names}
    for index, (x, y, z) in enumerate(local):
        jaw_blend = 1 if y < -0.03 and z > 0 else 0
        joints[index, 0] = jaw if jaw_blend else head
        weights[index, 0] = 0.72 if jaw_blend else 1
        if jaw_blend:
            joints[index, 1] = head
            weights[index, 1] = 0.28
        if y < -0.03 and z > 0.04:
            deltas["jawOpen"][index] = (0, -0.02, 0.01)
        if -0.04 < y < -0.008 and z > 0.045 and 0.02 < abs(x) < 0.05:
            deltas["mouthSmile"][index] = (math.copysign(0.006, x), 0.01, 0)
        if 0.02 < y < 0.042 and z > 0.04 and x < -0.006:
            deltas["eyeBlinkLeft"][index] = (0, -0.01, -0.004)
        if 0.02 < y < 0.042 and z > 0.04 and x > 0.006:
            deltas["eyeBlinkRight"][index] = (0, -0.01, -0.004)
        if 0.05 < y < 0.078 and z > 0.035:
            deltas["browUp"][index] = (0, 0.008, 0.002)
        if -0.036 < y < -0.008 and abs(x) < 0.03 and z > 0.05:
            deltas["mouthFunnel"][index] = (-0.35 * x, 0, 0.008)
            deltas["viseme_aa"][index] = (0, -0.02, 0.006)
    for name in names:
        if float(np.abs(deltas[name]).max()) < 0.005:
            raise SystemExit(f"empty morph {name}")
    builder.mesh("head", positions, indices, joints, weights, head_m, [(name, deltas[name]) for name in names], uvs)

    def ball(name, center, radius, material, bone, slices=8):
        verts = []
        for ring in range(slices + 1):
            phi = ring / slices * math.pi
            for step in range(slices):
                theta = step / slices * math.tau
                verts.append(center + np.array([
                    math.sin(phi) * math.cos(theta),
                    math.cos(phi),
                    math.sin(phi) * math.sin(theta),
                ]) * radius)
        idx = []
        for ring in range(slices):
            for step in range(slices):
                a = ring * slices + step
                b = ring * slices + (step + 1) % slices
                c = a + slices
                d = b + slices
                idx.extend((a, c, b, b, c, d))
        pairs = [((bone,), 1) for _ in verts]
        joints_b, weights_b = weights_for(len(verts), pairs)
        builder.mesh(name, verts, idx, joints_b, weights_b, material)

    ball("eye_l", at(eye_l), 0.0045, eye_m, eye_l)
    ball("eye_r", at(eye_r), 0.0045, eye_m, eye_r)
    ball("bun", head_center + np.array([0, 0.04, -0.09]), 0.042, hair_m, head)
    for side, sign in (("l", -1), ("r", 1)):
        ball(f"ear_{side}", head_center + np.array([sign * 0.078, -0.012, 0.0]), 0.02, skin_m, head, slices=8)
        ear = builder.meshes[-1]
        center = head_center + np.array([sign * 0.078, -0.012, 0.0])
        ear["positions"] = np.asarray(center + (ear["positions"] - center) * np.array([0.55, 1.35, 0.38]), dtype=np.float32)
        ball(f"deltoid_{side}", at(arm_l if side == "l" else arm_r), 0.055, suit_m, arm_l if side == "l" else arm_r, slices=6)
        ball(f"elbow_{side}", at(fore_l if side == "l" else fore_r), 0.042, suit_m, fore_l if side == "l" else fore_r, slices=6)
        ball(f"knee_{side}", at(shin_l if side == "l" else shin_r), 0.055, suit_m, shin_l if side == "l" else shin_r, slices=6)

    def rot_keys(times, angles, axis=(1, 0, 0)):
        return times, [quat(axis, angle) for angle in angles]

    builder.animations.append({
        "name": "idle",
        "rotations": {"spine": rot_keys([0, 2, 4], [0, 0.03, 0])},
    })
    builder.animations.append({
        "name": "breathe",
        "rotations": {"chest": rot_keys([0, 1.6, 3.2], [0, 0.07, 0])},
    })
    builder.animations.append({
        "name": "head_turn",
        "rotations": {"head": rot_keys([0, 0.8, 1.6], [0, 0.5, -0.5], (0, 1, 0))},
    })
    builder.animations.append({
        "name": "blink",
        "weights": {"head": ([0, 0.12, 0.24], [[0, 0, 0, 0, 0, 0, 0], [0, 0, 1, 1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]])},
    })
    builder.animations.append({
        "name": "look",
        "rotations": {
            "eye_l": rot_keys([0, 0.6, 1.2], [0, 0.35, -0.35], (0, 1, 0)),
            "eye_r": rot_keys([0, 0.6, 1.2], [0, 0.35, -0.35], (0, 1, 0)),
        },
    })
    builder.animations.append({
        "name": "gesture",
        "rotations": {
            "upper_arm_l": rot_keys([0, 0.8], [0, -0.7]),
            "forearm_l": rot_keys([0, 0.8], [0, -0.5]),
        },
    })
    builder.animations.append({
        "name": "fingers",
        "rotations": {
            f"{finger}_{side}": rot_keys([0, 0.5], [0, 0.7 if finger != "thumb" else 0.4])
            for side in ("l", "r")
            for finger in ("thumb", "index", "middle", "ring", "pinky")
        },
    })
    builder.animations.append({
        "name": "expression",
        "weights": {"head": ([0, 0.4], [[0, 0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0.4, 0, 0]])},
    })
    builder.animations.append({
        "name": "talk",
        "weights": {"head": ([0, 0.16, 0.32], [[0, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0.2, 0.7], [0, 0, 0, 0, 0, 0, 0]])},
    })
    walk_times = [0, 0.25, 0.5, 0.75, 1]
    builder.animations.append({
        "name": "walk",
        "translations": {"hips": (walk_times, [(0, 0.96, step * 0.35) for step in range(5)])},
        "rotations": {
            "thigh_l": rot_keys(walk_times, [0.4, -0.4, 0.4, -0.4, 0]),
            "thigh_r": rot_keys(walk_times, [-0.4, 0.4, -0.4, 0.4, 0]),
            "shin_l": rot_keys(walk_times, [0.2, 0.7, 0.2, 0.0, 0]),
            "shin_r": rot_keys(walk_times, [0.2, 0.0, 0.2, 0.7, 0]),
        },
    })
    builder.animations.append({
        "name": "sit",
        "translations": {"hips": ([0, 1.2], [(0, 0.96, 0), (0, 0.63, 0)])},
        "rotations": {
            "thigh_l": rot_keys([0, 1.2], [0, -1.35]),
            "thigh_r": rot_keys([0, 1.2], [0, -1.35]),
            "shin_l": rot_keys([0, 1.2], [0, 1.45]),
            "shin_r": rot_keys([0, 1.2], [0, 1.45]),
        },
    })
    return {"suit": suit, "skin": skin, "hair": hair}


def build_office(builder):
    image = np.asarray(Image.open(OFFICE / "desk.png").convert("RGB"))
    gold = [float(v) / 255 for v in image[700:760, 760:900].mean(axis=(0, 1))]
    floor_m = builder.material("floor", [0.08, 0.07, 0.06])
    wall_m = builder.material("wall", [0.05, 0.05, 0.06])
    glass_m = builder.material("glass", [0.45, 0.62, 0.78])
    desk_m = builder.material("desk", gold)
    cloth_m = builder.material("cloth", [0.10, 0.07, 0.05])
    wood_m = builder.material("wood", [0.18, 0.11, 0.05])

    def box(name, center, size, material):
        cx, cy, cz = center
        sx, sy, sz = (value / 2 for value in size)
        corners = []
        for z in (-sz, sz):
            for y in (-sy, sy):
                for x in (-sx, sx):
                    corners.append((cx + x, cy + y, cz + z))
        # 8 corners, 12 triangles via the standard cube faces
        faces = [
            (0, 2, 3, 1),
            (4, 5, 7, 6),
            (0, 1, 5, 4),
            (2, 6, 7, 3),
            (0, 4, 6, 2),
            (1, 3, 7, 5),
        ]
        positions = []
        indices = []
        for face in faces:
            start = len(positions)
            for corner in face:
                positions.append(corners[corner])
            indices.extend((start, start + 1, start + 2, start, start + 2, start + 3))
        count = len(positions)
        builder.mesh(name, positions, indices, np.zeros((count, 4), np.uint8), np.zeros((count, 4), np.float32), material)

    radius = 4.2
    floor_pts = []
    for step in range(8):
        angle = step / 8 * math.tau + math.pi / 8
        floor_pts.append((math.cos(angle) * radius, 0, math.sin(angle) * radius))
    positions = [(0, 0, 0)] + floor_pts
    indices = []
    for step in range(8):
        indices.extend((0, 1 + step, 1 + (step + 1) % 8))
    count = len(positions)
    builder.mesh("floor", positions, indices, np.zeros((count, 4), np.uint8), np.zeros((count, 4), np.float32), floor_m)
    wall_pos = []
    wall_idx = []
    window_pos = []
    window_idx = []
    for step in range(8):
        a = floor_pts[step]
        b = floor_pts[(step + 1) % 8]
        base = len(wall_pos)
        wall_pos.extend((a, b, (b[0], 3.1, b[2]), (a[0], 3.1, a[2])))
        wall_idx.extend((base, base + 1, base + 2, base, base + 2, base + 3))
        if step % 2 == 0:
            inset_a = (a[0] * 0.98, 0.8, a[2] * 0.98)
            inset_b = (b[0] * 0.98, 0.8, b[2] * 0.98)
            start = len(window_pos)
            window_pos.extend((inset_a, inset_b, (inset_b[0], 2.6, inset_b[2]), (inset_a[0], 2.6, inset_a[2])))
            window_idx.extend((start, start + 1, start + 2, start, start + 2, start + 3))
    count = len(wall_pos)
    builder.mesh("wall", wall_pos, wall_idx, np.zeros((count, 4), np.uint8), np.zeros((count, 4), np.float32), wall_m)
    count = len(window_pos)
    builder.mesh("window", window_pos, window_idx, np.zeros((count, 4), np.uint8), np.zeros((count, 4), np.float32), glass_m)
    box("desk", (0, 0.74, 0.35), (2.3, 0.08, 1.05), desk_m)
    # Seat and back stay one mesh so the sitter is not inside a solid block.
    # The centroid remains on the photographed chair spot.
    box("chair", (0, 0.48, -0.85), (0.62, 0.08, 0.62), cloth_m)
    box("chair_back", (0, 0.86, -1.14), (0.62, 0.62, 0.08), cloth_m)
    seat = next(mesh for mesh in builder.meshes if mesh["name"] == "chair")
    back = builder.meshes.pop()
    base = len(seat["positions"])
    seat["positions"] = np.vstack([seat["positions"], back["positions"]])
    seat["indices"] = np.concatenate([seat["indices"], back["indices"] + base])
    seat["joints"] = np.vstack([seat["joints"], back["joints"]])
    seat["weights"] = np.vstack([seat["weights"], back["weights"]])
    box("sofa", (0, 0.4, 2.6), (2.1, 0.55, 0.8), cloth_m)
    box("bookshelf", (-3.35, 1.15, 0.2), (0.08, 2.2, 2.2), wood_m)
    for shelf_y in (0.35, 0.85, 1.35, 1.85):
        box("shelf", (-3.22, shelf_y, 0.2), (0.28, 0.04, 2.05), wood_m)
        shelf = builder.meshes.pop()
        host = next(mesh for mesh in builder.meshes if mesh["name"] == "bookshelf")
        base = len(host["positions"])
        host["positions"] = np.vstack([host["positions"], shelf["positions"]])
        host["indices"] = np.concatenate([host["indices"], shelf["indices"] + base])
        host["joints"] = np.vstack([host["joints"], shelf["joints"]])
        host["weights"] = np.vstack([host["weights"], shelf["weights"]])
    box("meeting_table", (2.4, 0.74, -1.6), (1.8, 0.08, 0.9), desk_m)
    box("meeting_chair", (2.4, 0.46, -0.9), (0.48, 0.08, 0.48), cloth_m)
    box("meeting_back", (2.4, 0.78, -1.1), (0.48, 0.5, 0.06), cloth_m)
    back = builder.meshes.pop()
    host = next(mesh for mesh in builder.meshes if mesh["name"] == "meeting_chair")
    base = len(host["positions"])
    host["positions"] = np.vstack([host["positions"], back["positions"]])
    host["indices"] = np.concatenate([host["indices"], back["indices"] + base])
    host["joints"] = np.vstack([host["joints"], back["joints"]])
    host["weights"] = np.vstack([host["weights"], back["weights"]])
    builder.animations.append({
        "name": "camera_tour",
        "translations": {"camera": ([0, 2, 4, 6], [(0, 1.55, 3.15), (2.4, 1.55, 1.1), (-2.4, 1.55, 1.1), (0, 2.7, 2.2)])},
    })
    builder.animations.append({
        "name": "walk_to_desk",
        "translations": {"pusat_anchor": ([0, 3], [(0, 0, 3.4), (0, 0, 1.15)])},
    })
    builder.animations.append({
        "name": "sit",
        "translations": {"pusat_anchor": ([0, 1.5], [(0, 0, 1.15), (0, 0, -0.85)])},
    })


def pack_glb(builder, path, extras, skinned):
    blobs = []
    views = []
    accessors = []

    def push(array, component, kind, target=None):
        array = np.asarray(array)
        if component == 5126:
            array = array.astype(np.float32, copy=False)
        if kind == "SCALAR":
            array = array.reshape(-1)
        raw = np.ascontiguousarray(array).tobytes()
        offset = sum(len(blob) for blob in blobs)
        pad = (4 - (len(raw) % 4)) % 4
        blobs.append(raw + b"\x00" * pad)
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw)}
        if target:
            view["target"] = target
        views.append(view)
        acc = {
            "bufferView": len(views) - 1,
            "componentType": component,
            "count": int(array.shape[0]),
            "type": kind,
        }
        if kind == "VEC3" and array.shape[1] == 3 and component == 5126:
            acc["min"] = array.min(axis=0).astype(float).tolist()
            acc["max"] = array.max(axis=0).astype(float).tolist()
        accessors.append(acc)
        return len(accessors) - 1

    nodes = []
    for joint in builder.joints:
        node = {"name": joint["name"], "translation": list(joint["translation"])}
        if joint["rotation"] != (0, 0, 0, 1):
            node["rotation"] = list(joint["rotation"])
        nodes.append(node)
    for index, joint in enumerate(builder.joints):
        if joint["parent"] is None:
            continue
        nodes[joint["parent"]].setdefault("children", []).append(index)

    mesh_defs = []
    mesh_nodes = []
    for mesh in builder.meshes:
        attributes = {"POSITION": push(mesh["positions"], 5126, "VEC3", 34962)}
        if mesh["uvs"] is not None:
            attributes["TEXCOORD_0"] = push(mesh["uvs"], 5126, "VEC2", 34962)
        if skinned and float(mesh["weights"].sum()) > 0:
            attributes["JOINTS_0"] = push(mesh["joints"], 5121, "VEC4", 34962)
            attributes["WEIGHTS_0"] = push(mesh["weights"], 5126, "VEC4", 34962)
        primitive = {
            "attributes": attributes,
            "indices": push(mesh["indices"].astype(np.uint16), 5123, "SCALAR", 34963),
            "material": mesh["material"],
        }
        if mesh["targets"]:
            primitive["targets"] = [{"POSITION": push(delta, 5126, "VEC3", 34962)} for _name, delta in mesh["targets"]]
            mesh_def = {
                "name": mesh["name"],
                "primitives": [primitive],
                "extras": {"targetNames": [name for name, _delta in mesh["targets"]]},
            }
        else:
            mesh_def = {"name": mesh["name"], "primitives": [primitive]}
        mesh_defs.append(mesh_def)
        node = {"name": mesh["name"], "mesh": len(mesh_defs) - 1}
        if skinned and float(mesh["weights"].sum()) > 0:
            node["skin"] = 0
        mesh_nodes.append(node)

    extra_nodes = []
    if not skinned:
        extra_nodes.append({"name": "camera", "translation": [0, 1.6, 6.2]})
        extra_nodes.append({"name": "pusat_anchor", "translation": [0, 0, 3.4]})

    ibms = None
    if skinned:
        worlds = builder.bind_globals()
        ibms = np.stack([invert_rigid(world).T.reshape(-1) for world in worlds]).astype(np.float32)

    images = [{"uri": uri, "mimeType": "image/png"} for uri in builder.images]
    textures = [{"source": index} for index in range(len(images))]
    materials = []
    for material in builder.materials:
        pbr = {"baseColorFactor": material["color"], "metallicFactor": 0.05, "roughnessFactor": 0.7}
        if material["texture"] is not None:
            pbr["baseColorTexture"] = {"index": material["texture"]}
        entry = {"name": material["name"], "pbrMetallicRoughness": pbr}
        if material.get("alphaMode"):
            entry["alphaMode"] = material["alphaMode"]
            entry["alphaCutoff"] = 0.45
        materials.append(entry)

    shown_mesh_nodes = [
        len(builder.joints) + index
        for index, mesh in enumerate(builder.meshes)
        if mesh.get("shown", True)
    ]
    all_nodes = nodes + mesh_nodes + extra_nodes
    joint_index = {joint["name"]: index for index, joint in enumerate(builder.joints)}
    mesh_index = {node["name"]: len(builder.joints) + index for index, node in enumerate(mesh_nodes)}
    extra_index = {node["name"]: len(builder.joints) + len(mesh_nodes) + index for index, node in enumerate(extra_nodes)}

    def node_for(name, path_name):
        if path_name == "weights":
            return mesh_index[name]
        if name in joint_index:
            return joint_index[name]
        return extra_index[name]

    animations = []
    for clip in builder.animations:
        channels = []
        samplers = []
        for path_name, tracks in (("rotation", clip.get("rotations", {})), ("translation", clip.get("translations", {})), ("weights", clip.get("weights", {}))):
            for node_name, (times, values) in tracks.items():
                samplers.append({
                    "input": push(np.asarray(times, dtype=np.float32), 5126, "SCALAR"),
                    "output": push(np.asarray(values, dtype=np.float32), 5126, "VEC4" if path_name == "rotation" else ("VEC3" if path_name == "translation" else "SCALAR")),
                    "interpolation": "LINEAR",
                })
                channels.append({"sampler": len(samplers) - 1, "target": {"node": node_for(node_name, path_name), "path": path_name}})
        animations.append({"name": clip["name"], "samplers": samplers, "channels": channels})

    skin_accessor = None
    if skinned:
        skin_accessor = push(ibms.reshape(-1, 16), 5126, "MAT4")
    blob = b"".join(blobs)
    gltf = {
        "asset": {"version": "2.0", "generator": "buzzard-pusat-stage1"},
        "extras": extras,
        "scene": 0,
        "scenes": [{"nodes": [0] + shown_mesh_nodes + list(range(len(nodes) + len(mesh_nodes), len(all_nodes)))}],
        "nodes": all_nodes,
        "meshes": mesh_defs,
        "materials": materials,
        "animations": animations,
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": views,
        "accessors": accessors,
    }
    if images:
        gltf["images"] = images
        gltf["textures"] = textures
    if skinned:
        gltf["skins"] = [{
            "name": "pusat",
            "joints": list(range(len(builder.joints))),
            "inverseBindMatrices": skin_accessor,
        }]
    text = json.dumps(gltf, separators=(",", ":")).encode("utf8")
    text += b" " * ((4 - len(text) % 4) % 4)
    binary = blob + b"\x00" * ((4 - len(blob) % 4) % 4)
    total = 12 + 8 + len(text) + 8 + len(binary)
    header = struct.pack("<4sII", b"glTF", 2, total)
    path.write_bytes(header + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)


def _flood(allowed, seed_y, seed_x):
    height, width = allowed.shape
    seen = np.zeros((height, width), np.uint8)
    if not allowed[seed_y, seed_x]:
        return seen.astype(bool)
    stack = [(int(seed_y), int(seed_x))]
    seen[seed_y, seed_x] = 1
    while stack:
        y, x = stack.pop()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < height and 0 <= nx < width and not seen[ny, nx] and allowed[ny, nx]:
                seen[ny, nx] = 1
                stack.append((ny, nx))
    return seen.astype(bool)


def standing_cutout():
    """Keep the standing photograph's own pixels. The face is not warped."""
    image = np.asarray(Image.open(ROOT / "public/council/pusat-body.png").convert("RGB"))
    height, width, _ = image.shape
    red, green_c, blue = [image[:, :, channel].astype(np.int16) for channel in range(3)]
    mean = image.mean(axis=2)
    foliage = ((green_c > red + 6) & (green_c > 45)) | ((red > 80) & (green_c > 70) & (blue < 80) & (red < 190) & (green_c + 25 > red))
    suit = (mean < 64) & ~foliage & (np.arange(width)[None, :] > 50) & (np.arange(width)[None, :] < width - 25)
    body = _flood(suit, 720, 330)
    mask = body.copy()
    for y in range(280, 1020):
        xs = np.where(body[y])[0]
        if len(xs) < 2:
            continue
        previous = int(xs[0])
        for x in map(int, xs[1:]):
            gap = x - previous
            if 1 < gap < 180:
                span = mean[y, previous + 1:x]
                if span.size and float(span.mean()) < 180 and float(span.std()) < 26 and not foliage[y, previous + 1:x].any():
                    mask[y, previous + 1:x] = True
            previous = x
    center_x = 332
    head = np.zeros((height, width), bool)
    previous_span = None
    for y in range(30, 320):
        if foliage[y, center_x] or mean[y, center_x] > 230:
            previous_span = None
            continue
        left = center_x
        while left > 200 and mean[y, left] < 218 and not foliage[y, left]:
            left -= 1
        right = center_x
        while right < 460 and mean[y, right] < 218 and not foliage[y, right]:
            right += 1
        if right - left < 12 or right - left > 210:
            if previous_span is None:
                continue
            left, right = previous_span
        head[y, left + 1:right] = (mean[y, left + 1:right] < 230) & ~foliage[y, left + 1:right]
        previous_span = (left, right)
    mask |= head
    outside = _flood(~mask, 0, 0)
    mask |= ~mask & ~outside
    person = _flood(mask, 720, 330)
    if not person[150, 332]:
        person |= _flood(mask, 150, 332)
    leaf = ((green_c > 90) & (blue < 110) & (green_c + 20 > red) & (green_c > blue + 15) & (mean > 40)) | ((blue + 18 < red) & (blue + 12 < green_c) & (np.abs(red - green_c) < 35) & (mean < 130))
    for _ in range(24):
        ring = person.copy()
        ring[:-1] |= person[1:]
        ring[1:] |= person[:-1]
        ring[:, :-1] |= person[:, 1:]
        ring[:, 1:] |= person[:, :-1]
        outside = ring & ~person
        boundary = outside.copy()
        boundary[:-1] |= outside[1:]
        boundary[1:] |= outside[:-1]
        boundary[:, :-1] |= outside[:, 1:]
        boundary[:, 1:] |= outside[:, :-1]
        drop = person & boundary & leaf
        if int(drop.sum()) < 8:
            break
        person &= ~drop
    person = _flood(person, 720, 330)
    if not person[150, 332]:
        person |= _flood(person, 150, 332)
    rows, cols = np.where(person)
    y0, y1, x0, x1 = int(rows.min()), int(rows.max()), int(cols.min()), int(cols.max())
    crop = image[y0:y1 + 1, x0:x1 + 1]
    alpha = person[y0:y1 + 1, x0:x1 + 1].astype(np.uint8) * 255
    cut = np.dstack([crop, alpha])
    Image.fromarray(cut).save(AVATAR / "pusat-figure.png")
    return cut


def add_photo_figure(builder):
    cut = standing_cutout()
    height, width, _ = cut.shape
    alpha = cut[:, :, 3] > 128
    step = 4
    ys = list(range(0, height - step, step))
    xs = list(range(0, width - step, step))
    index_of = {}
    positions = []
    uvs = []
    front = []
    back = []
    opaque_rows, opaque_cols = np.where(alpha)
    center_x = float(opaque_cols.mean())
    pixel = STATURE / float(height)
    chin = int(height * 0.18)

    def vertex(py, px):
        key = (py, px)
        if key in index_of:
            return index_of[key]
        x = (px - center_x) * pixel
        y = STATURE * (1.0 - py / float(height - 1))
        depth = 0.0
        if py > chin:
            half = max(8.0, float(alpha[min(py, height - 1)].sum()) * 0.5)
            depth = 0.025 * max(0.0, 1.0 - ((px - center_x) / half) ** 2)
        index_of[key] = len(positions)
        positions.append((x, y, depth))
        uvs.append((px / float(width - 1), 1.0 - py / float(height - 1)))
        return index_of[key]

    for py in ys:
        for px in xs:
            block = alpha[py:py + step, px:px + step]
            if block.mean() < 0.55:
                continue
            a = vertex(py, px)
            b = vertex(py, px + step)
            c = vertex(py + step, px)
            d = vertex(py + step, px + step)
            front.extend((a, c, b, b, c, d))
            back.extend((a, b, c, b, d, c))
    if len(positions) > 65000:
        raise SystemExit("figure mesh exceeds one index buffer")
    count = len(positions)
    joints, weights, motion = skin_figure(builder, positions)
    texture = len(builder.images)
    builder.images.append("pusat-figure.png")
    front_m = builder.material("figure_front", [1, 1, 1], texture=texture, alpha_mode="MASK")
    back_m = builder.material("figure_back", [0.07, 0.07, 0.08])
    builder.mesh("figure", positions, front, joints, weights, front_m, uvs=uvs)
    builder.mesh("figure_back", positions, back, joints, weights, back_m, uvs=uvs)
    return {"pixels": int(alpha.sum()), "vertices": count, "width": width, "height": height, "motion": motion}


def skin_figure(builder, positions):
    """Bind the photograph to the existing skeleton without moving the rest pose."""
    names = {joint["name"]: index for index, joint in enumerate(builder.joints)}
    worlds = builder.bind_globals()

    def place(name):
        return worlds[names[name]][:3, 3]

    head_y = float(place("head")[1])
    neck_y = float(place("neck")[1])
    chest_y = float(place("chest")[1])
    spine_y = float(place("spine")[1])
    hip_y = float(place("hips")[1])
    elbow_y = float(place("forearm_l")[1])
    hand_y = float(place("hand_l")[1])
    knee_y = float(place("shin_l")[1])
    foot_y = float(place("foot_l")[1])
    count = len(positions)
    joints = np.zeros((count, 4), dtype=np.uint8)
    weights = np.zeros((count, 4), dtype=np.float32)

    def paint(index, pairs):
        ordered = sorted(pairs, key=lambda item: -item[1])[:4]
        total = sum(weight for _bone, weight in ordered) or 1.0
        for slot, (bone, weight) in enumerate(ordered):
            joints[index, slot] = names[bone]
            weights[index, slot] = weight / total

    for index, (x, y, _z) in enumerate(positions):
        x = float(x)
        y = float(y)
        if y > head_y - 0.02:
            paint(index, [("head", 1)])
        elif y > neck_y:
            blend = (y - neck_y) / max(0.02, head_y - 0.02 - neck_y)
            paint(index, [("head", blend), ("neck", 1 - blend)])
        elif abs(x) > 0.15 and hand_y < y < head_y:
            side = "l" if x < 0 else "r"
            if y > elbow_y + 0.08:
                paint(index, [(f"upper_arm_{side}", 0.75), ("chest", 0.25)])
            elif y > hand_y + 0.08:
                paint(index, [(f"forearm_{side}", 0.8), (f"upper_arm_{side}", 0.2)])
            else:
                paint(index, [(f"hand_{side}", 0.7), (f"forearm_{side}", 0.3)])
        elif y > hip_y:
            if y > chest_y:
                paint(index, [("chest", 0.7), ("neck", 0.3)])
            elif y > spine_y:
                paint(index, [("spine", 0.55), ("chest", 0.45)])
            else:
                paint(index, [("hips", 0.6), ("spine", 0.4)])
        else:
            side = "l" if x < 0 else "r"
            if y > knee_y:
                blend = (y - knee_y) / max(0.05, hip_y - knee_y)
                paint(index, [(f"thigh_{side}", 0.65 + 0.2 * blend), ("hips", 0.35 * (1 - blend) + 0.1)])
            elif y > foot_y + 0.04:
                paint(index, [(f"shin_{side}", 0.75), (f"thigh_{side}", 0.25)])
            else:
                paint(index, [(f"foot_{side}", 0.8), (f"shin_{side}", 0.2)])
    if abs(float(weights.sum(axis=1).min()) - 1) > 1e-3:
        raise SystemExit("figure weights do not sum to 1")
    ibms = [invert_rigid(world) for world in worlds]
    sample = next(index for index, (x, y, _z) in enumerate(positions) if y > head_y and abs(x) > 0.04)
    turned = builder.globals_at(rotations={"head": quat((0, 1, 0), 0.5)})
    rest = _skin_vertex(positions[sample], joints[sample], weights[sample], worlds, ibms)
    moved = _skin_vertex(positions[sample], joints[sample], weights[sample], turned, ibms)
    head_motion = float(np.linalg.norm(moved - rest))
    if head_motion < 0.02:
        raise SystemExit("head turn did not move the photograph")
    leg = next(index for index, (x, y, _z) in enumerate(positions) if y < knee_y and x < -0.04)
    stepped = builder.globals_at(rotations={"thigh_l": quat((1, 0, 0), 0.4), "shin_l": quat((1, 0, 0), 0.5)})
    rest_leg = _skin_vertex(positions[leg], joints[leg], weights[leg], worlds, ibms)
    moved_leg = _skin_vertex(positions[leg], joints[leg], weights[leg], stepped, ibms)
    leg_motion = float(np.linalg.norm(moved_leg - rest_leg))
    if leg_motion < 0.02:
        raise SystemExit("walk bend did not move the photograph")
    return joints, weights, {"headTurnMetres": round(head_motion, 4), "legBendMetres": round(leg_motion, 4)}


def _skin_vertex(position, joint_ids, weight_row, worlds, ibms):
    point = np.array([*position, 1], dtype=np.float64)
    total = np.zeros(3, dtype=np.float64)
    for bone, weight in zip(joint_ids, weight_row):
        if weight <= 0:
            continue
        total += weight * (worlds[int(bone)] @ ibms[int(bone)] @ point)[:3]
    return total


def prove_skinning(builder):
    worlds = builder.bind_globals()
    ibms = [invert_rigid(world) for world in worlds]
    forearm = next(mesh for mesh in builder.meshes if mesh["name"] == "forearm_l")
    chosen = None
    for index, (joint, weight) in enumerate(zip(forearm["joints"], forearm["weights"])):
        if int(joint[0]) == builder.joints.index(next(item for item in builder.joints if item["name"] == "forearm_l")) and weight[0] > 0.99:
            chosen = index
            break
    if chosen is None:
        raise SystemExit("no isolated forearm vertex")
    bone = int(forearm["joints"][chosen, 0])
    position = np.array([*forearm["positions"][chosen], 1], dtype=np.float32)
    rest = worlds[bone] @ ibms[bone] @ position
    if np.linalg.norm(rest[:3] - position[:3]) > 1e-3:
        raise SystemExit(f"bind skinning failed {np.linalg.norm(rest[:3] - position[:3])}")
    bent = builder.globals_at(rotations={"forearm_l": quat((1, 0, 0), -0.8)})
    moved = bent[bone] @ ibms[bone] @ position
    if np.linalg.norm(moved[:3] - rest[:3]) < 0.02:
        raise SystemExit("forearm rotation did not move the limb")
    upper = next(mesh for mesh in builder.meshes if mesh["name"] == "upper_arm_l")
    upper_bone = next(index for index, joint in enumerate(builder.joints) if joint["name"] == "upper_arm_l")
    stable = None
    for index, (joint, weight) in enumerate(zip(upper["joints"], upper["weights"])):
        if int(joint[0]) == upper_bone and weight[0] > 0.99:
            stable = index
            break
    up_pos = np.array([*upper["positions"][stable], 1], dtype=np.float32)
    before = worlds[upper_bone] @ ibms[upper_bone] @ up_pos
    after = bent[upper_bone] @ ibms[upper_bone] @ up_pos
    if np.linalg.norm(before[:3] - after[:3]) > 1e-3:
        raise SystemExit("forearm rotation leaked into the upper arm")
    head = next(mesh for mesh in builder.meshes if mesh["name"] == "head")
    jaw = head["targets"][0][1]
    brow = head["targets"][4][1]
    jaw_index = int(np.abs(jaw).max(axis=1).argmax())
    if np.abs(jaw[jaw_index]).max() < 0.01 or np.abs(brow[jaw_index]).max() > 0:
        raise SystemExit("jaw morph is not local to the mouth")
    return {
        "vertices": int(sum(len(mesh["positions"]) for mesh in builder.meshes)),
        "triangles": int(sum(len(mesh["indices"]) // 3 for mesh in builder.meshes)),
        "joints": len(builder.joints),
        "forearmMotion": float(np.linalg.norm(moved[:3] - rest[:3])),
    }


def main():
    human = Builder()
    colours = build_human(human)
    proof = prove_skinning(human)
    for mesh in human.meshes:
        mesh["shown"] = False
    figure = add_photo_figure(human)
    pack_glb(human, AVATAR / "pusat.glb", {
        "kind": "skinned_human",
        "scannedBody": False,
        "photoreal": False,
        "digitalHuman": False,
        "sources": [
            "public/council/pusat-body.png",
            "public/council/pusat.png",
            "public/council/pusat-reference.png",
        ],
        "limits": [
            "the visible figure is the standing photograph, cut away from the garden and mapped one pixel to one point",
            "the face is not projected onto a sphere and is not stretched",
            "stature scale is assumed; the photographs have no measured height",
            "the side and back photographs are not wrapped around the figure",
            "the photograph is skinned to the same skeleton, so idle, breathe, head turn, gesture, walk and sit move it",
            "a large bend shears the flat photograph; the side profile is still not measured",
            "turning the figure shows the edge, not a measured profile",
            "teeth, ears and the fingers in the pockets are only what that one photograph shows",
        ],
    }, skinned=True)
    old = AVATAR / "pusat.gltf"
    if old.exists():
        old.unlink()
    office = Builder()
    build_office(office)
    pack_glb(office, OFFICE / "room.glb", {
        "kind": "constructed_room",
        "scannedRoom": False,
        "photoreal": False,
        "sources": [
            "public/council/pusat-office/sheet.png",
            "public/council/pusat-office/desk.png",
        ],
        "estimated": [
            "metres are scaled from the desk, not from a measured drawing",
            "ceiling services and the backs of the shelves are outside the photographs",
            "the meeting table sits in the photographed rear-right zone; exact gaps are estimated",
        ],
    }, skinned=False)
    print(json.dumps({"human": proof, "figure": figure, "colours": colours, "officeMeshes": [mesh["name"] for mesh in office.meshes]}, indent=2))


if __name__ == "__main__":
    main()
