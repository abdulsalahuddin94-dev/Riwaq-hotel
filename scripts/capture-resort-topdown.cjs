// Renders the straight-down 2D picture of the resort and the room / wing positions for the Live Board map.
// Usage: bun run dev (port 5173), then from the repo root: node scripts/capture-resort-topdown.cjs
const { chromium } = require('playwright');
// Needs a page tall enough for the picture.
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1700, height: 2100 } });
  p.on('pageerror', e => console.log('pageerror', e.message));
  p.on('console', m => { if (m.type()==='error') console.log('console', m.text()); });
  await p.goto('http://127.0.0.1:5173/login', { waitUntil: 'networkidle' });
  const out = await p.evaluate(async () => {
    const mod = await import('/src/lib/resort-map/engine.ts');
    const e = mod.getResortMap();
    await e.ready;
    await new Promise(r => setTimeout(r, 6000)); // sky + sun aim
    const box = { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 };
    e.root.updateMatrixWorld(true);
    // bounds from the ground meshes of the root
    e.root.traverse(o => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      box.minX = Math.min(box.minX, bb.min.x); box.maxX = Math.max(box.maxX, bb.max.x); box.minZ = Math.min(box.minZ, bb.min.z); box.maxZ = Math.max(box.maxZ, bb.max.z); } });
    const m = 12; box.minX -= m; box.maxX += m; box.minZ -= 40; box.maxZ += m;
    const W = box.maxX - box.minX, H = box.maxZ - box.minZ;
    const px = 2000 / Math.max(W, H);
    const cw = Math.round(W * px), ch = Math.round(H * px);
    // Render through the live 3D pipeline (same camera, lights, fog, bloom), straight down over the bounds, so the
    // 2D picture is exactly the frame the 3D view starts from when a wing is opened: the cross-fade shows no jump.
    for (const w of e.wings.values()) w.outline.visible = false;
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:0;top:0;width:${cw}px;height:${ch}px`;
    document.body.append(host);
    e.mount(host, { onRoom() {}, onWing() {}, onFrame() {} });
    e.renderer.setPixelRatio(1);
    e.snapOverhead({ x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2, h: H });
    e.paused = true;
    await new Promise(r => setTimeout(r, 1500));
    e.renderer.shadowMap.needsUpdate = true;
    e.renderOnce();
    const img = e.renderer.domElement.toDataURL('image/webp', 0.82);
    const r2 = (n) => Math.round(n * 10) / 10;
    const wings = e.wingList().map(w => ({ no: w.no, name: w.name, description: w.description,
      hulls: e.wingHulls(w.no).map(h => h.map(([x, z]) => [r2(x), r2(z)])),
      spots: e.wingSpots(w.no).map(s => [r2(s.x), r2(s.z)]) }));
    const rooms = {}; for (const [num, r] of e.rooms) rooms[num] = [r2(r.anchor.x), r2(r.anchor.z)];
    return { img, layout: { bounds: { minX: r2(box.minX), maxX: r2(box.maxX), minZ: r2(box.minZ), maxZ: r2(box.maxZ) }, image: { w: cw, h: ch }, wings, rooms } };
  });
  // writes the 2D map picture; paste out.layout into src/lib/resort-map/layout.ts (mapLayout)
  fs.writeFileSync('public/maps/resort-topdown.webp', Buffer.from(out.img.split(',')[1], 'base64'));
  fs.writeFileSync('resort-layout.json', JSON.stringify(out.layout));
  console.log(out.layout.bounds, out.layout.image);
  await b.close();
})();
