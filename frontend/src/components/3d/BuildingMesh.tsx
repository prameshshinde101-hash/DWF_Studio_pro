import * as THREE from 'three';
import React, { useRef, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { DesignElement } from '../../types';

interface BuildingMeshProps {
  element: DesignElement;
  isSelected: boolean;
  onSelect: (element: DesignElement) => void;
  wireframe: boolean;
}

export const BuildingMesh: React.FC<BuildingMeshProps> = ({ element, isSelected, onSelect, wireframe }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  // Center position
  const posX = (element.start_x + element.end_x) / 2;
  const posY = element.start_y + (element.height || 3.0) / 2;
  const posZ = (element.start_z + element.end_z) / 2;

  // Geometry dimensions calculated with respect to orientation
  const dx = Math.abs(element.end_x - element.start_x);
  const dz = Math.abs(element.end_z - element.start_z);
  const wallThick = element.thickness || element.width || 0.23;

  let scaleX: number;
  let scaleY = Math.max(element.height || 0.1, 0.1);
  let scaleZ: number;

  if (element.element_type === 'floor') {
    scaleX = Math.max(dx, element.length || 1.0, 1.0);
    scaleZ = Math.max(dz, element.width || 1.0, 1.0);
    scaleY = Math.max(element.height || element.thickness || 0.15, 0.15);
  } else if (element.element_type === 'column') {
    scaleX = Math.max(element.length || element.width || 0.4, 0.2);
    scaleZ = Math.max(element.thickness || element.width || 0.4, 0.2);
  } else {
    // For walls, beams, doors, windows: check dominant axis
    if (dz > dx) {
      // Runs along Z axis (North-South)
      scaleX = Math.max(wallThick, 0.08);
      scaleZ = Math.max(dz, element.length || 0.1, 0.1);
    } else {
      // Runs along X axis (East-West)
      scaleX = Math.max(dx, element.length || 0.1, 0.1);
      scaleZ = Math.max(wallThick, 0.08);
    }
  }

  // Visual styling per element type
  let baseColor = element.color || '#64748b';
  let opacity = 1.0;
  let transparent = false;

  if (element.element_type === 'window') {
    baseColor = '#38bdf8';
    opacity = 0.45;
    transparent = true;
  } else if (element.element_type === 'door') {
    baseColor = '#d97706';
  } else if (element.element_type === 'floor') {
    baseColor = element.color || '#94a3b8';
    opacity = 0.85;
    transparent = true;
  } else if (element.element_type === 'column') {
    baseColor = '#334155';
  } else if (element.element_type === 'beam') {
    baseColor = '#1e293b';
  }

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(false);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(element);
  };

  const edgesGeo = React.useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(scaleX * 1.02, scaleY * 1.02, scaleZ * 1.02)),
    [scaleX, scaleY, scaleZ]
  );

  return (
    <group position={[posX, posY, posZ]}>
      <mesh
        ref={meshRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
        castShadow={element.element_type !== 'floor'}
        receiveShadow
      >
        <boxGeometry args={[scaleX, scaleY, scaleZ]} />
        <meshStandardMaterial
          color={isSelected ? '#38bdf8' : hovered ? '#0284c7' : baseColor}
          wireframe={wireframe}
          transparent={transparent || isSelected}
          opacity={isSelected ? 0.95 : opacity}
          emissive={isSelected ? '#0284c7' : hovered ? '#0369a1' : '#000000'}
          emissiveIntensity={isSelected ? 0.6 : hovered ? 0.3 : 0}
          roughness={0.4}
          metalness={element.element_type === 'beam' ? 0.5 : 0.1}
        />
      </mesh>

      {/* Glowing edge outline for selected element */}
      {isSelected && (
        <lineSegments geometry={edgesGeo}>
          <lineBasicMaterial color="#38bdf8" />
        </lineSegments>
      )}
    </group>
  );
};
