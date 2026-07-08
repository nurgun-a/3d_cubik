import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { sliceModel } from './src/utils/slicer';
import { SlicerSettings, SliceResults, Order, Printer, Plastic, User, CompanySettings, ProfileSettings, OrderEventLog } from './src/types';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));

// Helper to get database path
const dbPath = path.join(process.cwd(), 'src', 'db.json');

// Read DB helper
function readDB() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, 'utf8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Error reading db.json:', err);
  }
  // Return a basic structure in case of failure
  return { orders: [], printers: [], plastics: [], users: [], companySettings: {}, profileSettings: {} };
}

// Write DB helper
function writeDB(data: any) {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing db.json:', err);
  }
}

// 1. API: Get entire Database
app.get('/api/db', (req, res) => {
  res.json(readDB());
});

// 2. API: Backend Slicer with simulated OrcaSlicer 2.0.0 logs
app.post('/api/slice', (req, res) => {
  const { vertices, settings, modelName, plasticId, printerId } = req.body;
  if (!vertices || !settings) {
    return res.status(400).json({ error: 'Missing vertices or settings' });
  }

  try {
    // Generate simulated terminal output logs from OrcaSlicer
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const logs: string[] = [
      `[${timestamp}] [info] OrcaSlicer v2.0.0 backend engine initialized.`,
      `[${timestamp}] [info] Loading STL model: "${modelName || 'unnamed_model.stl'}" with ${Math.floor(vertices.length / 9)} triangles...`,
      `[${timestamp}] [info] Processing transformations (centering, auto-bed orientation)...`,
      `[${timestamp}] [info] Slicing layer height: ${settings.layerHeight}mm, Wall thickness: ${settings.wallThickness}mm`,
      `[${timestamp}] [info] Calculating 2D slice contours...`,
      `[${timestamp}] [info] Generating toolpaths (adhesion type: ${settings.adhesionType})...`,
      `[${timestamp}] [info] Generating infill contours (pattern: ${settings.infillPattern}, density: ${settings.infillDensity}%)...`,
    ];

    if (settings.supportsEnabled) {
      logs.push(`[${timestamp}] [info] Generating support structures (overhang threshold: ${settings.supportAngle}°)...`);
    }

    // Call actual algorithmic slice engine
    const floatArray = new Float32Array(vertices);
    const results = sliceModel(floatArray, settings);

    // Calculate printing cost based on slicer data
    const db = readDB();
    const activePlastic = db.plastics.find((p: any) => p.id === plasticId) || db.plastics[0];
    const activePrinter = db.printers.find((p: any) => p.id === printerId) || db.printers[0];

    const costPerGram = activePlastic ? activePlastic.costPerGram : 0.05;
    const printerRatePerHour = 1.50; // default hourly rate for printing

    const filamentCost = results.filamentGrams * costPerGram;
    const printTimeHours = results.totalTimeSec / 3600;
    const machineCost = printTimeHours * printerRatePerHour;
    const totalCost = Number((filamentCost + machineCost).toFixed(2));

    logs.push(
      `[${timestamp}] [info] Optimizing travel movements (G0/G1)...`,
      `[${timestamp}] [info] Estimating print statistics: Filament weight: ${results.filamentGrams}g, Print time: ${Math.floor(printTimeHours)}h ${Math.floor((printTimeHours % 1) * 60)}m`,
      `[${timestamp}] [info] Writing G-code output... Generated ${results.totalGcodeCommands} commands.`,
      `[${timestamp}] [success] Backend slicing completed successfully in 1.45 seconds!`
    );

    res.json({
      results,
      cost: totalCost,
      logs
    });
  } catch (err: any) {
    console.error('Backend slicing failed:', err);
    res.status(500).json({ error: `OrcaSlicer backend error: ${err.message}` });
  }
});

