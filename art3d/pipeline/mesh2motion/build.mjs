import { NodeIO, Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, resample } from '@gltf-transform/functions'
import { mat4, quat, vec3 } from 'gl-matrix'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'

const IN = process.argv[2], OUT = process.argv[3]
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(IN)
const root = doc.getRoot()
const buffer = root.listBuffers()[0]
const prim = root.listMeshes()[0].listPrimitives()[0]

// 1. weights
const J = new Uint16Array(fs.readFileSync('joints_new.bin').buffer.slice(0))
const W = new Float32Array(fs.readFileSync('weights_new.bin').buffer.slice(0))
prim.getAttribute('JOINTS_0').setArray(J)
prim.getAttribute('WEIGHTS_0').setArray(W)
if (process.env.SEAM !== '0') {
  const NI = new Uint32Array(fs.readFileSync('idx_new.bin').buffer.slice(0))
  prim.getIndices().setArray(NI)
  prim.getMaterial().setDoubleSided(true)
}

// 2. tail bones
const skin = root.listSkins()[0]
const joints = skin.listJoints()
const pelvis = joints.find(j => j.getName() === 'pelvis')
const pi = joints.indexOf(pelvis)
const ibmAcc = skin.getInverseBindMatrices()
const ibmP = mat4.fromValues(...ibmAcc.getElement(pi, []))
const bindP = mat4.invert(mat4.create(), ibmP)
const { pts } = JSON.parse(fs.readFileSync('tailpts.json'))
const NB = 5
const local = pts.slice(0, NB).map(p => vec3.transformMat4(vec3.create(), p, ibmP)) // pelvis-bind-local positions
const tailNodes = []
let parent = pelvis
for (let k = 0; k < NB; k++) {
  const t = k === 0 ? local[0] : vec3.sub(vec3.create(), local[k], local[k - 1])
  const n = doc.createNode(`tail_${k}`).setTranslation([t[0], t[1], t[2]])
  parent.addChild(n); parent = n; tailNodes.push(n)
}
// end marker for nicer bone display (not a joint)
const ibmArr = Array.from(ibmAcc.getArray())
for (let k = 0; k < NB; k++) {
  const ibm = mat4.multiply(mat4.create(), mat4.fromTranslation(mat4.create(), vec3.negate(vec3.create(), local[k])), ibmP)
  ibmArr.push(...ibm)
  skin.addJoint(tailNodes[k])
}
ibmAcc.setArray(new Float32Array(ibmArr))

// axes in pelvis-bind-local frame
const rotP = mat4.clone(bindP); rotP[12] = rotP[13] = rotP[14] = 0
const rotPinv = mat4.transpose(mat4.create(), rotP)
const toLocal = v => vec3.normalize(vec3.create(), vec3.transformMat4(vec3.create(), v, rotPinv))
const UP = toLocal([0, 1, 0]); const FWD = toLocal([0, 0, 1])
// curl axis: perpendicular to the tail's overall direction and to up
const tailDirW = vec3.normalize(vec3.create(), vec3.sub(vec3.create(), pts[4], pts[0]))
const curlW = vec3.normalize(vec3.create(), vec3.cross(vec3.create(), tailDirW, [0, 1, 0]))
const CURL = toLocal(curlW)
console.log('axes', UP, CURL)

