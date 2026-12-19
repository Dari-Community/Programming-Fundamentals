import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import fs from 'node:fs'
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2])
const p = doc.getRoot().listMeshes()[0].listPrimitives()[0]
fs.writeFileSync('pos.bin', Buffer.from(p.getAttribute('POSITION').getArray().buffer))
fs.writeFileSync('idx.bin', Buffer.from(new Uint32Array(p.getIndices().getArray()).buffer))
fs.writeFileSync('joints.bin', Buffer.from(new Uint16Array(p.getAttribute('JOINTS_0').getArray()).buffer))
fs.writeFileSync('weights.bin', Buffer.from(new Float32Array(p.getAttribute('WEIGHTS_0').getArray()).buffer))
console.log(doc.getRoot().listSkins()[0].listJoints().map((j,i)=>i+':'+j.getName()).join(' '))
