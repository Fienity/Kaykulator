// Integrate CostCraftDatabase into CostCraft app
// This replaces hardcoded array with persistent IndexedDB storage

class CostCraft {
    constructor() {
        this.db = new window.CostCraftDatabase();
        this.materials = [];
        this.hppCalculation = null;
        this.priceCalculation = null;
        this.currentTab = 'materials';
        this.editingMaterial = null;
        this.isDarkTheme = false;
        this.initialized = false;
        this.init();
    }

    async init() {
        if (!this.initialized) {
            await this.db.init();
            this.materials = await this.db.getMaterials();
            // If empty, seed sample data
            if (this.materials.length === 0) {
                const sample = [
                    {name: "All-Purpose Flour", weight_kg: 25, unit_price: 2.50},
                    {name: "Sugar (White)", weight_kg: 5, unit_price: 1.20},
                    {name: "Butter (Unsalted)", weight_kg: 10, unit_price: 8.50},
                    {name: "Eggs (Dozen)", weight_kg: 2.4, unit_price: 3.00},
                    {name: "Vanilla Extract", weight_kg: 0.5, unit_price: 12.00}
                ];
                for (const m of sample) await this.db.createMaterial(m);
                this.materials = await this.db.getMaterials();
            }
            await this.initializeEventListeners();
            await this.updateMaterialsDisplay();
            await this.updateSummaryCards();
            this.initialized = true;
        }

        this.isDarkTheme = await this.db.getSetting('theme') === 'dark' || window.matchMedia('(prefers-color-scheme: dark)').matches;
        this.updateThemeIcon();
    }

