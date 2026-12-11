---
language: en
tags:
  - 3d
  - gltf
  - cad
  - architecture
---

# DWF Studio | Residential building models

Explore two single-storey houses reconstructed from architectural DWG floor plans. Select a preview to rotate and zoom the building in your browser, or download the GLB to open it in your own 3D software. Each file includes its geometry and materials.

## Villa Chalet

[![Isometric view into the Villa Chalet wall layout](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/resolve/main/villa_chalet.png)](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/blob/main/villa_chalet.glb)

The chalet’s **127 wall segments** form a single mesh with **1,720 triangles**. Its walls span approximately **18.06 × 12.51 m** in plan.

[View Villa Chalet in 3D](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/blob/main/villa_chalet.glb) · [Download Villa Chalet (.glb, 125 KB)](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/resolve/main/villa_chalet.glb?download=true)

## Modern House

[![Isometric view of the Modern House wall layout](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/resolve/main/modern_house.png)](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/blob/main/modern_house.glb)

The modern house contains **105 wall segments** and a small strip from the drawing’s floor layer. Together the two meshes contain **1,272 triangles** and span approximately **20.75 × 9.55 m** in plan.

[View Modern House in 3D](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/blob/main/modern_house.glb) · [Download Modern House (.glb, 93 KB)](https://huggingface.co/pramesh387/DWF-3D-GENERETOR/resolve/main/modern_house.glb?download=true)

## How to use the files

Open either download in a glTF 2.0 viewer, or in Blender choose **File → Import → glTF 2.0** and select the GLB. The files use metres with Y as the vertical axis.

## How the models were made

DWF Studio read the plan geometry from `villa_chalet.dwg` and `modern_house.dwg`, identified the architectural layers, and extruded their footprints. Both reconstructions use an assumed **3.00 m** storey height. The small floor strip in Modern House extends **0.15 m** below the wall base. The plan spans above describe the exported geometry. Check dimensions and elevations against the original drawings before using them for construction quantities.
