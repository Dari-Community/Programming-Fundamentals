import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(process.argv[2])
const r = doc.getRoot()
console.log('meshes', r.listMeshes().map(m => m.getName() + ':' + m.listPrimitives().map(p => p.getAttribute('POSITION').getCount() + ' attrs ' + p.listSemantics().join(',')).join('|')))
console.log('textures', r.listTextures().map(t => `${t.getName()} ${t.getMimeType()} ${t.getSize()} ${t.getImage().byteLength}`))
console.log('skins', r.listSkins().map(s => s.listJoints().length))
console.log('nodes', r.listNodes().length, r.listNodes().slice(0,6).map(n=>[n.getName(), n.getTranslation(), n.getRotation(), n.getScale()]))
console.log('anims', r.listAnimations().length, r.listAnimations().slice(0,3).map(a => [a.getName(), a.listChannels().length, a.listChannels().slice(0,3).map(c => c.getTargetNode().getName()+'.'+c.getTargetPath())]))
const s=r.listAnimations()[0].listSamplers()[0]; console.log('sampler', s.getInput().getCount(), s.getInterpolation())
const meshNode = r.listNodes().find(n=>n.getMesh()); console.log('meshnode', meshNode.getName(), meshNode.getWorldMatrix(), meshNode.getParentNode()?.getName())
