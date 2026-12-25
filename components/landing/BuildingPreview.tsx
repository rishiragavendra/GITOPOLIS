'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { KIND, MeshBuilder } from '@/engine/gen/mesh';
import { miniTree } from '@/engine/gen/parts';
import { SAKURA as S, TERRA as T } from '@/engine/gen/palettes';
import { SAKURA_ARCHETYPES } from '@/engine/themes/sakura/buildings';
import { TERRA_ARCHETYPES } from '@/engine/themes/terra/buildings';
import { toGeometry } from '@/engine/render/city';
import { applySeason, cityMaterial, makeUniforms } from '@/engine/render/materials';
import { Rng } from '@/lib/random';
import { buildingHeight, tierOf } from '@/lib/scoring/tiers';
import type { ThemeId } from '@/types';

function Plot({ count, theme, still }: { count: number; theme: ThemeId; still: boolean }) {
  const g = useRef<THREE.Group>(null!), m = useRef<THREE.Mesh>(null!), { camera } = useThree(), u = useMemo(() => makeUniforms(), []), mat = useMemo(() => cityMaterial(u), [u]), tier = tierOf(count).tier, h = buildingHeight(count), eye = useRef(8);
  const geo = useMemo(() => {
    const b = new MeshBuilder(), t = theme === 'terra', r = new Rng(tier * 17 + 3); b.owner(-1, 0);
    b.box(0, -0.5, 0, 6, 0.5, 6, { c: t ? 0x6cb43a : 0x9fc665, r: 1, k: KIND.grass }); b.box(0, -0.9, 0, 6, 0.4, 6, { c: t ? 0x5aa032 : 0x86b257, r: 1 }); for (let i = 0; i < 3; i++) b.box(0, -1.5 - i * 0.6, 0, 6, 0.6, 6, { c: t ? [0xb9683a, 0xa65a33, 0x8d4a2c][i] : [0xc7694a, 0xb25843, 0x96493c][i], r: 1 });
    for (const [x, z, s] of tier ? [[-2.3, 2.2, 1.5], [2.4, -2.2, 2], [-2.4, -2.1, 1.7]] : [[-1.6, 0.8, 2.6], [1.4, -1, 3.2], [1.9, 1.7, 1.8], [-1.2, -1.7, 2.2]]) miniTree(b, x, 0, z, s, t ? T.dark : S.timber, t ? { ...T.leaf, k: KIND.leafA } : { ...S.blossom, k: KIND.leafA }, r);
    if (tier) { const a = (t ? TERRA_ARCHETYPES : SAKURA_ARCHETYPES)[tier]; b.at(0, 0, 0, 0).owner(0, 0); a[0].build({ b, r, h, count, detail: 2 }); }
    return toGeometry(b.finish());
  }, [theme, tier, h, count]);
  useEffect(() => { applySeason(u, theme, 'spring', 'clear'); u.uDay.value = still ? 9 : 1.4; return () => geo.dispose(); }, [geo, u, theme, still]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((st, dt) => { dt = Math.min(dt, 0.05); u.uTime.value = st.clock.elapsedTime; u.uDay.value = Math.min(9, u.uDay.value + dt * 5); if (!still) g.current.rotation.y += dt * 0.25; eye.current += (Math.max(8.5, h * 1.12 + 5) - eye.current) * (1 - Math.exp(-4 * dt)); const e = eye.current; camera.position.set(e * 1.35, e * 0.95, e * 1.35); camera.lookAt(0, h * 0.4 - 0.5, 0); });
  return <group ref={g}><mesh ref={m} geometry={geo} material={mat} castShadow receiveShadow frustumCulled={false} /></group>;
}
export default function BuildingPreview({ count, theme, still }: { count: number; theme: ThemeId; still: boolean }) {
  return <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 1.75]} camera={{ fov: 30, position: [12, 9, 12] }} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping; }}>
    <hemisphereLight args={[0xe4f3ff, 0x9aa874, 1.5]} /><directionalLight position={[-6, 14, 10]} intensity={2.9} color={0xfff0d6} castShadow shadow-mapSize={[1024, 1024]} shadow-normalBias={0.05} shadow-bias={-0.0008}><orthographicCamera attach="shadow-camera" args={[-14, 14, 26, -8, 0.1, 60]} /></directionalLight>
    <Plot count={count} theme={theme} still={still} />
  </Canvas>;
}