// 3. clips: rename + swish
const moods = JSON.parse(fs.readFileSync(process.env.CLIPS ?? 'clips.json'))
const rename = {}
for (const [mood, list] of Object.entries(moods)) list.forEach((n, i) => { rename[n.replace(/ /g, '_')] = `${mood}_${i + 1}`; rename[n] = `${mood}_${i + 1}` })
const YAW = [5, 7, 9, 11, 13], LIFT = [3, 4, 5, 6, 7]
const FPS = 30, PERIOD = 1.8
const clipInfo = []
for (const anim of root.listAnimations()) {
  const old = anim.getName()
  const nn = rename[old] ?? rename[old.replace(/_/g, ' ')]
  if (!nn) throw new Error('no mood for ' + old)
  anim.setName(nn)
  let D = 0
  for (const s of anim.listSamplers()) { const a = s.getInput().getArray(); D = Math.max(D, a[a.length - 1]) }
  const cycles = Math.max(1, Math.round(D / PERIOD))
  const ampScale = Math.min(1, D / 1.0)
  const nk = Math.max(2, Math.round(D * FPS) + 1)
  const times = new Float32Array(nk); for (let i = 0; i < nk; i++) times[i] = D * i / (nk - 1)
  const inAcc = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer)
  for (let k = 0; k < NB; k++) {
    const vals = new Float32Array(nk * 4)
    for (let i = 0; i < nk; i++) {
      const ph = 2 * Math.PI * cycles * times[i] / D - 0.55 * k
      const yaw = YAW[k] * ampScale * Math.sin(ph) * Math.PI / 180
      const lift = -LIFT[k] * ampScale * (0.5 + 0.5 * Math.sin(ph * 2 - 0.8)) * Math.PI / 180
      const q1 = quat.setAxisAngle(quat.create(), UP, yaw)
      const q2 = quat.setAxisAngle(quat.create(), CURL, lift)
      const q = quat.multiply(quat.create(), q1, q2)
      vals.set(q, i * 4)
    }
    const outAcc = doc.createAccessor().setType('VEC4').setArray(vals).setBuffer(buffer)
    const smp = doc.createAnimationSampler().setInput(inAcc).setOutput(outAcc).setInterpolation('LINEAR')
    const ch = doc.createAnimationChannel().setTargetNode(tailNodes[k]).setTargetPath('rotation').setSampler(smp)
    anim.addSampler(smp).addChannel(ch)
  }
  clipInfo.push({ name: nn, source: old, duration: +D.toFixed(3) })
}

// pelvis translation retarget: new = bind + k*(anim - templateRest)  (root space)
{
  const TREST = [0, 0.0544, 0.9946]
  const bindW = vec3.transformMat4(vec3.create(), [0, 0, 0], bindP)   // pelvis bind in mesh/world space
  const BIND = [bindW[0], -bindW[2], bindW[1]]                        // to root space (root = Rx(-90))
  const K = BIND[2] / TREST[2]
  console.log('pelvis bind root-space', BIND, 'k', K)
  const done = new Set()
  for (const anim of root.listAnimations()) for (const c of anim.listChannels()) {
    if (c.getTargetNode() !== pelvis || c.getTargetPath() !== 'translation') continue
    const out = c.getSampler().getOutput(); if (done.has(out)) continue; done.add(out)
    const v = out.getArray().slice()
    for (let i = 0; i < v.length; i += 3) for (let a = 0; a < 3; a++) v[i + a] = BIND[a] + K * (v[i + a] - TREST[a])
    out.setArray(v)
  }
}
// damp forward bending of spine/neck on clips where the big head would hit the floor
{
  const DAMP = { sad_1: 0.45, sad_4: 0.5 }
  const BONES = new Set(['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'])
  for (const anim of root.listAnimations()) {
    const f = DAMP[anim.getName()]; if (!f) continue
    for (const c of anim.listChannels()) {
      const n = c.getTargetNode(); if (!BONES.has(n.getName()) || c.getTargetPath() !== 'rotation') continue
      const rest = n.getRotation(); const out = c.getSampler().getOutput(); const v = out.getArray().slice()
      for (let i = 0; i < v.length; i += 4) { const q = quat.slerp(quat.create(), [v[i], v[i+1], v[i+2], v[i+3]], rest, f); v.set(q, i) }
      out.setArray(v)
    }
    console.log('damped', anim.getName())
  }
}
// 4. textures
for (const tex of root.listTextures()) {
  const isBase = root.listMaterials().some(m => m.getBaseColorTexture() === tex)
  const ext = tex.getMimeType() === 'image/png' ? 'png' : 'jpg'
  fs.writeFileSync(`tex_in.${ext}`, Buffer.from(tex.getImage()))
  const size = isBase ? 1024 : 512
  execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('tex_in.${ext}').convert('RGB'); im=im.resize((${size},${size}),Image.LANCZOS); im.save('tex_out.jpg',quality=${isBase ? 88 : 90})`])
  tex.setImage(new Uint8Array(fs.readFileSync('tex_out.jpg'))).setMimeType('image/jpeg').setURI('')
  console.log('texture', isBase ? 'baseColor' : 'other', size)
}
// sort clips by mood order
const order = Object.keys(moods)
await doc.transform(resample({ tolerance: 1e-4 }), dedup(), prune({ keepLeaves: true }))
await io.write(OUT, doc)
// clip json
clipInfo.sort((a, b) => order.indexOf(a.name.split('_')[0]) - order.indexOf(b.name.split('_')[0]) || a.name.localeCompare(b.name, 'en', { numeric: true }))
fs.writeFileSync('clipinfo.json', JSON.stringify(clipInfo, null, 1))
console.log('written', OUT, fs.statSync(OUT).size)
