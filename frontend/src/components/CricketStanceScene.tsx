"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

type Point3 = [number, number, number];

type StanceProps = {
  rotation: number;
  showSkeleton: boolean;
  showCallouts: boolean;
};

function Limb({
  from,
  to,
  radius,
  color,
  opacity = 1,
}: {
  from: Point3;
  to: Point3;
  radius: number;
  color: string;
  opacity?: number;
}) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const direction = end.clone().sub(start);
  const midpoint = start.clone().add(end).multiplyScalar(0.5);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.clone().normalize(),
  );

  return (
    <mesh position={midpoint} quaternion={quaternion} castShadow receiveShadow>
      <capsuleGeometry args={[radius, Math.max(0.01, direction.length() - radius * 2), 6, 14]} />
      <meshStandardMaterial color={color} roughness={0.72} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

function Joint({ at, radius = 0.075, color = "#d8a17e" }: { at: Point3; radius?: number; color?: string }) {
  return (
    <mesh position={at} castShadow>
      <sphereGeometry args={[radius, 20, 16]} />
      <meshStandardMaterial color={color} roughness={0.62} />
    </mesh>
  );
}

function Bat() {
  return (
    <group position={[0.08, 1.88, 0.45]} rotation={[0.02, 0.02, -0.14]}>
      <mesh position={[0, -0.38, 0]} castShadow>
        <boxGeometry args={[0.205, 0.68, 0.09]} />
        <meshStandardMaterial color="#c78d4a" roughness={0.78} />
      </mesh>
      <mesh position={[0, -0.38, 0.049]}>
        <boxGeometry args={[0.158, 0.55, 0.008]} />
        <meshStandardMaterial color="#e3b56f" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.034, 0.034, 0.39, 16]} />
        <meshStandardMaterial color="#b5c6d5" roughness={0.9} />
      </mesh>
      {[-0.01, 0.04, 0.09, 0.14, 0.19, 0.24, 0.29].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.037, 0.006, 6, 16]} />
          <meshStandardMaterial color="#5e7894" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, -0.76, 0]}>
        <boxGeometry args={[0.13, 0.035, 0.1]} />
        <meshStandardMaterial color="#9d6734" roughness={0.8} />
      </mesh>
    </group>
  );
}

