import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(process.argv[2])
const r = doc.getRoot()
const p = r.listMeshes()[0].listPrimitives()[0]
const pos = p.getAttribute('POSITION'); console.log('pos min/max', pos.getMin([]), pos.getMax([]), pos.getComponentType())
const m = p.getMaterial(); console.log('mat', m.getName(), m.getAlphaMode(), m.getBaseColorFactor(), 'bc', m.getBaseColorTexture()?.getMimeType(), 'nrm', m.getNormalTexture()?.getMimeType(), 'mr', m.getMetallicRoughnessTexture()?.getMimeType(), m.getMetallicFactor(), m.getRoughnessFactor(), m.listExtensions().map(e=>e.extensionName))
const skin = r.listSkins()[0]; const ibm = skin.getInverseBindMatrices(); const joints = skin.listJoints()
const pi = joints.findIndex(j=>j.getName()==='pelvis'); console.log('pelvis idx', pi, Array.from(ibm.getElement(pi, [])).map(x=>+x.toFixed(4)))
console.log('pelvis world', joints[pi].getWorldMatrix().map(x=>+x.toFixed(4)))
console.log('skeleton root', skin.getSkeleton()?.getName(), 'scene children', r.listScenes()[0].listChildren().map(n=>n.getName()))
console.log('root children', r.listNodes().find(n=>n.getName()==='root').listChildren().map(n=>n.getName()))
const io2 = new NodeIO(); 
const orig = await io.read('/workspace/work/3d/out/barfi-stand.glb'); console.log('orig textures', orig.getRoot().listTextures().map(t=>`${t.getMimeType()} ${t.getSize()} ${t.getImage().byteLength}`), orig.getRoot().listMaterials().map(m=>[m.getAlphaMode(), !!m.getNormalTexture(), !!m.getMetallicRoughnessTexture()]))
