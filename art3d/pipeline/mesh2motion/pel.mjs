import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2])
for (const a of doc.getRoot().listAnimations()) {
  for (const c of a.listChannels()) if (c.getTargetNode().getName() === 'pelvis' && c.getTargetPath() === 'translation') {
    const v = c.getSampler().getOutput().getArray(); console.log(a.getName(), 'first', Array.from(v.slice(0, 3)).map(x => x.toFixed(3)), 'n', v.length / 3)
  }
}