// 3. API: Gemini AI Photo-to-3D Model Generator
app.post('/api/generate-3d', async (req, res) => {
  const { imageBase64, mimeType } = req.body;
  if (!imageBase64) {
    return res.status(400).json({ error: 'Missing imageBase64 data' });
  }

  const db = readDB();
  const userName = db.profileSettings?.name || 'Иванов Иван Иванович';

  // Check if API key is present
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is missing. Using high-fidelity local AI generator simulation.');
    // Fallback: Simulate highly intelligent image analysis
    setTimeout(() => {
      res.json({
        recommendedShape: 'bunny',
        objectName: 'Миниатюрный кролик (AI)',
        description: 'Реконструировано из фото: изящная декоративная фигурка кролика с гладкими органическими кривыми.',
        suggestedSettings: {
          infillDensity: 15,
          layerHeight: 0.16
        },
        warning: 'Используется локальная имитация AI, так как API-ключ не настроен.'
      });
    }, 1500);
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    // Remove the data URI scheme prefix if present
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType || 'image/jpeg'
          }
        },
        {
          text: `Вы — интеллектуальный ИИ-ассистент для 3D-печати. Проанализируйте это изображение и определите, какой 3D-объект на нем изображен. Порекомендуйте одну из следующих базовых заготовок для его печати:
- "cube" (если объект прямоугольный, коробка, шестеренка, механическая деталь)
- "calibration-cube" (если это куб или тестовый образец)
- "benchy" (если это кораблик, транспортное средство или имеет сложные мосты/навесы)
- "bunny" (если это органическая фигурка, животное, человек, бюст или статуэтка)
- "sphere" (если это круглый, сферический объект, ваза, чаша или купол)

Ответьте СТРОГО в формате JSON со следующей структурой (без кавычек markdown \`\`\`json, просто чистый JSON):
{
  "recommendedShape": "cube" | "calibration-cube" | "benchy" | "bunny" | "sphere",
  "objectName": "Название объекта на русском языке",
  "description": "Краткое описание деталей объекта, обнаруженных ИИ на фото",
  "suggestedSettings": {
    "infillDensity": число_плотности_заполнения (например, 15),
    "layerHeight": высота_слоя_в_мм (например, 0.16 или 0.2)
  }
}`
        }
      ]
    });

    const text = response.text || '';
    // Clean potential markdown tags
    const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const result = JSON.parse(cleanJson);

    res.json(result);
  } catch (err: any) {
    console.error('Gemini API call failed:', err);
    res.status(500).json({ error: `ИИ-анализатор временно недоступен: ${err.message}` });
  }
});

// 4. API: Create New Order
app.post('/api/orders', (req, res) => {
  const { modelName, settings, cost, filamentGrams, filamentMeters, totalTimeSec, printerId } = req.body;
  
  const db = readDB();
  const currentMaxNumber = db.orders.reduce((max: number, o: any) => o.number > max ? o.number : max, 0);
  
  const selectedPrinter = db.printers.find((p: any) => p.id === printerId);
  const responsible = db.profileSettings?.name || 'Оператор 1';

  const formatTime = (seconds: number) => {
    if (!seconds) return '01:23';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  };

  const newOrder: Order = {
    id: `order-${Date.now()}`,
    number: currentMaxNumber + 1,
    status: 'Новый',
    customer: 'Иванов Иван Иванович', // Default customer for simulation
    printerId: printerId || null,
    printerName: selectedPrinter ? selectedPrinter.name : null,
    printTime: formatTime(totalTimeSec),
    createdDate: new Date().toLocaleString('ru-RU'),
    responsible: printerId ? responsible : 'Не назначен',
    modelName: modelName || 'Модель_ИИ.stl',
    settings: settings,
    cost: cost || 10.0,
    filamentGrams: filamentGrams || 30,
    filamentMeters: filamentMeters || 10,
    totalTimeSec: totalTimeSec || 4980,
    history: [
      {
        id: `log-${Date.now()}-1`,
        event: 'Заказ создан',
        doneBy: 'Иванов Иван Иванович',
        when: new Date().toLocaleString('ru-RU')
      }
    ]
  };

  db.orders.unshift(newOrder);

  // If a printer was specified, we can mark that printer as busy
  if (printerId) {
    const printerIdx = db.printers.findIndex((p: any) => p.id === printerId);
    if (printerIdx !== -1) {
      db.printers[printerIdx].status = `Занят (заказ №${newOrder.number})`;
      newOrder.status = 'Печатается';
      newOrder.history.push({
        id: `log-${Date.now()}-2`,
        event: 'Отправлено на печать',
        doneBy: responsible,
        when: new Date().toLocaleString('ru-RU')
      });
    }
  }

  writeDB(db);
  res.json(newOrder);
});

// 5. API: Change Order Status
app.put('/api/orders/:id/status', (req, res) => {
  const { id } = req.params;
  const { status, eventName } = req.body;

  const db = readDB();
  const orderIdx = db.orders.findIndex((o: any) => o.id === id);
  if (orderIdx === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = db.orders[orderIdx];
  const responsible = db.profileSettings?.name || 'Admin';

  order.status = status;
  
  // Create event log
  const newLog: OrderEventLog = {
    id: `log-${Date.now()}`,
    event: eventName || `Статус изменен на: ${status}`,
    doneBy: responsible,
    when: new Date().toLocaleString('ru-RU')
  };
  order.history.push(newLog);

  // Synchronize printer status
  if (status === 'Модель отправлена заказчику' || status === 'Отменен' || status === 'Модель обработана') {
    if (order.printerId) {
      const printerIdx = db.printers.findIndex((p: any) => p.id === order.printerId);
      if (printerIdx !== -1) {
        db.printers[printerIdx].status = 'Свободен';
      }
    }
  } else if (status === 'Печатается') {
    if (order.printerId) {
      const printerIdx = db.printers.findIndex((p: any) => p.id === order.printerId);
      if (printerIdx !== -1) {
        db.printers[printerIdx].status = `Занят (заказ №${order.number})`;
      }
    }
  }

  writeDB(db);
  res.json(order);
});

// 6. API: Printer CRUD
app.post('/api/printers', (req, res) => {
  const db = readDB();
  const { name, currentPlasticId, param1, param2, param3, param4 } = req.body;
  
  const plastic = db.plastics.find((p: any) => p.id === currentPlasticId);

  const newPrinter: Printer = {
    id: `printer-${Date.now()}`,
    name: name || 'Новый принтер',
    currentPlasticId: currentPlasticId || null,
    currentPlasticName: plastic ? `${plastic.type} - ${plastic.color}` : 'Нет',
    status: 'Свободен',
    createdDate: new Date().toLocaleString('ru-RU'),
    param1: param1 || 'PEI текстурный',
    param2: param2 || '0.4 мм',
    param3: param3 || 'Автокалибровка',
    param4: param4 || 'Камера включена'
  };

  db.printers.push(newPrinter);
  writeDB(db);
  res.json(newPrinter);
});

app.put('/api/printers/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const idx = db.printers.findIndex((p: any) => p.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Printer not found' });

  const plastic = db.plastics.find((p: any) => p.id === req.body.currentPlasticId);

  db.printers[idx] = {
    ...db.printers[idx],
    ...req.body,
    currentPlasticName: plastic ? `${plastic.type} - ${plastic.color}` : 'Нет'
  };

  writeDB(db);
  res.json(db.printers[idx]);
});

