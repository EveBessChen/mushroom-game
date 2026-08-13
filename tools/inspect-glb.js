// Parse a .glb (binary glTF) and print its scene graph: node names, transforms, and mesh position bounds.
// Usage: node inspect-glb.js <file.glb>
const fs = require('fs');

function parseGLB(path) {
  const buf = fs.readFileSync(path);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb (magic)');
  let offset = 12; // skip header
  // first chunk should be JSON
  const chunkLen = buf.readUInt32LE(offset);
  const chunkType = buf.readUInt32LE(offset + 4);
  if (chunkType !== 0x4e4f534a) throw new Error('first chunk not JSON');
  const json = JSON.parse(buf.slice(offset + 8, offset + 8 + chunkLen).toString('utf8'));
  return json;
}

function main() {
  const path = process.argv[2];
  const g = parseGLB(path);
  const nodes = g.nodes || [];
  const meshes = g.meshes || [];
  const accessors = g.accessors || [];
  const scenes = g.scenes || [];
  const sceneIdx = g.scene || 0;

  console.log('=== FILE:', path.split('/').pop(), '===');
  console.log('nodes:', nodes.length, '| meshes:', meshes.length, '| scenes:', scenes.length);

  // global min/max across all POSITION accessors (rough world size)
  let gmin = [Infinity, Infinity, Infinity], gmax = [-Infinity, -Infinity, -Infinity];
  meshes.forEach(m => (m.primitives || []).forEach(p => {
    const ai = p.attributes && p.attributes.POSITION;
    if (ai == null) return;
    const a = accessors[ai];
    if (a && a.min && a.max) {
      for (let i = 0; i < 3; i++) { gmin[i] = Math.min(gmin[i], a.min[i]); gmax[i] = Math.max(gmax[i], a.max[i]); }
    }
  }));
  console.log('POSITION bounds (local, pre-node-transform):');
  console.log('  min:', gmin.map(v => +v.toFixed(2)).join(', '), ' max:', gmax.map(v => +v.toFixed(2)).join(', '));
  console.log('  size:', gmax.map((v, i) => +(v - gmin[i]).toFixed(2)).join(', '));

  function walk(idx, depth) {
    const n = nodes[idx];
    const t = n.translation ? n.translation.map(v => +v.toFixed(2)).join(',') : '-';
    const s = n.scale ? n.scale.map(v => +v.toFixed(2)).join(',') : '-';
    const r = n.rotation ? n.rotation.map(v => +v.toFixed(2)).join(',') : '-';
    let meshInfo = '';
    if (n.mesh != null) {
      const m = meshes[n.mesh];
      let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      (m.primitives || []).forEach(p => {
        const ai = p.attributes && p.attributes.POSITION;
        if (ai == null) return;
        const a = accessors[ai];
        if (a && a.min && a.max) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], a.min[i]); mx[i] = Math.max(mx[i], a.max[i]); }
      });
      meshInfo = ` | mesh#${n.mesh} size[${mx.map((v, i) => +(v - mn[i]).toFixed(2)).join(',')}] center[${mx.map((v, i) => +((v + mn[i]) / 2).toFixed(2)).join(',')}]`;
    }
    console.log('  '.repeat(depth) + (n.name || '(unnamed)') + ` | t[${t}] s[${s}] r[${r}]` + meshInfo);
    (n.children || []).forEach(c => walk(c, depth + 1));
  }

  console.log('\n--- scene graph ---');
  (scenes[sceneIdx].nodes || []).forEach(n => walk(n, 0));
}

main();