function CricketBatter({ rotation, showSkeleton, showCallouts }: StanceProps) {
  const skin = "#b77b5c";
  const jersey = "#1264a3";
  const jerseyDark = "#0b3d70";
  const pad = "#e5edf5";
  const boot = "#dce6ef";

  return (
    <group rotation={[0, rotation, 0]} position={[0, 0, 0]}>
      {/* Lower body and batting base */}
      <mesh position={[0, 1.27, -0.015]} scale={[0.34, 0.27, 0.24]} castShadow>
        <sphereGeometry args={[1, 28, 20]} />
        <meshStandardMaterial color={jerseyDark} roughness={0.82} />
      </mesh>
      <Limb from={[-0.17, 1.22, 0]} to={[-0.43, 0.69, 0.12]} radius={0.145} color={jerseyDark} />
      <Limb from={[-0.43, 0.69, 0.12]} to={[-0.53, 0.17, 0.17]} radius={0.105} color={skin} />
      <Limb from={[0.17, 1.22, -0.02]} to={[0.36, 0.68, -0.1]} radius={0.145} color={jerseyDark} />
      <Limb from={[0.36, 0.68, -0.1]} to={[0.46, 0.17, -0.18]} radius={0.105} color={skin} />
      <Joint at={[-0.43, 0.69, 0.12]} radius={0.12} color={jerseyDark} />
      <Joint at={[0.36, 0.68, -0.1]} radius={0.12} color={jerseyDark} />

      {/* Cricket pads, pad channels and straps */}
      <mesh position={[-0.49, 0.49, 0.235]} rotation={[0.04, 0, -0.15]} castShadow>
        <boxGeometry args={[0.235, 0.63, 0.115]} />
        <meshStandardMaterial color={pad} roughness={0.56} />
      </mesh>
      <mesh position={[0.405, 0.49, -0.035]} rotation={[0.03, 0, 0.12]} castShadow>
        <boxGeometry args={[0.22, 0.62, 0.11]} />
        <meshStandardMaterial color={pad} roughness={0.56} />
      </mesh>
      {[-0.57, -0.49, -0.41].map((x) => (
        <mesh key={x} position={[x, 0.49, 0.297]} rotation={[0, 0, -0.15]}>
          <boxGeometry args={[0.012, 0.54, 0.008]} />
          <meshStandardMaterial color="#aebdcb" roughness={0.72} />
        </mesh>
      ))}
      {[-0.58, -0.42].map((y) => (
        <mesh key={y} position={[-0.49, 0.49 + (y + 0.58), 0.305]}>
          <boxGeometry args={[0.2, 0.025, 0.018]} />
          <meshStandardMaterial color="#8da4b8" roughness={0.75} />
        </mesh>
      ))}
      <mesh position={[-0.54, 0.13, 0.14]} rotation={[0, 0.08, 0]} castShadow>
        <boxGeometry args={[0.29, 0.13, 0.42]} />
        <meshStandardMaterial color={boot} roughness={0.52} />
      </mesh>
      <mesh position={[0.46, 0.13, -0.22]} rotation={[0, -0.18, 0]} castShadow>
        <boxGeometry args={[0.29, 0.13, 0.42]} />
        <meshStandardMaterial color={boot} roughness={0.52} />
      </mesh>
      <mesh position={[-0.54, 0.06, 0.14]}>
        <boxGeometry args={[0.3, 0.025, 0.43]} />
        <meshStandardMaterial color="#7d91a4" roughness={0.72} />
      </mesh>
      <mesh position={[0.46, 0.06, -0.22]}>
        <boxGeometry args={[0.3, 0.025, 0.43]} />
        <meshStandardMaterial color="#7d91a4" roughness={0.72} />
      </mesh>

      {/* Core, chest, shoulders and jersey detailing */}
      <mesh position={[0, 1.83, -0.005]} scale={[0.405, 0.56, 0.245]} rotation={[0.02, 0, -0.035]} castShadow>
        <sphereGeometry args={[1, 36, 26]} />
        <meshStandardMaterial color={jersey} roughness={0.7} metalness={0.04} />
      </mesh>
      <mesh position={[0, 1.48, 0.01]} scale={[0.31, 0.24, 0.22]} castShadow>
        <sphereGeometry args={[1, 28, 18]} />
        <meshStandardMaterial color={jersey} roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.91, 0.225]} scale={[0.19, 0.33, 0.026]}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial color="#1c79b9" roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.16, 0.025]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.125, 0.026, 10, 28]} />
        <meshStandardMaterial color="#d6e5f1" roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.27, 0]}>
        <cylinderGeometry args={[0.105, 0.12, 0.2, 20]} />
        <meshStandardMaterial color={skin} roughness={0.8} />
      </mesh>
      <Joint at={[-0.34, 2.07, 0]} radius={0.17} color={jersey} />
      <Joint at={[0.34, 2.07, 0]} radius={0.17} color={jersey} />

      {/* Head, helmet shell and protective grille */}
      <mesh position={[0, 2.61, 0.015]} scale={[0.205, 0.26, 0.19]} castShadow>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color={skin} roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.72, -0.005]} scale={[0.235, 0.19, 0.215]} castShadow>
        <sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color="#123b63" roughness={0.48} metalness={0.18} />
      </mesh>
      <mesh position={[0, 2.64, 0.184]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.17, 0.012, 8, 28, Math.PI]} />
        <meshStandardMaterial color="#9eb4c8" metalness={0.72} roughness={0.32} />
      </mesh>
      {[-0.12, -0.04, 0.04, 0.12].map((x) => (
        <mesh key={x} position={[x, 2.57, 0.19]} rotation={[0, 0, x * 0.45]}>
          <cylinderGeometry args={[0.008, 0.008, 0.22, 8]} />
          <meshStandardMaterial color="#a9bdcf" metalness={0.72} roughness={0.34} />
        </mesh>
      ))}
      <mesh position={[0, 2.48, 0.185]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.008, 0.008, 0.34, 8]} />
        <meshStandardMaterial color="#a9bdcf" metalness={0.72} roughness={0.34} />
      </mesh>

      {/* Bent arms and forearms set for a right-handed batter */}
      <Limb from={[-0.34, 2.06, 0.015]} to={[-0.44, 1.9, 0.16]} radius={0.105} color={jersey} />
      <Limb from={[-0.44, 1.9, 0.16]} to={[-0.015, 1.99, 0.41]} radius={0.078} color={skin} />
      <Limb from={[0.34, 2.06, 0.015]} to={[0.43, 1.91, 0.16]} radius={0.105} color={jersey} />
      <Limb from={[0.43, 1.91, 0.16]} to={[0.095, 1.9, 0.43]} radius={0.078} color={skin} />
      <Joint at={[-0.44, 1.9, 0.16]} radius={0.085} color={jersey} />
      <Joint at={[0.43, 1.91, 0.16]} radius={0.085} color={jersey} />
      <Joint at={[-0.015, 1.99, 0.41]} radius={0.092} color="#e4eaf0" />
      <Joint at={[0.095, 1.9, 0.43]} radius={0.092} color="#e4eaf0" />
      <mesh position={[-0.015, 1.99, 0.41]} scale={[0.11, 0.105, 0.085]} castShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#e8edf2" roughness={0.65} />
      </mesh>
      <mesh position={[0.095, 1.9, 0.43]} scale={[0.11, 0.105, 0.085]} castShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#e8edf2" roughness={0.65} />
      </mesh>
      <mesh position={[-0.015, 1.99, 0.46]}>
        <boxGeometry args={[0.13, 0.025, 0.012]} />
        <meshStandardMaterial color="#5b7f9f" roughness={0.7} />
      </mesh>
      <mesh position={[0.095, 1.9, 0.48]}>
        <boxGeometry args={[0.13, 0.025, 0.012]} />
        <meshStandardMaterial color="#5b7f9f" roughness={0.7} />
      </mesh>

      {/* Jersey sleeve trims and number panel */}
      <mesh position={[-0.37, 1.99, 0.025]} rotation={[0, 0, -0.42]}>
        <cylinderGeometry args={[0.107, 0.107, 0.055, 18]} />
        <meshStandardMaterial color="#e0b65c" roughness={0.66} />
      </mesh>
      <mesh position={[0.37, 1.99, 0.025]} rotation={[0, 0, 0.42]}>
        <cylinderGeometry args={[0.107, 0.107, 0.055, 18]} />
        <meshStandardMaterial color="#e0b65c" roughness={0.66} />
      </mesh>

      {/* Bat and body-part callouts */}
      <Bat />
      {showCallouts && (
        <>
          <Html position={[0.25, 2.96, 0.05]} distanceFactor={8} center>
            <div className="pointer-events-none whitespace-nowrap rounded-md border border-sky-300/25 bg-slate-950/90 px-2 py-1 text-[9px] font-bold tracking-[.16em] text-sky-200">HELMET / GRILLE</div>
          </Html>
          <Html position={[-0.7, 0.73, 0.24]} distanceFactor={8} center>
            <div className="pointer-events-none whitespace-nowrap rounded-md border border-sky-300/25 bg-slate-950/90 px-2 py-1 text-[9px] font-bold tracking-[.16em] text-sky-200">FRONT PAD</div>
          </Html>
          <Html position={[0.55, 2.14, 0.43]} distanceFactor={8} center>
            <div className="pointer-events-none whitespace-nowrap rounded-md border border-sky-300/25 bg-slate-950/90 px-2 py-1 text-[9px] font-bold tracking-[.16em] text-sky-200">GRIP / HANDS</div>
          </Html>
        </>
      )}

      {showSkeleton && (
        <group>
          <Limb from={[0, 2.61, 0.015]} to={[0, 2.27, 0]} radius={0.018} color="#55e4d0" opacity={0.9} />
          <Limb from={[0, 2.27, 0]} to={[0, 1.83, 0]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0, 1.83, 0]} to={[0, 1.27, -0.015]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0, 1.27, -0.015]} to={[-0.17, 1.22, 0]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[-0.17, 1.22, 0]} to={[-0.43, 0.69, 0.12]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[-0.43, 0.69, 0.12]} to={[-0.53, 0.17, 0.17]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0, 1.27, -0.015]} to={[0.17, 1.22, -0.02]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0.17, 1.22, -0.02]} to={[0.36, 0.68, -0.1]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0.36, 0.68, -0.1]} to={[0.46, 0.17, -0.18]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0, 2.27, 0]} to={[-0.34, 2.06, 0.015]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[-0.34, 2.06, 0.015]} to={[-0.44, 1.9, 0.16]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[-0.44, 1.9, 0.16]} to={[-0.015, 1.99, 0.41]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0, 2.27, 0]} to={[0.34, 2.06, 0.015]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0.34, 2.06, 0.015]} to={[0.43, 1.91, 0.16]} radius={0.02} color="#55e4d0" opacity={0.9} />
          <Limb from={[0.43, 1.91, 0.16]} to={[0.095, 1.9, 0.43]} radius={0.02} color="#55e4d0" opacity={0.9} />
          {[
            [0, 2.61, 0.015], [0, 2.27, 0], [0, 1.83, 0], [0, 1.27, -0.015],
            [-0.43, 0.69, 0.12], [-0.53, 0.17, 0.17], [0.36, 0.68, -0.1],
            [0.46, 0.17, -0.18], [-0.44, 1.9, 0.16], [0.43, 1.91, 0.16],
            [-0.015, 1.99, 0.41], [0.095, 1.9, 0.43],
          ].map((point, index) => (
            <Joint key={index} at={point as Point3} radius={0.036} color="#55e4d0" />
          ))}
        </group>
      )}
    </group>
  );
}

