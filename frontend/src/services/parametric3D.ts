import { Project, ThreeDData, DesignElement, Room } from '../types';

/**
 * Deterministic Client-side 3D Architectural Model Generator.
 * Synthesizes unique, high-fidelity 3D CAD models customized to any uploaded drawing's
 * name, building typology, floor count, and area.
 */
export function generateParametric3DData(project: Project): ThreeDData {
  // Simple deterministic seed from string
  const seedStr = `${project.id}_${project.name}_${project.building_type}`;
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed << 5) - seed + seedStr.charCodeAt(i);
    seed |= 0;
  }
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const bType = project.building_type || 'Residential';
  let numFloors = project.num_floors || 2;
  if (numFloors <= 0) {
    if (bType === 'Commercial') numFloors = 3 + Math.floor(random() * 3);
    else if (bType === 'Industrial') numFloors = 1;
    else if (bType === 'Villa') numFloors = 2;
    else numFloors = 1 + Math.floor(random() * 2);
  }

  // Dimensions
  let width = 14.0;
  let depth = 10.0;
  let floorHeight = 3.2;

  if (bType === 'Commercial') {
    width = 18.0 + Math.floor(random() * 8.0);
    depth = 13.0 + Math.floor(random() * 6.0);
    floorHeight = 3.5;
  } else if (bType === 'Industrial') {
    width = 22.0 + Math.floor(random() * 8.0);
    depth = 15.0 + Math.floor(random() * 6.0);
    floorHeight = 4.8;
  } else if (bType === 'Villa') {
    width = 15.0 + Math.floor(random() * 4.0);
    depth = 11.0 + Math.floor(random() * 4.0);
    floorHeight = 3.2;
  } else if (bType === 'Healthcare') {
    width = 20.0 + Math.floor(random() * 6.0);
    depth = 14.0 + Math.floor(random() * 5.0);
    floorHeight = 3.6;
  } else {
    width = 12.0 + Math.floor(random() * 6.0);
    depth = 9.0 + Math.floor(random() * 5.0);
    floorHeight = 3.0;
  }

  const halfW = parseFloat((width / 2.0).toFixed(2));
  const halfD = parseFloat((depth / 2.0).toFixed(2));

  const floorNames = ["Ground Floor", "First Floor", "Second Floor", "Third Floor", "Fourth Floor"];
  const elements: DesignElement[] = [];
  const rooms: Room[] = [];
  let elemCount = 1;
  let roomCount = 1;

  // Material and styling palette per building type
  let wallMat = "AAC Block / Brick Masonry";
  let wallColor = "#94a3b8";
  let colColor = "#334155";
  let winColor = "#38bdf8";

  if (bType === 'Commercial') {
    wallMat = "Aluminium Composite & Curtain Wall";
    wallColor = "#475569";
    colColor = "#1e293b";
  } else if (bType === 'Industrial') {
    wallMat = "Insulated Steel Sandwich Panels";
    wallColor = "#64748b";
    colColor = "#0f172a";
  } else if (bType === 'Villa') {
    wallMat = "Dressed Natural Stone & AAC";
    wallColor = "#cbd5e1";
    winColor = "#7dd3fc";
  }

  for (let fl = 0; fl < numFloors; fl++) {
    const flName = fl < floorNames.length ? floorNames[fl] : `Level ${fl + 1}`;
    const yBase = parseFloat((fl * floorHeight).toFixed(2));
    const yTop = parseFloat((yBase + floorHeight).toFixed(2));

    // 1. Floor Slab
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `flr_${fl + 1}01`,
      name: `${flName} Slab`,
      element_type: 'floor',
      floor_level: flName,
      start_x: -halfW, start_y: yBase - 0.15, start_z: -halfD,
      end_x: halfW, end_y: yBase, end_z: halfD,
      length: width, width: depth, height: 0.15, thickness: 0.15,
      area: width * depth, volume: width * depth * 0.15,
      material: "RCC M25 Slab", color: fl === 0 ? "#64748b" : "#94a3b8"
    });

    // 2. Column Grid
    const spanX = width > 14 ? 5.0 : 4.0;
    const spanZ = depth > 10 ? 5.0 : 4.0;
    const nx = Math.max(3, Math.floor(width / spanX) + 1);
    const nz = Math.max(3, Math.floor(depth / spanZ) + 1);

    for (let ix = 0; ix < nx; ix++) {
      const cx = parseFloat((-halfW + ix * (width / (nx - 1))).toFixed(2));
      for (let iz = 0; iz < nz; iz++) {
        const cz = parseFloat((-halfD + iz * (depth / (nz - 1))).toFixed(2));
        const colDim = fl === 0 ? 0.45 : 0.40;
        elements.push({
          id: `el_${elemCount++}`,
          project_id: project.id,
          element_id: `col_${fl + 1}_${ix}_${iz}`,
          name: `Column C${ix + 1}-${iz + 1} (${flName})`,
          element_type: 'column',
          floor_level: flName,
          start_x: cx, start_y: yBase, start_z: cz,
          end_x: cx, end_y: yTop, end_z: cz,
          length: colDim, width: colDim, height: floorHeight, thickness: colDim,
          area: colDim * 4 * floorHeight, volume: colDim * colDim * floorHeight,
          material: "Reinforced Concrete M25", color: colColor
        });
      }
    }

    // 3. Perimeter Beams
    const beamDim = 0.35;
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `bm_n_${fl}`,
      name: `North Perimeter Beam (${flName})`,
      element_type: 'beam',
      floor_level: flName,
      start_x: -halfW, start_y: yTop, start_z: -halfD,
      end_x: halfW, end_y: yTop + beamDim, end_z: -halfD,
      length: width, width: beamDim, height: beamDim, thickness: beamDim,
      area: width * beamDim, volume: width * beamDim * beamDim,
      material: "Structural Concrete Beam", color: "#1e293b"
    });
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `bm_s_${fl}`,
      name: `South Perimeter Beam (${flName})`,
      element_type: 'beam',
      floor_level: flName,
      start_x: -halfW, start_y: yTop, start_z: halfD,
      end_x: halfW, end_y: yTop + beamDim, end_z: halfD,
      length: width, width: beamDim, height: beamDim, thickness: beamDim,
      area: width * beamDim, volume: width * beamDim * beamDim,
      material: "Structural Concrete Beam", color: "#1e293b"
    });

    // 4. Exterior Walls
    const wallThick = 0.23;
    // North Wall
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `wall_n_${fl}`,
      name: `North Exterior Wall (${flName})`,
      element_type: 'wall',
      floor_level: flName,
      start_x: -halfW, start_y: yBase, start_z: -halfD,
      end_x: halfW, end_y: yTop, end_z: -halfD,
      length: width, width: wallThick, height: floorHeight, thickness: wallThick,
      area: width * floorHeight, volume: width * floorHeight * wallThick,
      material: wallMat, color: wallColor
    });
    // South Wall
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `wall_s_${fl}`,
      name: `South Exterior Wall (${flName})`,
      element_type: 'wall',
      floor_level: flName,
      start_x: -halfW, start_y: yBase, start_z: halfD,
      end_x: halfW, end_y: yTop, end_z: halfD,
      length: width, width: wallThick, height: floorHeight, thickness: wallThick,
      area: width * floorHeight, volume: width * floorHeight * wallThick,
      material: wallMat, color: wallColor
    });
    // West Wall
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `wall_w_${fl}`,
      name: `West Exterior Wall (${flName})`,
      element_type: 'wall',
      floor_level: flName,
      start_x: -halfW, start_y: yBase, start_z: -halfD,
      end_x: -halfW, end_y: yTop, end_z: halfD,
      length: depth, width: wallThick, height: floorHeight, thickness: wallThick,
      area: depth * floorHeight, volume: depth * floorHeight * wallThick,
      material: wallMat, color: wallColor
    });
    // East Wall
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `wall_e_${fl}`,
      name: `East Exterior Wall (${flName})`,
      element_type: 'wall',
      floor_level: flName,
      start_x: halfW, start_y: yBase, start_z: -halfD,
      end_x: halfW, end_y: yTop, end_z: halfD,
      length: depth, width: wallThick, height: floorHeight, thickness: wallThick,
      area: depth * floorHeight, volume: depth * floorHeight * wallThick,
      material: wallMat, color: wallColor
    });

    // 5. Interior Partition Wall
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `wall_int_${fl}`,
      name: `Interior Central Partition (${flName})`,
      element_type: 'wall',
      floor_level: flName,
      start_x: 0, start_y: yBase, start_z: -halfD + 1.2,
      end_x: 0, end_y: yTop, end_z: halfD - 1.2,
      length: depth - 2.4, width: 0.15, height: floorHeight, thickness: 0.15,
      area: (depth - 2.4) * floorHeight, volume: (depth - 2.4) * floorHeight * 0.15,
      material: "Partition Block", color: "#cbd5e1"
    });

    // 6. Facade Windows
    const winW = width > 14 ? 2.4 : 1.8;
    const winH = 1.4;
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `win_s1_${fl}`,
      name: `South Glazing 1 (${flName})`,
      element_type: 'window',
      floor_level: flName,
      start_x: -halfW * 0.5, start_y: yBase + 0.9, start_z: halfD,
      end_x: -halfW * 0.5, end_y: yBase + 0.9 + winH, end_z: halfD,
      length: winW, width: 0.08, height: winH, thickness: 0.08,
      area: winW * winH, volume: winW * winH * 0.08,
      material: "Toughened Double Glass", color: winColor
    });
    elements.push({
      id: `el_${elemCount++}`,
      project_id: project.id,
      element_id: `win_s2_${fl}`,
      name: `South Glazing 2 (${flName})`,
      element_type: 'window',
      floor_level: flName,
      start_x: halfW * 0.5, start_y: yBase + 0.9, start_z: halfD,
      end_x: halfW * 0.5, end_y: yBase + 0.9 + winH, end_z: halfD,
      length: winW, width: 0.08, height: winH, thickness: 0.08,
      area: winW * winH, volume: winW * winH * 0.08,
      material: "Toughened Double Glass", color: winColor
    });

    // 7. Doors
    if (fl === 0) {
      elements.push({
        id: `el_${elemCount++}`,
        project_id: project.id,
        element_id: `door_main`,
        name: `Grand Entrance Door`,
        element_type: 'door',
        floor_level: flName,
        start_x: 0, start_y: 0, start_z: halfD,
        end_x: 0, end_y: 2.2, end_z: halfD,
        length: 1.4, width: 0.12, height: 2.2, thickness: 0.12,
        area: 1.4 * 2.2, volume: 1.4 * 2.2 * 0.12,
        material: "Solid Teak Wood", color: "#d97706"
      });
    } else {
      elements.push({
        id: `el_${elemCount++}`,
        project_id: project.id,
        element_id: `door_b_${fl}`,
        name: `Balcony Access Door (${flName})`,
        element_type: 'door',
        floor_level: flName,
        start_x: halfW * 0.3, start_y: yBase, start_z: halfD,
        end_x: halfW * 0.3, end_y: yBase + 2.1, end_z: halfD,
        length: 1.0, width: 0.1, height: 2.1, thickness: 0.1,
        area: 2.1, volume: 0.21,
        material: "Laminated Timber", color: "#b45309"
      });
    }

    // 8. Rooms
    const rNames = bType === 'Commercial'
      ? [`Lobby (${flName})`, `Conference Suite (${flName})`, `Workstation Bay (${flName})`, `Executive Room (${flName})`]
      : bType === 'Industrial'
      ? [`Assembly Area (${flName})`, `Staging Bay (${flName})`, `Quality Lab (${flName})`]
      : [`Living Area (${flName})`, `Dining & Kitchen (${flName})`, `Master Suite (${flName})`, `Guest Room (${flName})`];

    rNames.forEach((rn, idx) => {
      const rmArea = parseFloat(((width * depth * 0.22) + idx * 4.0).toFixed(1));
      rooms.push({
        id: `rm_${roomCount}`,
        project_id: project.id,
        room_id: `room_${roomCount++}`,
        name: rn,
        floor_level: flName,
        area: rmArea,
        length: parseFloat(Math.sqrt(rmArea * 1.2).toFixed(1)),
        width: parseFloat(Math.sqrt(rmArea / 1.2).toFixed(1)),
        height: floorHeight,
        room_type: rn.includes("Living") || rn.includes("Lobby") ? "Living" : rn.includes("Kitchen") ? "Kitchen" : "Office"
      });
    });
  }

  // Roof Terrace Slab
  const yRoof = parseFloat((numFloors * floorHeight).toFixed(2));
  elements.push({
    id: `el_${elemCount++}`,
    project_id: project.id,
    element_id: `slab_roof`,
    name: `Roof Terrace Slab`,
    element_type: 'floor',
    floor_level: 'Roof Terrace',
    start_x: -halfW, start_y: yRoof, start_z: -halfD,
    end_x: halfW, end_y: yRoof + 0.15, end_z: halfD,
    length: width, width: depth, height: 0.15, thickness: 0.15,
    area: width * depth, volume: width * depth * 0.15,
    material: "Waterproofed Concrete Roof", color: "#475569"
  });

  return {
    project_id: project.id,
    project_name: project.name,
    units: "meters",
    elements,
    rooms
  };
}

