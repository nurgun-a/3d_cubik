/**
 * Helper to parse STL files (both ASCII and Binary format) in-browser.
 * Returns a Float32Array of vertices (grouped by triangles).
 */
export function parseSTL(arrayBuffer: ArrayBuffer): { vertices: Float32Array; normals: Float32Array } {
  const isBinary = checkIsBinary(arrayBuffer);
  if (isBinary) {
    return parseBinarySTL(arrayBuffer);
  } else {
    return parseAsciiSTL(arrayBuffer);
  }
}

function checkIsBinary(arrayBuffer: ArrayBuffer): boolean {
  if (arrayBuffer.byteLength < 84) return false;
  
  // Reading the triangle count at byte 80
  const reader = new DataView(arrayBuffer);
  const faceCount = reader.getUint32(80, true);
  
  // Calculate expected binary size
  // Header: 80 bytes, Face count: 4 bytes, Each face: 50 bytes
  const expectedSize = 84 + faceCount * 50;
  
  // Allow a tiny margin of error but binary STL should match this size perfectly
  return arrayBuffer.byteLength === expectedSize;
}

function parseBinarySTL(arrayBuffer: ArrayBuffer): { vertices: Float32Array; normals: Float32Array } {
  const reader = new DataView(arrayBuffer);
  const faceCount = reader.getUint32(80, true);
  
  const vertices = new Float32Array(faceCount * 9);
  const normals = new Float32Array(faceCount * 9);
  
  let offset = 84;
  
  for (let i = 0; i < faceCount; i++) {
    // Normal (3 floats)
    const nx = reader.getFloat32(offset, true);
    const ny = reader.getFloat32(offset + 4, true);
    const nz = reader.getFloat32(offset + 8, true);
    offset += 12;
    
    // Vertex 1
    const v1x = reader.getFloat32(offset, true);
    const v1y = reader.getFloat32(offset + 4, true);
    const v1z = reader.getFloat32(offset + 8, true);
    offset += 12;
    
    // Vertex 2
    const v2x = reader.getFloat32(offset, true);
    const v2y = reader.getFloat32(offset + 4, true);
    const v2z = reader.getFloat32(offset + 8, true);
    offset += 12;
    
    // Vertex 3
    const v3x = reader.getFloat32(offset, true);
    const v3y = reader.getFloat32(offset + 4, true);
    const v3z = reader.getFloat32(offset + 8, true);
    offset += 12;
    
    // Attribute byte count (2 bytes) - skip
    offset += 2;
    
    // Fill arrays (3 vertices per triangle, 3 coordinates each)
    const vIndex = i * 9;
    vertices[vIndex] = v1x;
    vertices[vIndex + 1] = v1y;
    vertices[vIndex + 2] = v1z;
    
    vertices[vIndex + 3] = v2x;
    vertices[vIndex + 4] = v2y;
    vertices[vIndex + 5] = v2z;
    
    vertices[vIndex + 6] = v3x;
    vertices[vIndex + 7] = v3y;
    vertices[vIndex + 8] = v3z;
    
    // Set normal for each of the 3 vertices
    for (let v = 0; v < 3; v++) {
      const nIndex = i * 9 + v * 3;
      normals[nIndex] = nx;
      normals[nIndex + 1] = ny;
      normals[nIndex + 2] = nz;
    }
  }
  
  return { vertices, normals };
}

function parseAsciiSTL(arrayBuffer: ArrayBuffer): { vertices: Float32Array; normals: Float32Array } {
  const decoder = new TextDecoder('utf-8');
  const text = decoder.decode(arrayBuffer);
  
  const verticesList: number[] = [];
  const normalsList: number[] = [];
  
  const textLines = text.split('\n');
  let currentNormal = [0, 0, 1];
  
  for (let i = 0; i < textLines.length; i++) {
    const line = textLines[i].trim();
    if (line.startsWith('facet normal')) {
      const match = line.match(/facet\s+normal\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/);
      if (match) {
        currentNormal = [
          parseFloat(match[1]),
          parseFloat(match[2]),
          parseFloat(match[3])
        ];
      }
    } else if (line.startsWith('vertex')) {
      const match = line.match(/vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/);
      if (match) {
        verticesList.push(parseFloat(match[1]), parseFloat(match[2]), parseFloat(match[3]));
        normalsList.push(currentNormal[0], currentNormal[1], currentNormal[2]);
      }
    }
  }
  
  return {
    vertices: new Float32Array(verticesList),
    normals: new Float32Array(normalsList)
  };
}

/**
 * Centering and scaling utility for STL models to fit on our build plate
 */
export function normalizeGeometry(vertices: Float32Array, buildPlateSize = 150): Float32Array {
  if (vertices.length === 0) return vertices;
  
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i];
    const y = vertices[i + 1];
    const z = vertices[i + 2];
    
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  
  const sizeX = maxX - minX;
  const sizeY = maxY - minY;
  const sizeZ = maxZ - minZ;
  
  const maxDim = Math.max(sizeX, sizeY, sizeZ);
  const targetMax = buildPlateSize * 0.5; // Scale to fit 50% of the build plate
  const scale = maxDim > 0 ? targetMax / maxDim : 1;
  
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  // Place on the bed bottom: minZ goes to Z = 0
  const offsetZ = minZ;
  
  const result = new Float32Array(vertices.length);
  for (let i = 0; i < vertices.length; i += 3) {
    result[i] = (vertices[i] - centerX) * scale;
    result[i + 1] = (vertices[i + 1] - centerY) * scale;
    result[i + 2] = (vertices[i + 2] - offsetZ) * scale;
  }
  
  return result;
}
