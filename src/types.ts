export type ModelId = 'cube' | 'calibration-cube' | 'benchy' | 'bunny' | 'sphere' | 'custom';

export type InfillPattern = 'grid' | 'gyroid' | 'honeycomb' | 'triangles';

export type AdhesionType = 'none' | 'skirt' | 'brim' | 'raft';

export interface SlicerSettings {
  layerHeight: number;       // e.g. 0.2 mm
  wallThickness: number;     // e.g. 0.8 mm
  infillDensity: number;     // e.g. 20 (%)
  infillPattern: InfillPattern;
  printSpeed: number;        // e.g. 60 (mm/s)
  extruderTemp: number;      // e.g. 200 (°C)
  bedTemp: number;           // e.g. 60 (°C)
  supportsEnabled: boolean;
  supportAngle: number;      // e.g. 45 (degrees)
  adhesionType: AdhesionType;
  voxelMode: boolean;        // Whether voxelizer is turned on
  voxelSize: number;         // Size of voxels (e.g. 2mm to 5mm)
}

export type ToolpathPointType = 
  | 'wall-outer' 
  | 'wall-inner' 
  | 'infill' 
  | 'support' 
  | 'travel' 
  | 'skirt'
  | 'brim'
  | 'raft';

export interface ToolpathPoint {
  x: number;
  y: number;
  z: number;
  e: number; // Extrusion amount
  feedrate: number;
  type: ToolpathPointType;
}

export interface LayerData {
  layerIndex: number;
  z: number;
  points: ToolpathPoint[];
  gcodeLines: string[];
}

export interface SliceResults {
  layers: LayerData[];
  totalTimeSec: number;
  filamentGrams: number;
  filamentMeters: number;
  totalGcodeCommands: number;
}

export interface PresetModel {
  id: ModelId;
  name: string;
  description: string;
  icon: string;
  // Precomputed or generated vertices for basic shapes to render
  vertices: Float32Array;
  normals?: Float32Array;
  indices?: Uint32Array;
}

export type OrderStatus =
  | 'Новый' // New
  | 'Печатается' // Printing
  | 'Напечатан, ждет обработки' // Printed, waiting for processing
  | 'Модель снята со стола' // Model removed from build plate
  | 'Модель обработана' // Model processed
  | 'Модель отправлена заказчику' // Model sent to customer
  | 'Приостановлен' // Paused
  | 'Отменен'; // Aborted / Cancelled

export interface OrderEventLog {
  id: string;
  event: string;
  doneBy: string;
  when: string;
}

export interface Order {
  id: string;
  number: number;
  status: OrderStatus;
  customer: string;
  printerId: string | null;
  printerName: string | null;
  printTime: string; // e.g. "01:23"
  createdDate: string; // "01.01.2025, 12:00:00"
  responsible: string; // "Operator 1" or "Admin"
  modelName: string;
  modelFileUrl?: string; // or content
  modelVerticesCount?: number;
  // Slicer settings used
  settings: SlicerSettings;
  // Slicer results
  cost: number; // calculated cost
  filamentGrams: number;
  filamentMeters: number;
  totalTimeSec: number;
  history: OrderEventLog[];
}

export interface Printer {
  id: string;
  name: string;
  currentPlasticId: string | null;
  currentPlasticName: string | null;
  status: string; // "Свободен" or "Занят (заказ №1)"
  createdDate: string;
  param1: string; // Dropdown value
  param2: string; // Dropdown value
  param3: string; // Dropdown value
  param4: string; // Dropdown value
}

export interface Plastic {
  id: string;
  type: string; // PLA, ABS, PETG, etc.
  color: string; // Синий, Белый, etc.
  remaining: number; // in meters
  createdDate: string;
  param1: string; // Dropdown/text value
  param2: string; // Dropdown/text value
  param3: string; // Dropdown/text value
  costPerGram: number; // Cost in USD / gram (e.g. 0.05)
}

export interface UserPermission {
  right: string; // "Активные заказы", "История заказов", "Принтеры", etc.
  forbidden: boolean;
  readOnly: boolean;
  fullAccess: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  login: string;
  lastOnline: string;
  createdDate: string;
  permissions: UserPermission[];
}

export interface CompanySettings {
  name: string;
  param1: string;
  param2: string;
}

export interface ProfileSettings {
  name: string;
  email: string;
  login: string;
}

