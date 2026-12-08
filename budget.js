document.addEventListener('DOMContentLoaded', () => {
    let users = JSON.parse(localStorage.getItem('nexus_users')) || {};
    let currentUser = JSON.parse(localStorage.getItem('nexus_current_user')) || null;
    if (!currentUser) {
        window.location.href = 'index.html';
        return;
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('nexus_current_user');
            window.location.href = 'index.html';
        });
    }

    // Premium Check (admin "smith" always has unlimited access)
    if (!currentUser.isPremium && !currentUser.isAdmin) {
        document.getElementById('locked-overlay').style.display = 'flex';
        return;
    }

    // Initialize data structures if none exist
    if(!currentUser.customCategories) {
        currentUser.customCategories = {
            'Food': { color: '#10B981', icon: 'ri-restaurant-line', class: 'icon-food' },
            'Transport': { color: '#3B82F6', icon: 'ri-car-line', class: 'icon-transport' },
            'Housing': { color: '#F59E0B', icon: 'ri-home-4-line', class: 'icon-housing' },
            'Health': { color: '#EF4444', icon: 'ri-heart-pulse-line', class: 'icon-health' },
            'Shopping': { color: '#A855F7', icon: 'ri-shopping-bag-line', class: 'icon-shopping' },
            'Entertainment': { color: '#EC4899', icon: 'ri-gamepad-line', class: 'icon-entertainment' },
            'Utilities': { color: '#0EA5E9', icon: 'ri-flashlight-line', class: 'icon-utilities' },
            'Other': { color: '#9CA3AF', icon: 'ri-more-line', class: 'icon-other' }
        };
    }
    if(!currentUser.categoryLimits) currentUser.categoryLimits = {};
    if(!currentUser.savingsGoals) currentUser.savingsGoals = [];

    function saveUser() {
        users[currentUser.username] = currentUser;
        localStorage.setItem('nexus_users', JSON.stringify(users));
        localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
    }
    saveUser();

    // Custom Categories
    const catList = document.getElementById('custom-cat-list');
    const newCatInput = document.getElementById('new-category-name');
    const addCatBtn = document.getElementById('add-custom-cat');

    function renderCategories() {
        catList.innerHTML = '';
        const select = document.getElementById('limit-category');
        select.innerHTML = '<option value="" disabled selected>Select Category</option>';
        Object.keys(currentUser.customCategories).forEach(cat => {
            catList.innerHTML += `
                <div style="background: rgba(255,255,255,0.1); padding: 5px 15px; border-radius: 20px; font-size:0.9rem; display:flex; align-items:center; gap:8px;">
                    ${cat}
                </div>
            `;
            select.innerHTML += `<option value="${cat}">${cat}</option>`;
        });
    }

    addCatBtn.addEventListener('click', () => {
        const catName = newCatInput.value.trim();
        if(catName && !currentUser.customCategories[catName]) {
            currentUser.customCategories[catName] = {
                color: '#' + Math.floor(Math.random()*16777215).toString(16),
                icon: 'ri-price-tag-3-line',
                class: 'icon-other'
            };
            saveUser();
            newCatInput.value = '';
            renderCategories();
        }
    });

    // Category Limits
    const limitsList = document.getElementById('category-limits-list');
    const limitModal = document.getElementById('limit-modal');
    const limitForm = document.getElementById('limit-form');
    
    document.getElementById('open-limit-modal').addEventListener('click', () => limitModal.style.display = 'flex');
    document.getElementById('close-limit-modal').addEventListener('click', () => limitModal.style.display = 'none');

    function renderLimits() {
        limitsList.innerHTML = '';
        const key = `nexus_expenses_${currentUser.username}`;
        const expenses = JSON.parse(localStorage.getItem(key)) || [];
        
        const currentMonth = new Date().getMonth();
        
        Object.entries(currentUser.categoryLimits).forEach(([cat, limit]) => {
            // Calculate spent this month
            const spent = expenses.filter(e => !e.archived && e.category === cat && new Date(e.date).getMonth() === currentMonth).reduce((s, e) => s + e.amount, 0);
            const percent = Math.min((spent / limit) * 100, 100);
            let barColor = 'var(--gradient-1)'; // default
            if(percent >= 90) barColor = '#ef4444'; // red if > 90%
            
            limitsList.innerHTML += `
                <div style="margin-bottom: 1.5rem;">
                    <div style="display: flex; justify-content: space-between; font-weight: 500;">
                        <span>${cat}</span>
                        <span class="${percent >= 100 ? 'text-danger' : 'text-primary'}">$${spent.toFixed(2)} / $${limit.toFixed(2)}</span>
                    </div>
                    <div class="progress-container">
                        <div class="progress-bar" style="width: ${percent}%; background: ${barColor};"></div>
                    </div>
                    <p class="text-muted" style="font-size: 0.8rem;">${percent >= 100 ? 'Limit exceeded!' : (100 - percent).toFixed(0) + '% remaining.'}</p>
                </div>
            `;
        });
        if(Object.keys(currentUser.categoryLimits).length === 0) {
            limitsList.innerHTML = '<p class="text-muted">No category limits set.</p>';
        }
    }

    limitForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cat = document.getElementById('limit-category').value;
        const amt = parseFloat(document.getElementById('limit-amount').value);
        if(cat && amt > 0) {
            currentUser.categoryLimits[cat] = amt;
            saveUser();
            limitModal.style.display = 'none';
            document.getElementById('limit-amount').value = '';
            renderLimits();
        }
    });

    // Savings Vault
    const goalsList = document.getElementById('goals-list');
    const goalModal = document.getElementById('goal-modal');
    const goalForm = document.getElementById('goal-form');

    document.getElementById('open-goal-modal').addEventListener('click', () => goalModal.style.display = 'flex');
    document.getElementById('close-goal-modal').addEventListener('click', () => goalModal.style.display = 'none');

    function renderGoals() {
        goalsList.innerHTML = '';
        currentUser.savingsGoals.forEach(goal => {
            // For now, simulate progress based on months passed (mock). We'll assume accumulated is 0 at start.
            const accumulated = goal.accumulated || 0;
            const percent = Math.min((accumulated / goal.target) * 100, 100);
            const monthsLeft = Math.ceil((goal.target - accumulated) / goal.monthly);
            
            goalsList.innerHTML += `
                <div style="margin-bottom: 1.5rem;">
                    <div style="display: flex; justify-content: space-between; font-weight: 500;">
                        <span>${goal.name}</span>
                        <span class="text-primary">$${accumulated.toFixed(2)} / $${goal.target.toFixed(2)}</span>
                    </div>
                    <div class="progress-container">
                        <div class="progress-bar" style="width: ${percent}%;"></div>
                    </div>
                    <p class="text-muted" style="font-size: 0.8rem;">Projected to reach in ${monthsLeft} months.</p>
                </div>
            `;
        });
        if(currentUser.savingsGoals.length === 0) {
            goalsList.innerHTML = '<p class="text-muted">No savings goals set.</p>';
        }
    }

    goalForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('goal-name').value;
        const target = parseFloat(document.getElementById('goal-target').value);
        const monthly = parseFloat(document.getElementById('goal-monthly').value);
        
        if(name && target > 0 && monthly > 0) {
            currentUser.savingsGoals.push({
                name,
                target,
                monthly,
                accumulated: 0,
                createdAt: new Date().toISOString()
            });
            saveUser();
            goalModal.style.display = 'none';
            document.getElementById('goal-name').value = '';
            document.getElementById('goal-target').value = '';
            document.getElementById('goal-monthly').value = '';
            renderGoals();
        }
    });

    renderCategories();
    renderLimits();
    renderGoals();
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js');
    });
}
