// Database abstraction layer for CostCraft
// Uses IndexedDB for browser storage with SQLite-like interface

class CostCraftDatabase {
    constructor() {
        this.dbName = 'CostCraftDB';
        this.version = 1;
        this.db = null;
        this.isReady = false;
    }

    async init() {
        try {
            this.db = await this.openDatabase();
            this.isReady = true;
            console.log('Database initialized successfully');
            return true;
        } catch (error) {
            console.error('Failed to initialize database:', error);
            return false;
        }
    }

    openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => {
                reject(new Error('Failed to open database'));
            };

            request.onsuccess = (event) => {
                resolve(event.target.result);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                // Materials table
                if (!db.objectStoreNames.contains('materials')) {
                    const materialsStore = db.createObjectStore('materials', { keyPath: 'id', autoIncrement: true });
                    materialsStore.createIndex('name', 'name', { unique: false });
                    materialsStore.createIndex('updated_at', 'updated_at', { unique: false });
                }

                // HPP calculations table
                if (!db.objectStoreNames.contains('hpp_calculations')) {
                    const hppStore = db.createObjectStore('hpp_calculations', { keyPath: 'id', autoIncrement: true });
                    hppStore.createIndex('created_at', 'created_at', { unique: false });
                }

                // Price calculations table
                if (!db.objectStoreNames.contains('price_calculations')) {
                    const priceStore = db.createObjectStore('price_calculations', { keyPath: 'id', autoIncrement: true });
                    priceStore.createIndex('created_at', 'created_at', { unique: false });
                }

                // Settings table
                if (!db.objectStoreNames.contains('settings')) {
                    const settingsStore = db.createObjectStore('settings', { keyPath: 'key' });
                }
            };
        });
    }

    // Generic CRUD operations
    async create(tableName, data) {
        if (!this.isReady) throw new Error('Database not ready');

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([tableName], 'readwrite');
            const store = transaction.objectStore(tableName);
            
            // Add timestamps
            data.created_at = new Date().toISOString();
            data.updated_at = new Date().toISOString();
            
            const request = store.add(data);
            
            request.onsuccess = () => {
                resolve({ ...data, id: request.result });
            };
            
            request.onerror = () => {
                reject(new Error(`Failed to create record in ${tableName}`));
            };
        });
    }

    async read(tableName, id = null) {
        if (!this.isReady) throw new Error('Database not ready');

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([tableName], 'readonly');
            const store = transaction.objectStore(tableName);
            
            if (id) {
                const request = store.get(id);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(new Error(`Failed to read record ${id} from ${tableName}`));
            } else {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(new Error(`Failed to read records from ${tableName}`));
            }
        });
    }

    async update(tableName, id, data) {
        if (!this.isReady) throw new Error('Database not ready');

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([tableName], 'readwrite');
            const store = transaction.objectStore(tableName);
            
            // Get existing record first
            const getRequest = store.get(id);
            
            getRequest.onsuccess = () => {
                const existingData = getRequest.result;
                if (!existingData) {
                    reject(new Error(`Record ${id} not found in ${tableName}`));
                    return;
                }
                
                // Merge data and update timestamp
                const updatedData = { 
                    ...existingData, 
                    ...data, 
                    id: id,
                    updated_at: new Date().toISOString() 
                };
                
                const putRequest = store.put(updatedData);
                
                putRequest.onsuccess = () => resolve(updatedData);
                putRequest.onerror = () => reject(new Error(`Failed to update record ${id} in ${tableName}`));
            };
            
            getRequest.onerror = () => reject(new Error(`Failed to get record ${id} from ${tableName}`));
        });
    }

    async delete(tableName, id) {
        if (!this.isReady) throw new Error('Database not ready');

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([tableName], 'readwrite');
            const store = transaction.objectStore(tableName);
            
            const request = store.delete(id);
            
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(new Error(`Failed to delete record ${id} from ${tableName}`));
        });
    }

    // Specific methods for materials
    async createMaterial(material) {
        // Calculate total value
        material.total_value = material.weight_kg * material.unit_price;
        material.low_stock = material.weight_kg < 10; // Simple low stock logic
        
        return await this.create('materials', material);
    }

    async getMaterials() {
        return await this.read('materials');
    }

    async getMaterial(id) {
        return await this.read('materials', id);
    }

    async updateMaterial(id, material) {
        // Recalculate total value if weight or price changed
        if (material.weight_kg !== undefined || material.unit_price !== undefined) {
            const existing = await this.getMaterial(id);
            const weight = material.weight_kg || existing.weight_kg;
            const price = material.unit_price || existing.unit_price;
            
            material.total_value = weight * price;
            material.low_stock = weight < 10;
        }
        
        return await this.update('materials', id, material);
    }

    async deleteMaterial(id) {
        return await this.delete('materials', id);
    }

    // Search materials
    async searchMaterials(query) {
        const materials = await this.getMaterials();
        return materials.filter(material => 
            material.name.toLowerCase().includes(query.toLowerCase())
        );
    }

    // HPP calculations
    async saveHPPCalculation(calculation) {
        return await this.create('hpp_calculations', calculation);
    }

    async getHPPCalculations() {
        return await this.read('hpp_calculations');
    }

    async getLatestHPP() {
        const calculations = await this.getHPPCalculations();
        if (calculations.length === 0) return null;
        
        return calculations.sort((a, b) => 
            new Date(b.created_at) - new Date(a.created_at)
        )[0];
    }

    // Price calculations
    async savePriceCalculation(calculation) {
        return await this.create('price_calculations', calculation);
    }

    async getPriceCalculations() {
        return await this.read('price_calculations');
    }

    // Settings
    async saveSetting(key, value) {
        return await this.create('settings', { key, value });
    }

    async getSetting(key) {
        const setting = await this.read('settings', key);
        return setting ? setting.value : null;
    }

    async updateSetting(key, value) {
        try {
            await this.update('settings', key, { value });
        } catch (error) {
            // If setting doesn't exist, create it
            await this.create('settings', { key, value });
        }
    }

    // Backup and restore
    async exportData() {
        const data = {
            materials: await this.getMaterials(),
            hpp_calculations: await this.getHPPCalculations(),
            price_calculations: await this.getPriceCalculations(),
            exported_at: new Date().toISOString()
        };
        return JSON.stringify(data, null, 2);
    }

    async importData(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            
            // Clear existing data
            await this.clearAllData();
            
            // Import materials
            if (data.materials) {
                for (const material of data.materials) {
                    delete material.id; // Let database assign new ID
                    await this.createMaterial(material);
                }
            }
            
            // Import HPP calculations
            if (data.hpp_calculations) {
                for (const calc of data.hpp_calculations) {
                    delete calc.id;
                    await this.saveHPPCalculation(calc);
                }
            }
            
            // Import price calculations
            if (data.price_calculations) {
                for (const calc of data.price_calculations) {
                    delete calc.id;
                    await this.savePriceCalculation(calc);
                }
            }
            
            return true;
        } catch (error) {
            console.error('Import failed:', error);
            return false;
        }
    }

    async clearAllData() {
        const tables = ['materials', 'hpp_calculations', 'price_calculations'];
        
        for (const table of tables) {
            const transaction = this.db.transaction([table], 'readwrite');
            const store = transaction.objectStore(table);
            await new Promise((resolve, reject) => {
                const request = store.clear();
                request.onsuccess = () => resolve();
                request.onerror = () => reject();
            });
        }
    }

    // Statistics
    async getStatistics() {
        const materials = await this.getMaterials();
        const hppCalculations = await this.getHPPCalculations();
        const priceCalculations = await this.getPriceCalculations();
        
        return {
            totalMaterials: materials.length,
            totalValue: materials.reduce((sum, m) => sum + m.total_value, 0),
            lowStockCount: materials.filter(m => m.low_stock).length,
            totalHPPCalculations: hppCalculations.length,
            totalPriceCalculations: priceCalculations.length,
            averageMaterialPrice: materials.length > 0 ? 
                materials.reduce((sum, m) => sum + m.unit_price, 0) / materials.length : 0
        };
    }
}

// Export for use in main app
window.CostCraftDatabase = CostCraftDatabase;