export const INDUSTRIAL_ZONES = [
  'Pune Chakan MIDC',
  'Talegaon Industrial Area',
  'Pimpri',
  'Nashik',
  'Mumbai Bhiwandi',
  'Satara',
  'Ranjangaon MIDC',
  'Bhosari MIDC',
  'Kolhapur',
];

export const ZONE_CORRIDOR_MAP = {
  'pune chakan midc': 'Pune North Industrial Belt',
  'talegaon industrial area': 'Pune North Industrial Belt',
  'pimpri': 'Pune North Industrial Belt',
  'bhosari midc': 'Pune North Industrial Belt',
  'mumbai bhiwandi': 'Mumbai–Nashik NH160 Corridor',
  'nashik': 'Mumbai–Nashik NH160 Corridor',
  'thane': 'Mumbai–Nashik NH160 Corridor',
  'taloja midc': 'Mumbai–Nashik NH160 Corridor',
  'satara': 'South MH NH48 Corridor',
  'kolhapur': 'South MH NH48 Corridor',
  'shirwal': 'South MH NH48 Corridor',
  'ranjangaon midc': 'Pune East Corridor',
};

export const INITIAL_ORDERS = [
  {
    id: 'ORD-101',
    clientName: 'Bharat Precision Gears',
    destinationZone: 'Pune Chakan MIDC',
    weightKg: 1850,
    priority: 'Urgent',
    deadlineHours: 4,
  },
  {
    id: 'ORD-102',
    clientName: 'Sahyadri Auto Stampings',
    destinationZone: 'Talegaon Industrial Area',
    weightKg: 1650,
    priority: 'Standard',
    deadlineHours: 10,
  },
  {
    id: 'ORD-103',
    clientName: 'Apex Hydraulics Pvt Ltd',
    destinationZone: 'Pimpri',
    weightKg: 1250,
    priority: 'Urgent',
    deadlineHours: 5,
  },
  {
    id: 'ORD-104',
    clientName: 'Western Agro Machinery',
    destinationZone: 'Nashik',
    weightKg: 2100,
    priority: 'Standard',
    deadlineHours: 12,
  },
  {
    id: 'ORD-105',
    clientName: 'Konkan Steel & Alloys',
    destinationZone: 'Mumbai Bhiwandi',
    weightKg: 4800,
    priority: 'Standard',
    deadlineHours: 14,
  },
  {
    id: 'ORD-106',
    clientName: 'Deccan Polymer Moulds',
    destinationZone: 'Satara',
    weightKg: 2200,
    priority: 'Flexible',
    deadlineHours: 24,
  },
];

export const INITIAL_VEHICLES = [
  {
    id: 'TRK-01',
    name: 'Mini Tempo',
    maxCapacityKg: 1500,
    fuelCostPerKm: 22,
    status: 'Available',
  },
  {
    id: 'TRK-02',
    name: 'Medium Truck',
    maxCapacityKg: 4000,
    fuelCostPerKm: 36,
    status: 'Available',
  },
  {
    id: 'TRK-03',
    name: 'Heavy Container',
    maxCapacityKg: 8000,
    fuelCostPerKm: 54,
    status: 'Available',
  },
];