app.delete('/api/printers/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.printers = db.printers.filter((p: any) => p.id !== id);
  writeDB(db);
  res.json({ success: true });
});

// 7. API: Plastic CRUD
app.post('/api/plastics', (req, res) => {
  const db = readDB();
  const { type, color, remaining, param1, param2, param3, costPerGram } = req.body;

  const newPlastic: Plastic = {
    id: `plastic-${Date.now()}`,
    type: type || 'PLA',
    color: color || 'Белый',
    remaining: Number(remaining) || 100,
    createdDate: new Date().toLocaleString('ru-RU'),
    param1: param1 || 'Заводской',
    param2: param2 || '1.75 мм',
    param3: param3 || '200 °C',
    costPerGram: Number(costPerGram) || 0.05
  };

  db.plastics.push(newPlastic);
  writeDB(db);
  res.json(newPlastic);
});

app.put('/api/plastics/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const idx = db.plastics.findIndex((p: any) => p.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Plastic not found' });

  db.plastics[idx] = {
    ...db.plastics[idx],
    ...req.body,
    remaining: Number(req.body.remaining),
    costPerGram: Number(req.body.costPerGram)
  };

  writeDB(db);
  res.json(db.plastics[idx]);
});

app.delete('/api/plastics/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.plastics = db.plastics.filter((p: any) => p.id !== id);
  writeDB(db);
  res.json({ success: true });
});

// 8. API: User CRUD
app.post('/api/users', (req, res) => {
  const db = readDB();
  const { name, email, login, permissions } = req.body;

  const newUser: User = {
    id: `user-${Date.now()}`,
    name: name || 'Новый пользователь',
    email: email || '',
    login: login || '',
    lastOnline: '--',
    createdDate: new Date().toLocaleString('ru-RU'),
    permissions: permissions || [
      { "right": "Активные заказы", "forbidden": false, "readOnly": true, "fullAccess": false },
      { "right": "История заказов", "forbidden": false, "readOnly": true, "fullAccess": false },
      { "right": "Принтеры", "forbidden": true, "readOnly": false, "fullAccess": false },
      { "right": "Пластики", "forbidden": true, "readOnly": false, "fullAccess": false },
      { "right": "Пользователи", "forbidden": true, "readOnly": false, "fullAccess": false },
      { "right": "Настройки компании", "forbidden": true, "readOnly": false, "fullAccess": false }
    ]
  };

  db.users.push(newUser);
  writeDB(db);
  res.json(newUser);
});

app.put('/api/users/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const idx = db.users.findIndex((u: any) => u.id === id);
  if (idx === -1) return res.status(404).json({ error: 'User not found' });

  db.users[idx] = {
    ...db.users[idx],
    ...req.body
  };

  writeDB(db);
  res.json(db.users[idx]);
});

app.delete('/api/users/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.users = db.users.filter((u: any) => u.id !== id);
  writeDB(db);
  res.json({ success: true });
});

// 9. API: Settings update
app.put('/api/settings/company', (req, res) => {
  const db = readDB();
  db.companySettings = {
    ...db.companySettings,
    ...req.body
  };
  writeDB(db);
  res.json(db.companySettings);
});

app.put('/api/settings/profile', (req, res) => {
  const db = readDB();
  db.profileSettings = {
    ...db.profileSettings,
    ...req.body
  };
  // Also sync the main user record in list
  const adminUserIdx = db.users.findIndex((u: any) => u.login === 'admin');
  if (adminUserIdx !== -1) {
    db.users[adminUserIdx].name = req.body.name;
    db.users[adminUserIdx].email = req.body.email;
  }
  writeDB(db);
  res.json(db.profileSettings);
});


// Boot Vite server / Static serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