export default function CricketStanceScene({ rotation, showSkeleton, showCallouts }: StanceProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.7]}
      camera={{ position: [4.4, 3.35, 6.4], fov: 38, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={["#071422"]} />
      <fog attach="fog" args={["#071422", 9, 20]} />
      <ambientLight intensity={1.1} />
      <hemisphereLight args={["#b9d9f4", "#101b2a", 1.05]} />
      <directionalLight position={[4, 7, 5]} intensity={2.4} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <pointLight position={[-4, 3, -3]} intensity={48} color="#1b80c9" distance={12} />
      <pointLight position={[2, 2, 4]} intensity={18} color="#56c8bd" distance={9} />
      <CricketBatter rotation={rotation} showSkeleton={showSkeleton} showCallouts={showCallouts} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.015, 0]} receiveShadow>
        <circleGeometry args={[5.5, 80]} />
        <meshStandardMaterial color="#0a1c2e" roughness={0.93} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <ringGeometry args={[2.35, 2.38, 96]} />
        <meshBasicMaterial color="#1c4665" transparent opacity={0.55} />
      </mesh>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.38} scale={5.5} blur={2.4} far={3.5} />
      <OrbitControls
        makeDefault
        target={[0, 1.45, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={4.2}
        maxDistance={9}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI / 2 - 0.04}
      />
    </Canvas>
  );
}
