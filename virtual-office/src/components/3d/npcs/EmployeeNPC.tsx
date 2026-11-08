import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import * as THREE from "three";
import { useOfficeStore } from "@/stores/office";
import type { Employee, OfficeRoom } from "@/lib/office/types";

/**
 * Reparto de NPCs por sala. Las coordenadas son locales a la sala, así que
 * cada grupo hereda la posición/rotación del edificio.
 */
const SPOTS: Record<OfficeRoom, Array<[number, number, number]>> = {
  lobby: [
    [-9, 0, 3],
    [-4.5, 0, 1],
    [4.5, 0, 1],
    [9, 0, 3],
    [-6, 0, -6],
    [0, 0, -8],
    [6, 0, -6],
  ],
  "trading-floor": [
    [-9, 0, -8],
    [-4.5, 0, -8],
    [0, 0, -8],
    [4.5, 0, -8],
  ],
  "strategy-lab": [
    [-9, 0, -8],
    [-4.5, 0, -8],
    [0, 0, -8],
    [4.5, 0, -8],
  ],
  "builder-studio": [
    [-9, 0, -8],
    [-4.5, 0, -8],
    [0, 0, -8],
    [4.5, 0, -8],
    [9, 0, -8],
  ],
  "meeting-room": [
    [-6.5, 0, -6],
    [-2.2, 0, -6],
    [2.2, 0, -6],
    [6.5, 0, -6],
  ],
  "ai-assistant": [
    [-8, 0, -8],
    [-3, 0, -8],
    [2, 0, -8],
    [7, 0, -8],
  ],
  rooftop: [],
};

export function EmployeeNPCs({ roomId }: { roomId: OfficeRoom }) {
  const employees = useOfficeStore((state) => state.company?.employees);
  if (!employees) return null;

  const spots = SPOTS[roomId];
  if (!spots.length) return null;

  const people = employees.filter((employee) => employee.room === roomId);

  return (
    <group>
      {people.map((employee, index) => (
        <EmployeeNPC
          key={employee.id}
          employee={employee}
          spot={spots[index % spots.length]}
          phase={index * 0.9}
        />
      ))}
    </group>
  );
}

function EmployeeNPC({
  employee,
  spot,
  phase,
}: {
  employee: Employee;
  spot: [number, number, number];
  phase: number;
}) {
  const openDesk = useOfficeStore((state) => state.openDesk);
  const [hovered, setHovered] = useState(false);
  const bobRef = useRef<THREE.Group>(null);
  const color = employee.departmentColor;

  // Mirar hacia el centro de la sala.
  const facing = Math.atan2(-spot[0], -spot[2]);

  useFrame((state) => {
    if (!bobRef.current) return;
    bobRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.5 + phase) * 0.035;
  });

  return (
    <group position={spot}>
      <group
        ref={bobRef}
        rotation={[0, facing, 0]}
        scale={hovered ? 1.06 : 1}
        onClick={(event) => {
          event.stopPropagation();
          openDesk(employee.id);
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      >
        {/* Anillo de identidad */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <torusGeometry args={[0.42, 0.022, 8, 40]} />
          <meshBasicMaterial color={color} transparent opacity={hovered ? 0.95 : 0.55} />
        </mesh>

        {/* Cuerpo holográfico */}
        <mesh castShadow position={[0, 0.82, 0]}>
          <capsuleGeometry args={[0.24, 0.6, 6, 16]} />
          <meshStandardMaterial
            color="#0f172a"
            emissive={color}
            emissiveIntensity={hovered ? 0.55 : 0.22}
            roughness={0.35}
            metalness={0.6}
          />
        </mesh>

        {/* Pecho / insignia del departamento */}
        <mesh position={[0, 0.95, 0.22]}>
          <planeGeometry args={[0.16, 0.16]} />
          <meshBasicMaterial color={color} transparent opacity={0.9} />
        </mesh>

        {/* Cabeza */}
        <mesh castShadow position={[0, 1.5, 0]}>
          <sphereGeometry args={[0.25, 20, 20]} />
          <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.7} />
        </mesh>

        {/* Visor */}
        <mesh position={[0, 1.51, 0.2]}>
          <sphereGeometry args={[0.13, 16, 12]} />
          <meshBasicMaterial color={color} />
        </mesh>

        {/* Antena de estado */}
        <mesh position={[0, 1.82, 0]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshBasicMaterial color={hovered ? "#ffffff" : color} />
        </mesh>

        <pointLight position={[0, 1.3, 0]} color={color} intensity={hovered ? 0.9 : 0.35} distance={2.2} decay={2} />
      </group>

      <Html
        transform
        position={[0, 2.15, 0]}
        rotation={[0, 0, 0]}
        zIndexRange={[20, 0]}
        style={{
          pointerEvents: "none",
          textAlign: "center",
          transform: "translateX(-50%)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 2,
            padding: "0.28rem 0.55rem",
            borderRadius: 6,
            background: "rgba(7, 12, 22, 0.92)",
            border: `1px solid ${hovered ? color : `${color}88`}`,
            boxShadow: hovered ? `0 0 18px ${color}66` : "none",
            fontFamily: "system-ui, sans-serif",
            whiteSpace: "nowrap",
            opacity: hovered ? 1 : 0.9,
            transition: "opacity .15s ease",
          }}
        >
          <div style={{ fontSize: "0.55rem", fontWeight: 700, color: "#f8fafc", lineHeight: 1.1 }}>
            {employee.emoji} {employee.name}
          </div>
          <div style={{ fontSize: "0.4rem", color, textTransform: "uppercase", letterSpacing: "0.06em", lineHeight: 1.2 }}>
            {employee.role}
          </div>
          <div
            style={{
              marginTop: 1,
              fontSize: "0.36rem",
              color: "#8b9bb4",
              fontFamily: "ui-monospace, Menlo, monospace",
              lineHeight: 1.2,
            }}
          >
            🧠 {employee.defaultModel}
          </div>
        </div>
      </Html>
    </group>
  );
}
