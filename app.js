class CostCraft {
    constructor() {
        this.materials = [];
        this.hppCalculation = null;
        this.priceCalculation = null;
        this.currentTab = 'materials';
        this.editingMaterial = null;
        this.isDarkTheme = false;
        
        this.init();
    }

    init() {
        this.loadSampleData();
        this.initializeEventListeners();
        this.updateMaterialsDisplay();
        this.updateSummaryCards();
        
        // Set initial theme
        this.isDarkTheme = window.matchMedia('(prefers-color-scheme: dark)').matches;
        this.updateThemeIcon();
    }

    loadSampleData() {
        this.materials = [
            {
                id: 1,
                name: "All-Purpose Flour",
                weight_kg: 25,
                unit_price: 2.50,
                total_value: 62.50,
                low_stock: false,
                updated_at: "2024-10-15"
            },
            {
                id: 2,
                name: "Sugar (White)",
                weight_kg: 5,
                unit_price: 1.20,
                total_value: 6.00,
                low_stock: true,
                updated_at: "2024-10-14"
            },
            {
                id: 3,
                name: "Butter (Unsalted)",
                weight_kg: 10,
                unit_price: 8.50,
                total_value: 85.00,
                low_stock: false,
                updated_at: "2024-10-15"
            },
            {
                id: 4,
                name: "Eggs (Dozen)",
                weight_kg: 2.4,
                unit_price: 3.00,
                total_value: 7.20,
                low_stock: false,
                updated_at: "2024-10-15"
            },
            {
                id: 5,
                name: "Vanilla Extract",
                weight_kg: 0.5,
                unit_price: 12.00,
                total_value: 6.00,
                low_stock: true,
                updated_at: "2024-10-13"
            }
        ];
    }

    initializeEventListeners() {
        // Bottom navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const tab = e.currentTarget.getAttribute('data-tab');
                this.switchTab(tab);
            });
        });

        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Search functionality
        document.getElementById('searchToggle').addEventListener('click', () => {
            this.toggleSearch();
        });

        document.getElementById('materialSearch').addEventListener('input', (e) => {
            this.searchMaterials(e.target.value);
        });

        // FAB for adding materials
        document.getElementById('addMaterialFab').addEventListener('click', () => {
            this.openMaterialModal();
        });

        // Material modal
        document.getElementById('closeModal').addEventListener('click', () => {
            this.closeMaterialModal();
        });

        document.getElementById('cancelModal').addEventListener('click', () => {
            this.closeMaterialModal();
        });

        document.getElementById('materialForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveMaterial();
        });

        // HPP Calculator
        document.getElementById('clearHPP').addEventListener('click', () => {
            this.clearHPPCalculation();
        });

        document.getElementById('saveHPP').addEventListener('click', () => {
            this.saveHPPCalculation();
        });

        // Overhead cost inputs
        ['laborCost', 'packagingCost', 'utilityCost'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => {
                this.calculateHPP();
            });
        });

        // Price Calculator
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchPricingMode(e.target.getAttribute('data-mode'));
            });
        });

        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.getElementById('percentage').value = e.target.getAttribute('data-value');
                this.calculatePrice();
            });
        });

        document.getElementById('calcHPP').addEventListener('input', () => {
            this.calculatePrice();
        });

        document.getElementById('percentage').addEventListener('input', () => {
            this.calculatePrice();
        });

        document.getElementById('taxRate').addEventListener('input', () => {
            this.calculatePrice();
        });

        document.getElementById('importHPP').addEventListener('click', () => {
            this.importLastHPP();
        });

        document.getElementById('saveCalculation').addEventListener('click', () => {
            this.saveCalculation();
        });

        document.getElementById('shareCalculation').addEventListener('click', () => {
            this.shareCalculation();
        });

        // Close modal when clicking outside
        document.getElementById('materialModal').addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay')) {
                this.closeMaterialModal();
            }
        });
    }

    switchTab(tab) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

        // Update content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tab}-tab`).classList.add('active');

        this.currentTab = tab;

        // Initialize tab-specific content
        if (tab === 'hpp') {
            this.initializeHPPTab();
        }
    }

    toggleTheme() {
        this.isDarkTheme = !this.isDarkTheme;
        document.documentElement.setAttribute('data-theme', this.isDarkTheme ? 'dark' : 'light');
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

    searchMaterials(query) {
        if (!query.trim()) {
            this.updateMaterialsDisplay();
            return;
        }

        const filteredMaterials = this.materials.filter(material => 
            material.name.toLowerCase().includes(query.toLowerCase())
        );
        this.updateMaterialsDisplay(filteredMaterials);
    }

    updateSummaryCards() {
        const totalMaterials = this.materials.length;
        const totalValue = this.materials.reduce((sum, material) => sum + material.total_value, 0);
        const lowStockCount = this.materials.filter(material => material.low_stock).length;

        document.getElementById('totalMaterials').textContent = totalMaterials;
        document.getElementById('totalValue').textContent = this.formatCurrency(totalValue);
        document.getElementById('lowStockCount').textContent = lowStockCount;
    }

    updateMaterialsDisplay(materialsToShow = null) {
        const materialsContainer = document.getElementById('materialsList');
        const materials = materialsToShow || this.materials;
        
        materialsContainer.innerHTML = '';

        if (materials.length === 0) {
            materialsContainer.innerHTML = `
                <div class="card">
                    <div class="card__body" style="text-align: center; padding: 2rem;">
                        <i class="fas fa-box-open" style="font-size: 3rem; color: var(--color-text-secondary); margin-bottom: 1rem;"></i>
                        <p style="color: var(--color-text-secondary);">No materials found</p>
                    </div>
                </div>
            `;
            return;
        }

        materials.forEach(material => {
            const materialElement = this.createMaterialElement(material);
            materialsContainer.appendChild(materialElement);
        });
    }

    createMaterialElement(material) {
        const div = document.createElement('div');
        div.className = 'material-item';
        div.innerHTML = `
            <div class="material-content">
                <div class="material-header">
                    <h4 class="material-name">${material.name}</h4>
                    <span class="material-value">${this.formatCurrency(material.total_value)}</span>
                </div>
                <div class="material-details">
                    <span class="material-info">${material.weight_kg}kg • ${this.formatCurrency(material.unit_price)}/kg</span>
                    ${material.low_stock ? '<span class="low-stock-badge">Low Stock</span>' : ''}
                </div>
            </div>
            <div class="material-actions">
                <button class="delete-btn" aria-label="Delete ${material.name}">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;

        // Add click handler for editing
        div.querySelector('.material-content').addEventListener('click', () => {
            this.editMaterial(material);
        });

        // Add swipe functionality
        this.addSwipeGesture(div, material);

        // Add delete functionality
        div.querySelector('.delete-btn').addEventListener('click', () => {
            this.deleteMaterial(material.id);
        });

        return div;
    }

    addSwipeGesture(element, material) {
        let startX = 0;
        let currentX = 0;
        let isMoving = false;

        element.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            isMoving = true;
        });

        element.addEventListener('touchmove', (e) => {
            if (!isMoving) return;
            currentX = e.touches[0].clientX;
            const diffX = startX - currentX;
            
            if (diffX > 50) {
                element.classList.add('swiped');
            } else {
                element.classList.remove('swiped');
            }
        });

        element.addEventListener('touchend', () => {
            isMoving = false;
        });

        // Click outside to close swipe
        document.addEventListener('click', (e) => {
            if (!element.contains(e.target)) {
                element.classList.remove('swiped');
            }
        });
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

    saveMaterial() {
        const name = document.getElementById('materialName').value.trim();
        const weight = parseFloat(document.getElementById('materialWeight').value);
        const price = parseFloat(document.getElementById('materialPrice').value);

        if (!name || !weight || !price) {
            this.showToast('Please fill in all fields', 'error');
            return;
        }

        if (this.editingMaterial) {
            // Update existing material
            const material = this.materials.find(m => m.id === this.editingMaterial.id);
            material.name = name;
            material.weight_kg = weight;
            material.unit_price = price;
            material.total_value = weight * price;
            material.updated_at = new Date().toISOString().split('T')[0];
            
            this.showToast('Material updated successfully');
        } else {
            // Add new material
            const newMaterial = {
                id: Math.max(...this.materials.map(m => m.id), 0) + 1,
                name,
                weight_kg: weight,
                unit_price: price,
                total_value: weight * price,
                low_stock: weight < 10, // Simple low stock logic
                updated_at: new Date().toISOString().split('T')[0]
            };
            
            this.materials.push(newMaterial);
            this.showToast('Material added successfully');
        }

        this.updateMaterialsDisplay();
        this.updateSummaryCards();
        this.closeMaterialModal();
    }

    deleteMaterial(materialId) {
        const materialIndex = this.materials.findIndex(m => m.id === materialId);
        if (materialIndex > -1) {
            const materialName = this.materials[materialIndex].name;
            this.materials.splice(materialIndex, 1);
            this.updateMaterialsDisplay();
            this.updateSummaryCards();
            this.showToast(`${materialName} deleted successfully`);
        }
    }

    // HPP Calculator Methods
    initializeHPPTab() {
        this.updateMaterialSelector();
        this.calculateHPP();
    }

    updateMaterialSelector() {
        const selector = document.getElementById('materialSelector');
        selector.innerHTML = '';

        this.materials.forEach(material => {
            const div = document.createElement('div');
            div.className = 'material-checkbox';
            div.innerHTML = `
                <input type="checkbox" id="material-${material.id}" value="${material.id}">
                <div class="material-checkbox-content">
                    <label for="material-${material.id}">${material.name}</label>
                    <span>${this.formatCurrency(material.unit_price)}/kg</span>
                </div>
            `;
            
            div.querySelector('input').addEventListener('change', () => {
                this.calculateHPP();
            });
            
            selector.appendChild(div);
        });
    }

    calculateHPP() {
        const selectedMaterials = this.getSelectedMaterials();
        const laborCost = parseFloat(document.getElementById('laborCost').value) || 0;
        const packagingCost = parseFloat(document.getElementById('packagingCost').value) || 0;
        const utilityCost = parseFloat(document.getElementById('utilityCost').value) || 0;

        const materialsCost = selectedMaterials.reduce((sum, material) => {
            return sum + (material.unit_price * 0.1); // Assuming 0.1kg usage per material
        }, 0);

        const totalHPP = materialsCost + laborCost + packagingCost + utilityCost;

        // Update display
        document.getElementById('materialsSubtotal').textContent = this.formatCurrency(materialsCost);
        document.getElementById('hppMaterialsCost').textContent = this.formatCurrency(materialsCost);
        document.getElementById('hppLaborCost').textContent = this.formatCurrency(laborCost);
        document.getElementById('hppPackagingCost').textContent = this.formatCurrency(packagingCost);
        document.getElementById('hppUtilityCost').textContent = this.formatCurrency(utilityCost);
        document.getElementById('totalHPP').textContent = this.formatCurrency(totalHPP);

        this.hppCalculation = {
            materials_cost: materialsCost,
            labor_cost: laborCost,
            packaging_cost: packagingCost,
            utility_cost: utilityCost,
            total_hpp: totalHPP,
            selected_materials: selectedMaterials
        };
    }

    getSelectedMaterials() {
        const checkboxes = document.querySelectorAll('#materialSelector input[type="checkbox"]:checked');
        return Array.from(checkboxes).map(checkbox => {
            const materialId = parseInt(checkbox.value);
            return this.materials.find(m => m.id === materialId);
        }).filter(Boolean);
    }

    clearHPPCalculation() {
        document.querySelectorAll('#materialSelector input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
        });
        document.getElementById('laborCost').value = '';
        document.getElementById('packagingCost').value = '';
        document.getElementById('utilityCost').value = '';
        this.calculateHPP();
        this.showToast('HPP calculation cleared');
    }

    saveHPPCalculation() {
        if (!this.hppCalculation || this.hppCalculation.total_hpp === 0) {
            this.showToast('No HPP calculation to save', 'error');
            return;
        }

        this.showToast('HPP calculation saved successfully');
    }

    // Price Calculator Methods
    switchPricingMode(mode) {
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.remove('active');
        });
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
        
        this.calculatePrice();
    }

    calculatePrice() {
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
            // Price = HPP / (1 - margin/100)
            sellingPrice = hpp / (1 - percentage / 100);
        } else {
            // Price = HPP * (1 + markup/100)
            sellingPrice = hpp * (1 + percentage / 100);
        }

        // Add tax
        const finalPrice = sellingPrice * (1 + taxRate / 100);
        const profit = finalPrice - hpp;
        const profitPercentage = (profit / finalPrice) * 100;

        // Update display
        document.getElementById('sellingPrice').textContent = this.formatCurrency(finalPrice);
        document.getElementById('profitAmount').textContent = this.formatCurrency(profit);
        
        const profitElement = document.getElementById('profitPercentage');
        profitElement.textContent = `${profitPercentage.toFixed(1)}%`;
        
        // Color code profit percentage
        profitElement.className = 'result-value profit-percentage';
        if (profitPercentage < 20) {
            profitElement.classList.add('negative');
        } else if (profitPercentage < 40) {
            profitElement.classList.add('low');
        }

        this.priceCalculation = {
            hpp,
            mode,
            percentage,
            tax_rate: taxRate,
            selling_price: finalPrice,
            profit,
            profit_percentage: profitPercentage
        };
    }

    clearPriceResults() {
        document.getElementById('sellingPrice').textContent = '$0.00';
        document.getElementById('profitAmount').textContent = '$0.00';
        document.getElementById('profitPercentage').textContent = '0%';
        this.priceCalculation = null;
    }

    importLastHPP() {
        if (this.hppCalculation && this.hppCalculation.total_hpp > 0) {
            document.getElementById('calcHPP').value = this.hppCalculation.total_hpp.toFixed(2);
            this.calculatePrice();
            this.showToast('HPP imported successfully');
        } else {
            this.showToast('No HPP calculation found', 'error');
        }
    }

    saveCalculation() {
        if (!this.priceCalculation) {
            this.showToast('No calculation to save', 'error');
            return;
        }
        this.showToast('Calculation saved successfully');
    }

    shareCalculation() {
        if (!this.priceCalculation) {
            this.showToast('No calculation to share', 'error');
            return;
        }

        const shareData = {
            title: 'CostCraft Price Calculation',
            text: `HPP: ${this.formatCurrency(this.priceCalculation.hpp)}\nSelling Price: ${this.formatCurrency(this.priceCalculation.selling_price)}\nProfit: ${this.formatCurrency(this.priceCalculation.profit)} (${this.priceCalculation.profit_percentage.toFixed(1)}%)`
        };

        if (navigator.share) {
            navigator.share(shareData).catch(() => {
                this.fallbackShare(shareData.text);
            });
        } else {
            this.fallbackShare(shareData.text);
        }
    }

    fallbackShare(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                this.showToast('Calculation copied to clipboard');
            }).catch(() => {
                this.showToast('Unable to copy calculation', 'error');
            });
        } else {
            this.showToast('Sharing not supported on this device', 'error');
        }
    }

    // Utility Methods
    formatCurrency(amount) {
        return `$${amount.toFixed(2)}`;
    }

    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const icon = toast.querySelector('.toast-icon');
        const messageElement = toast.querySelector('.toast-message');
        
        messageElement.textContent = message;
        
        // Set appropriate icon and color
        if (type === 'error') {
            icon.className = 'toast-icon fas fa-exclamation-circle';
            toast.style.background = 'var(--color-error)';
        } else {
            icon.className = 'toast-icon fas fa-check-circle';
            toast.style.background = 'var(--color-success)';
        }
        
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new CostCraft();
});

// Register service worker for PWA capabilities
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
            // Service worker registration failed, but app still works
        });
    });
}

// Add haptic feedback for mobile devices
function hapticFeedback() {
    if (navigator.vibrate) {
        navigator.vibrate(50);
    }
}

// Add haptic feedback to buttons
document.addEventListener('click', (e) => {
    if (e.target.matches('.btn, .nav-item, .fab')) {
        hapticFeedback();
    }
});

// Handle back button on Android
window.addEventListener('beforeunload', (e) => {
    // Only show confirmation if user has unsaved changes
    const app = window.costCraftApp;
    if (app && (app.editingMaterial || app.hppCalculation || app.priceCalculation)) {
        e.preventDefault();
        e.returnValue = '';
    }
});

// Prevent zoom on double tap (iOS Safari)
document.addEventListener('touchend', (e) => {
    if (e.target.matches('input, textarea, select')) {
        return;
    }
    
    let lastTap = 0;
    const now = new Date().getTime();
    const timeSince = now - lastTap;
    
    if (timeSince < 300 && timeSince > 0) {
        e.preventDefault();
    }
    
    lastTap = now;
});

// Handle orientation changes
window.addEventListener('orientationchange', () => {
    // Force a reflow to fix any layout issues
    setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
    }, 100);
});

// Add keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + K for search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const app = window.costCraftApp;
        if (app && app.currentTab === 'materials') {
            app.toggleSearch();
        }
    }
    
    // Escape to close modals
    if (e.key === 'Escape') {
        const modal = document.getElementById('materialModal');
        if (modal.classList.contains('active')) {
            const app = window.costCraftApp;
            if (app) {
                app.closeMaterialModal();
            }
        }
    }
});

// Export app instance for debugging
window.addEventListener('load', () => {
    window.costCraftApp = new CostCraft();
});