    async initializeEventListeners() {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', async (e) => {
                const tab = e.currentTarget.getAttribute('data-tab');
                await this.switchTab(tab);
            });
        });
        document.getElementById('themeToggle').addEventListener('click', async () => {
            await this.toggleTheme();
        });
        document.getElementById('searchToggle').addEventListener('click', () => {
            this.toggleSearch();
        });
        document.getElementById('materialSearch').addEventListener('input', async (e) => {
            await this.searchMaterials(e.target.value);
        });
        document.getElementById('addMaterialFab').addEventListener('click', () => {
            this.openMaterialModal();
        });
        document.getElementById('closeModal').addEventListener('click', () => {
            this.closeMaterialModal();
        });
        document.getElementById('cancelModal').addEventListener('click', () => {
            this.closeMaterialModal();
        });
        document.getElementById('materialForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveMaterial();
        });
        document.getElementById('clearHPP').addEventListener('click', async () => {
            await this.clearHPPCalculation();
        });
        document.getElementById('saveHPP').addEventListener('click', async () => {
            await this.saveHPPCalculation();
        });
        ['laborCost', 'packagingCost', 'utilityCost'].forEach(id => {
            document.getElementById(id).addEventListener('input', async () => {
                await this.calculateHPP();
            });
        });
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                await this.switchPricingMode(e.target.getAttribute('data-mode'));
            });
        });
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                document.getElementById('percentage').value = e.target.getAttribute('data-value');
                await this.calculatePrice();
            });
        });
        document.getElementById('calcHPP').addEventListener('input', async () => {
            await this.calculatePrice();
        });
        document.getElementById('percentage').addEventListener('input', async () => {
            await this.calculatePrice();
        });
        document.getElementById('taxRate').addEventListener('input', async () => {
            await this.calculatePrice();
        });
        document.getElementById('importHPP').addEventListener('click', async () => {
            await this.importLastHPP();
        });
        document.getElementById('saveCalculation').addEventListener('click', async () => {
            await this.saveCalculation();
        });
        document.getElementById('shareCalculation').addEventListener('click', async () => {
            await this.shareCalculation();
        });
        document.getElementById('materialModal').addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                this.closeMaterialModal();
            }
        });
    }

    async switchTab(tab) {
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tab}-tab`).classList.add('active');
        this.currentTab = tab;
        if (tab === 'hpp') {
            await this.initializeHPPTab();
        }
    }

    async toggleTheme() {
        this.isDarkTheme = !this.isDarkTheme;
        document.documentElement.setAttribute('data-theme', this.isDarkTheme ? 'dark' : 'light');
        await this.db.updateSetting('theme', this.isDarkTheme ? 'dark' : 'light');
        this.updateThemeIcon();
    }

    updateThemeIcon() {
        const icon = document.querySelector('#themeToggle i');
        icon.className = this.isDarkTheme ? 'fas fa-sun' : 'fas fa-moon';
    }

    toggleSearch() {
        const searchContainer = document.getElementById('searchContainer');
        const searchInput = document.getElementById('materialSearch');
        searchContainer.classList.toggle('active');
        if (searchContainer.classList.contains('active')) {
            searchInput.focus();
        } else {
            searchInput.value = '';
            this.updateMaterialsDisplay();
        }
    }

    async searchMaterials(query) {
        if (!query.trim()) {
            this.materials = await this.db.getMaterials();
            await this.updateMaterialsDisplay();
            return;
        }
        this.materials = await this.db.searchMaterials(query);
        await this.updateMaterialsDisplay();
    }

    async updateSummaryCards() {
        const stats = await this.db.getStatistics();
        document.getElementById('totalMaterials').textContent = stats.totalMaterials;
        document.getElementById('totalValue').textContent = this.formatCurrency(stats.totalValue);
        document.getElementById('lowStockCount').textContent = stats.lowStockCount;
    }

    async updateMaterialsDisplay() {
        const materialsContainer = document.getElementById('materialsList');
        const materials = this.materials;
        materialsContainer.innerHTML = '';
        if (materials.length === 0) {
            materialsContainer.innerHTML = `<div class="card"><div class="card__body" style="text-align: center; padding: 2rem;"><i class="fas fa-box-open" style="font-size: 3rem; color: var(--color-text-secondary); margin-bottom: 1rem;"></i><p style="color: var(--color-text-secondary);">No materials found</p><button class='btn btn--primary' id='emptyAddMaterial'>Add Material</button></div></div>`;
            document.getElementById('emptyAddMaterial').addEventListener('click', () => this.openMaterialModal());
            return;
        }
        for (const material of materials) {
            const div = this.createMaterialElement(material);
            materialsContainer.appendChild(div);
        }
    }

    createMaterialElement(material) {
        const div = document.createElement('div');
        div.className = 'material-item';
        div.innerHTML = `<div class="material-content"><div class="material-header"><h4 class="material-name">${material.name}</h4><span class="material-value">${this.formatCurrency(material.total_value)}</span></div><div class="material-details"><span class="material-info">${material.weight_kg}kg • ${this.formatCurrency(material.unit_price)}/kg</span>${material.low_stock ? '<span class="low-stock-badge">Low Stock</span>' : ''}</div></div><div class="material-actions"><button class="delete-btn" aria-label="Delete ${material.name}"><i class="fas fa-trash"></i></button></div>`;
        div.querySelector('.material-content').addEventListener('click', () => this.editMaterial(material));
        div.querySelector('.delete-btn').addEventListener('click', async () => {
            await this.deleteMaterial(material.id);
        });
        return div;
    }

    openMaterialModal(material = null) {
        this.editingMaterial = material;
        const modal = document.getElementById('materialModal');
        const title = document.getElementById('modalTitle');
        const form = document.getElementById('materialForm');
        if (material) {
            title.textContent = 'Edit Material';
            document.getElementById('materialName').value = material.name;
            document.getElementById('materialWeight').value = material.weight_kg;
            document.getElementById('materialPrice').value = material.unit_price;
        } else {
            title.textContent = 'Add Material';
            form.reset();
        }
        modal.classList.add('active');
        document.getElementById('materialName').focus();
    }

    closeMaterialModal() {
        document.getElementById('materialModal').classList.remove('active');
        this.editingMaterial = null;
    }

    editMaterial(material) {
        this.openMaterialModal(material);
    }

    async saveMaterial() {
        const name = document.getElementById('materialName').value.trim();
        const weight = parseFloat(document.getElementById('materialWeight').value);
        const price = parseFloat(document.getElementById('materialPrice').value);
        if (!name || !weight || !price) {
            this.showToast('Isi semua data!', 'error');
            return;
        }
        if (this.editingMaterial) {
            await this.db.updateMaterial(this.editingMaterial.id, { name, weight_kg: weight, unit_price: price });
            this.showToast('Material updated successfully');
        } else {
            await this.db.createMaterial({ name, weight_kg: weight, unit_price: price });
            this.showToast('Material added successfully');
        }
        this.materials = await this.db.getMaterials();
        await this.updateMaterialsDisplay();
        await this.updateSummaryCards();
        this.closeMaterialModal();
    }

    async deleteMaterial(materialId) {
        await this.db.deleteMaterial(materialId);
        this.materials = await this.db.getMaterials();
        await this.updateMaterialsDisplay();
        await this.updateSummaryCards();
        this.showToast('Material deleted successfully');
    }

    async initializeHPPTab() {
        await this.updateMaterialSelector();
        await this.calculateHPP();
    }

    async updateMaterialSelector() {
        const selector = document.getElementById('materialSelector');
        selector.innerHTML = '';
        for (const material of this.materials) {
            const div = document.createElement('div');
            div.className = 'material-checkbox';
            div.innerHTML = `<input type="checkbox" id="material-${material.id}" value="${material.id}"><div class="material-checkbox-content"><label for="material-${material.id}">${material.name}</label><span>${this.formatCurrency(material.unit_price)}/kg</span></div>`;
            div.querySelector('input').addEventListener('change', async () => {
                await this.calculateHPP();
            });
            selector.appendChild(div);
        }
    }

    async calculateHPP() {
        const selectedMaterials = this.getSelectedMaterials();
        const laborCost = parseFloat(document.getElementById('laborCost').value) || 0;
        const packagingCost = parseFloat(document.getElementById('packagingCost').value) || 0;
        const utilityCost = parseFloat(document.getElementById('utilityCost').value) || 0;
        const materialsCost = selectedMaterials.reduce((sum, material) => sum + (material.unit_price * 0.1), 0); // 0.1kg/sample
        const totalHPP = materialsCost + laborCost + packagingCost + utilityCost;
        document.getElementById('materialsSubtotal').textContent = this.formatCurrency(materialsCost);
        document.getElementById('hppMaterialsCost').textContent = this.formatCurrency(materialsCost);
        document.getElementById('hppLaborCost').textContent = this.formatCurrency(laborCost);
        document.getElementById('hppPackagingCost').textContent = this.formatCurrency(packagingCost);
        document.getElementById('hppUtilityCost').textContent = this.formatCurrency(utilityCost);
        document.getElementById('totalHPP').textContent = this.formatCurrency(totalHPP);
        this.hppCalculation = { materials_cost: materialsCost, labor_cost: laborCost, packaging_cost: packagingCost, utility_cost: utilityCost, total_hpp: totalHPP, selected_materials: selectedMaterials };
    }

    getSelectedMaterials() {
        const checkboxes = document.querySelectorAll('#materialSelector input[type="checkbox"]:checked');
        return Array.from(checkboxes).map(checkbox => {
            const materialId = parseInt(checkbox.value);
            return this.materials.find(m => m.id === materialId);
        }).filter(Boolean);
    }

    async clearHPPCalculation() {
        document.querySelectorAll('#materialSelector input[type="checkbox"]').forEach(cb => { cb.checked = false; });
        document.getElementById('laborCost').value = '';
        document.getElementById('packagingCost').value = '';
        document.getElementById('utilityCost').value = '';
        await this.calculateHPP();
        this.showToast('HPP calculation cleared');
    }

    async saveHPPCalculation() {
        if (!this.hppCalculation || this.hppCalculation.total_hpp === 0) {
            this.showToast('No HPP calculation to save', 'error');
            return;
        }
        await this.db.saveHPPCalculation(this.hppCalculation);
        this.showToast('HPP calculation saved successfully');
    }

    async switchPricingMode(mode) {
        document.querySelectorAll('.mode-btn').forEach(btn => { btn.classList.remove('active'); });
        document.querySelector(`[data-mode="${mode}"]`).classList.add('active');
        const title = document.getElementById('pricingModeTitle');
        const label = document.getElementById('percentageLabel');
        if (mode === 'margin') {
            title.textContent = 'Margin Settings';
            label.textContent = 'Margin Percentage';
        } else {
            title.textContent = 'Markup Settings';
            label.textContent = 'Markup Percentage';
        }
        await this.calculatePrice();
    }

    async calculatePrice() {
        const hpp = parseFloat(document.getElementById('calcHPP').value) || 0;
        const percentage = parseFloat(document.getElementById('percentage').value) || 0;
        const taxRate = parseFloat(document.getElementById('taxRate').value) || 0;
        const mode = document.querySelector('.mode-btn.active').getAttribute('data-mode');
        if (hpp === 0) {
            this.clearPriceResults();
            return;
        }
        let sellingPrice;
        if (mode === 'margin') {
            sellingPrice = hpp / (1 - percentage / 100);
        } else {
            sellingPrice = hpp * (1 + percentage / 100);
        }
        const finalPrice = sellingPrice * (1 + taxRate / 100);
        const profit = finalPrice - hpp;
        const profitPercentage = (finalPrice === 0) ? 0 : (profit / finalPrice) * 100;
        document.getElementById('sellingPrice').textContent = this.formatCurrency(finalPrice);
        document.getElementById('profitAmount').textContent = this.formatCurrency(profit);
        const profitElement = document.getElementById('profitPercentage');
        profitElement.textContent = `${profitPercentage.toFixed(1)}%`;
        profitElement.className = 'result-value profit-percentage';
        if (profitPercentage < 20) {
            profitElement.classList.add('negative');
        } else if (profitPercentage < 40) {
            profitElement.classList.add('low');
        }
        this.priceCalculation = { hpp, mode, percentage, tax_rate: taxRate, selling_price: finalPrice, profit, profit_percentage: profitPercentage };
    }

    clearPriceResults() {
        document.getElementById('sellingPrice').textContent = '$0.00';
        document.getElementById('profitAmount').textContent = '$0.00';
        document.getElementById('profitPercentage').textContent = '0%';
        this.priceCalculation = null;
    }

    async importLastHPP() {
        const lastHPP = await this.db.getLatestHPP();
        if (lastHPP && lastHPP.total_hpp > 0) {
            document.getElementById('calcHPP').value = lastHPP.total_hpp.toFixed(2);
            await this.calculatePrice();
            this.showToast('HPP imported successfully');
        } else {
            this.showToast('No HPP calculation found', 'error');
        }
    }

    async saveCalculation() {
        if (!this.priceCalculation) {
            this.showToast('No calculation to save', 'error');
            return;
        }
        await this.db.savePriceCalculation(this.priceCalculation);
        this.showToast('Calculation saved successfully');
    }

    async shareCalculation() {
        if (!this.priceCalculation) {
            this.showToast('No calculation to share', 'error');
            return;
        }
        const shareData = { title: 'CostCraft Price Calculation', text: `HPP: ${this.formatCurrency(this.priceCalculation.hpp)}\nSelling Price: ${this.formatCurrency(this.priceCalculation.selling_price)}\nProfit: ${this.formatCurrency(this.priceCalculation.profit)} (${this.priceCalculation.profit_percentage.toFixed(1)}%)` };
        if (navigator.share) {
            navigator.share(shareData).catch(() => { this.fallbackShare(shareData.text); });
        } else {
            this.fallbackShare(shareData.text);
        }
    }

    fallbackShare(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => { this.showToast('Calculation copied to clipboard'); }).catch(() => { this.showToast('Unable to copy calculation', 'error'); });
        } else {
            this.showToast('Sharing not supported on this device', 'error');
        }
    }
    formatCurrency(amount) { return `$${amount.toFixed(2)}`; }
    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const icon = toast.querySelector('.toast-icon');
        const messageElement = toast.querySelector('.toast-message');
        messageElement.textContent = message;
        if (type === 'error') {
            icon.className = 'toast-icon fas fa-exclamation-circle';
            toast.style.background = 'var(--color-error)';
        } else {
            icon.className = 'toast-icon fas fa-check-circle';
            toast.style.background = 'var(--color-success)';
        }
        toast.classList.add('show');
        setTimeout(() => { toast.classList.remove('show'); }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => { window.costCraftApp = new CostCraft(); });
