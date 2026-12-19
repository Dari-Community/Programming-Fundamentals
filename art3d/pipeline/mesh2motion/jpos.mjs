import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { mat4 } from 'gl-matrix'
import fs from 'node:fs'
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2])
const skin = doc.getRoot().listSkins()[0]; const ibm = skin.getInverseBindMatrices()
const out = skin.listJoints().map((j, i) => { const m = mat4.invert(mat4.create(), mat4.fromValues(...ibm.getElement(i, []))); return { name: j.getName(), pos: [m[12], m[13], m[14]], parent: j.getParentNode()?.getName() } })
fs.writeFileSync('jpos.json', JSON.stringify(out))
console.log(out.filter(o => ['pelvis','hand_l','upperarm_l','thigh_l','head'].includes(o.name)))
