import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';

const EMPTY_TABLES = {
  roles: [],
  users: [],
  employers: [],
  landlords: [],
  userPreferences: [],
  localities: [],
  localityMetrics: [],
  amenities: [],
  localityAmenities: [],
  properties: [],
  propertyImages: [],
  savedLocalities: [],
  savedProperties: [],
  matchResults: [],
  enquiries: [],
  notifications: [],
  reviews: [],
};

export class FakeDatabase {
  constructor(filePath = env.dbPath) {
    this.filePath = filePath;
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        return { ...structuredClone(EMPTY_TABLES), ...parsed };
      }
    } catch (err) {
      console.warn('[DB] Failed to load existing DB file, initializing empty store:', err.message);
    }
    return structuredClone(EMPTY_TABLES);
  }

  persist() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }

  reset(newData = null) {
    this.data = newData
      ? { ...structuredClone(EMPTY_TABLES), ...structuredClone(newData) }
      : structuredClone(EMPTY_TABLES);
    this.persist();
  }

  table(name) {
    if (!this.data[name]) {
      throw new Error(`Unknown table: ${name}`);
    }
    return this.data[name];
  }

  findAll(tableName, predicate = null) {
    const rows = this.table(tableName);
    return predicate ? rows.filter(predicate) : [...rows];
  }

  findOne(tableName, predicate) {
    return this.table(tableName).find(predicate) || null;
  }

  findById(tableName, id) {
    return this.table(tableName).find((row) => row.id === id) || null;
  }

  insert(tableName, record) {
    const rows = this.table(tableName);
    rows.push(record);
    this.persist();
    return record;
  }

  updateById(tableName, id, updates) {
    const rows = this.table(tableName);
    const idx = rows.findIndex((row) => row.id === id);
    if (idx === -1) return null;
    rows[idx] = { ...rows[idx], ...updates };
    this.persist();
    return rows[idx];
  }

  deleteById(tableName, id) {
    const rows = this.table(tableName);
    const idx = rows.findIndex((row) => row.id === id);
    if (idx === -1) return false;
    rows.splice(idx, 1);
    this.persist();
    return true;
  }

  deleteWhere(tableName, predicate) {
    const rows = this.table(tableName);
    const before = rows.length;
    this.data[tableName] = rows.filter((row) => !predicate(row));
    const removed = before - this.data[tableName].length;
    if (removed > 0) this.persist();
    return removed;
  }
}

export const db = new FakeDatabase();
