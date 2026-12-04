// --- Auth & State ---
let users = JSON.parse(localStorage.getItem('nexus_users')) || {};
let currentUser = JSON.parse(localStorage.getItem('nexus_current_user')) || null;
let expenses = [];
let currentFilter = 'All';
let categoryChart = null;
let currentTimeView = 'Daily';

function calculateNextPayDate(cycle) {
    const d = new Date();
    d.setHours(0,0,0,0);
    if (cycle === 'weekly') {
        d.setDate(d.getDate() + 7);
    } else if (cycle === 'daily') {
        d.setDate(d.getDate() + 1);
    } else if (cycle === 'monthly') {
        d.setMonth(d.getMonth() + 1);
    }
    return d;
}

const currencyConfig = {
    'USD': { locale: 'en-US', format: 'USD', symbol: '$' },
    'EUR': { locale: 'de-DE', format: 'EUR', symbol: '€' },
    'GBP': { locale: 'en-GB', format: 'GBP', symbol: '£' },
    'JPY': { locale: 'ja-JP', format: 'JPY', symbol: '¥' },
    'XAF': { locale: 'fr-FR', format: 'XAF', symbol: 'FCFA' }
};

let categoryConfig = {
    'Food': { icon: 'ri-restaurant-line', class: 'icon-food', color: '#10B981' },
    'Transport': { icon: 'ri-car-line', class: 'icon-transport', color: '#3B82F6' },
    'Housing': { icon: 'ri-home-4-line', class: 'icon-housing', color: '#F59E0B' },
    'Health': { icon: 'ri-heart-pulse-line', class: 'icon-health', color: '#EF4444' },
    'Shopping': { icon: 'ri-shopping-bag-line', class: 'icon-shopping', color: '#A855F7' },
    'Entertainment': { icon: 'ri-gamepad-line', class: 'icon-entertainment', color: '#EC4899' },
    'Utilities': { icon: 'ri-flashlight-line', class: 'icon-utilities', color: '#0EA5E9' },
    'Other': { icon: 'ri-more-line', class: 'icon-other', color: '#9CA3AF' }
};

// --- DOM Elements ---
const authRoot = document.getElementById('auth-root');
const appRoot = document.getElementById('app-root');
const authForm = document.getElementById('auth-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const toggleAuthBtn = document.getElementById('toggle-auth-mode');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const authSubmitBtn = document.getElementById('auth-submit-btn');

const logoutBtn = document.getElementById('logout-btn');

const expenseForm = document.getElementById('expense-form');
const expenseList = document.getElementById('expense-list');
const initialBalanceEl = document.getElementById('initial-balance');
const totalSpentEl = document.getElementById('total-spent');
const remainingBalanceEl = document.getElementById('remaining-balance');
const transactionCountEl = document.getElementById('transaction-count');
const filterBtns = document.querySelectorAll('.filter-btn');
const userGreeting = document.getElementById('user-greeting');
const userAvatar = document.getElementById('user-avatar');
const amountCurrencyLabel = document.getElementById('amount-currency-label');

let isLoginMode = true;

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();

    // Event Listeners for Auth
    if (authForm) {
        authForm.addEventListener('submit', handleAuth);
        if (toggleAuthBtn) {
            toggleAuthBtn.addEventListener('click', toggleAuthMode);
        }
        const tabSignin = document.getElementById('tab-signin');
        const tabSignup = document.getElementById('tab-signup');
        if (tabSignin) tabSignin.addEventListener('click', () => setAuthMode(true));
        if (tabSignup) tabSignup.addEventListener('click', () => setAuthMode(false));

        const togglePwdBtn = document.getElementById('toggle-password-visibility');
        if (togglePwdBtn && passwordInput) {
            togglePwdBtn.addEventListener('click', () => {
                const isHidden = passwordInput.type === 'password';
                passwordInput.type = isHidden ? 'text' : 'password';
                togglePwdBtn.innerHTML = isHidden
                    ? '<i class="ri-eye-off-line"></i>'
                    : '<i class="ri-eye-line"></i>';
            });
        }

        [usernameInput, passwordInput].forEach(input => {
            if (input) input.addEventListener('input', clearAuthError);
        });
    }
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // Default date
    const dateInput = document.getElementById('date');
    if (dateInput) {
        dateInput.valueAsDate = new Date();
    }
    
    // Event Listeners for App
    if (expenseForm) {
        expenseForm.addEventListener('submit', addExpense);
    }
    
    if (filterBtns.length > 0) {
        filterBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                filterBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                currentFilter = e.target.dataset.filter;
                renderExpenses();
            });
        });
    }

    const timeBtns = document.querySelectorAll('.time-btn');
    if (timeBtns.length > 0) {
        timeBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                timeBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                currentTimeView = e.target.dataset.view;
                updateUI();
            });
        });
    }

    // Onboarding and Add Money Event Listeners
    const onboardingForm = document.getElementById('onboarding-form');
    if (onboardingForm) {
        onboardingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const bal = parseFloat(document.getElementById('ob-balance').value);
            const cycle = document.getElementById('ob-cycle').value;
            const budget = parseFloat(document.getElementById('ob-budget').value);
            
            currentUser.baseBalance = bal;
            currentUser.payCycle = cycle;
            currentUser.monthlyBudget = budget;
            currentUser.nextPayDate = calculateNextPayDate(cycle).toISOString();
            currentUser.hasCompletedOnboarding = true;
            currentUser.additionalIncome = 0;
            
            localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
            users[currentUser.username] = currentUser;
            localStorage.setItem('nexus_users', JSON.stringify(users));
            
            document.getElementById('onboarding-overlay').style.display = 'none';
            checkAuth();
        });
    }

    const openAddMoneyBtn = document.getElementById('open-add-money-btn');
    const closeAddMoneyBtn = document.getElementById('close-add-money');
    const addMoneyOverlay = document.getElementById('add-money-overlay');
    const addMoneyForm = document.getElementById('add-money-form');
    
    if (openAddMoneyBtn) {
        openAddMoneyBtn.addEventListener('click', () => {
            addMoneyOverlay.style.display = 'flex';
        });
    }
    if (closeAddMoneyBtn) {
        closeAddMoneyBtn.addEventListener('click', () => {
            addMoneyOverlay.style.display = 'none';
        });
    }
    if (addMoneyForm) {
        addMoneyForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const amount = parseFloat(document.getElementById('am-amount').value);
            currentUser.additionalIncome = (currentUser.additionalIncome || 0) + amount;
            localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
            users[currentUser.username] = currentUser;
            localStorage.setItem('nexus_users', JSON.stringify(users));
            
            document.getElementById('am-amount').value = '';
            document.getElementById('am-desc').value = '';
            addMoneyOverlay.style.display = 'none';
            updateUI();
        });
    }
});

// --- Auth Logic ---
function checkAuth() {
    if (!authRoot || !appRoot) return; // Guard for non-dashboard pages
    
    if (currentUser) {
        if (!currentUser.hasCompletedOnboarding) {
            document.getElementById('onboarding-overlay').style.display = 'flex';
            appRoot.style.display = 'none';
            authRoot.style.display = 'none';
            return;
        }

        // Auto-Reset Logic
        const today = new Date();
        const nextPay = new Date(currentUser.nextPayDate);
        if (currentUser.nextPayDate && today >= nextPay) {
            const key = `nexus_expenses_${currentUser.username}`;
            let allExpenses = JSON.parse(localStorage.getItem(key)) || [];
            allExpenses = allExpenses.map(e => ({ ...e, archived: true }));
            localStorage.setItem(key, JSON.stringify(allExpenses));
            expenses = allExpenses; // update current memory reference
            
            currentUser.nextPayDate = calculateNextPayDate(currentUser.payCycle).toISOString();
            currentUser.additionalIncome = 0;
            localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
            users[currentUser.username] = currentUser;
            localStorage.setItem('nexus_users', JSON.stringify(users));
            
            alert(`New ${currentUser.payCycle} cycle started. Balance has been reset.`);
        }

        // Ensure user obj is fresh from users obj in case it was updated in settings.html
        users = JSON.parse(localStorage.getItem('nexus_users')) || {};
        if (users[currentUser.username]) {
             currentUser = users[currentUser.username];
             localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
        }
        
        authRoot.style.display = 'none';
        appRoot.style.display = 'flex';
        
        userGreeting.innerHTML = `Welcome back, <span class="highlight">${currentUser.username}</span>`;
        userAvatar.src = `https://ui-avatars.com/api/?name=${currentUser.username}&background=3b82f6&color=fff`;
        
        const curConfig = currencyConfig[currentUser.currency] || currencyConfig['USD'];
        amountCurrencyLabel.textContent = curConfig.symbol;
        
        if (currentUser.customCategories) {
            categoryConfig = currentUser.customCategories;
            updateCategoryDropdown();
        }
        
        loadUserData();
        
        if (!categoryChart) {
            initChart();
        }
        updateUI();
    } else {
        const onboardingOverlay = document.getElementById('onboarding-overlay');
        if (onboardingOverlay) onboardingOverlay.style.display = 'none';
        authRoot.style.display = 'flex';
        appRoot.style.display = 'none';
    }
}

function showAuthError(message) {
    const errBox = document.getElementById('auth-error');
    const errText = document.getElementById('auth-error-text');
    if (errBox && errText) {
        errText.textContent = message;
        errBox.classList.add('show');
    } else {
        alert(message);
    }
}

function clearAuthError() {
    const errBox = document.getElementById('auth-error');
    if (errBox) {
        errBox.classList.remove('show');
    }
}

function setAuthMode(loginMode) {
    isLoginMode = loginMode;
    clearAuthError();

    const tabSignin = document.getElementById('tab-signin');
    const tabSignup = document.getElementById('tab-signup');
    if (tabSignin) tabSignin.classList.toggle('active', isLoginMode);
    if (tabSignup) tabSignup.classList.toggle('active', !isLoginMode);

    if (passwordInput) {
        passwordInput.setAttribute('autocomplete', isLoginMode ? 'current-password' : 'new-password');
    }

    if (isLoginMode) {
        authTitle.textContent = 'Welcome Back';
        authSubtitle.textContent = 'Sign in to manage your finances.';
        authSubmitBtn.textContent = 'Sign In';
        if (toggleAuthBtn) toggleAuthBtn.textContent = "Don't have an account? Sign Up";
    } else {
        authTitle.textContent = 'Create Account';
        authSubtitle.textContent = 'Join Nexus to start tracking.';
        authSubmitBtn.textContent = 'Sign Up';
        if (toggleAuthBtn) toggleAuthBtn.textContent = "Already have an account? Sign In";
    }
}

function toggleAuthMode() {
    setAuthMode(!isLoginMode);
}

function handleAuth(e) {
    e.preventDefault();
    clearAuthError();
    if (window.NexusPresence) {
        window.NexusPresence.ensureAdminAccount();
    }
    users = JSON.parse(localStorage.getItem('nexus_users')) || {};

    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    if (!username || !password) {
        showAuthError('Please enter both your username and password.');
        return;
    }

    if (isLoginMode) {
        const user = users[username];
        if (user && user.password === password) {
            currentUser = user;
            localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
            if (window.NexusPresence) {
                window.NexusPresence.recordLogin(currentUser.username);
                users = JSON.parse(localStorage.getItem('nexus_users')) || {};
                currentUser = users[currentUser.username] || currentUser;
                localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
            }
            usernameInput.value = '';
            passwordInput.value = '';
            if (currentUser.isAdmin && currentUser.username === 'smith') {
                window.location.href = 'admin.html';
                return;
            }
            checkAuth();
        } else {
            showAuthError('Invalid username or password.');
        }
    } else {
        if (username.toLowerCase() === 'smith') {
            showAuthError('This username is reserved. Please choose another username.');
            return;
        }
        if (users[username]) {
            showAuthError('Username already exists. Please sign in instead.');
        } else {
            const now = new Date().toISOString();
            const newUser = {
                username: username,
                password: password,
                currency: 'USD', // Default
                initialBalance: 0,
                isAdmin: false,
                createdAt: now,
                lastSeen: now,
                isOnline: true
            };
            users[username] = newUser;
            localStorage.setItem('nexus_users', JSON.stringify(users));
            
            currentUser = newUser;
            localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
            if (window.NexusPresence) {
                window.NexusPresence.recordSignup(currentUser.username);
            }
            usernameInput.value = '';
            passwordInput.value = '';
            checkAuth();
        }
    }
}

function handleLogout(e) {
    e.preventDefault();
    if (currentUser && window.NexusPresence) {
        window.NexusPresence.markLogout(currentUser.username);
    }
    currentUser = null;
    localStorage.removeItem('nexus_current_user');
    window.location.href = 'index.html';
}

// --- Data Logic ---
function loadUserData() {
    if (!currentUser) return;
    const key = `nexus_expenses_${currentUser.username}`;
    expenses = JSON.parse(localStorage.getItem(key)) || [];
}

function saveData() {
    if (!currentUser) return;
    const key = `nexus_expenses_${currentUser.username}`;
    localStorage.setItem(key, JSON.stringify(expenses));
}

function addExpense(e) {
    e.preventDefault();
    const descInput = document.getElementById('desc');
    const amountInput = document.getElementById('amount');
    const dateInput = document.getElementById('date');
    const categoryInput = document.getElementById('category');
    
    const expense = {
        id: crypto.randomUUID(),
        desc: descInput.value,
        amount: parseFloat(amountInput.value),
        date: dateInput.value,
        category: categoryInput.value,
        createdAt: new Date().toISOString()
    };
    
    // Check Daily Limit
    if (currentUser.dailyLimit && currentUser.dailyLimit > 0) {
        const todayStr = dateInput.value;
        const dailyTotal = expenses.filter(e => e.date === todayStr && !e.archived).reduce((s, e) => s + e.amount, 0);
        if (dailyTotal + expense.amount > currentUser.dailyLimit) {
            alert(`Warning: This expense exceeds your daily spending limit of ${formatCurrency(currentUser.dailyLimit)}!`);
        }
    }

    // Check Category Limit
    if (currentUser.categoryLimits && currentUser.categoryLimits[expense.category]) {
        const catLimit = currentUser.categoryLimits[expense.category];
        const expDate = new Date(expense.date);
        const catTotal = expenses.filter(e => !e.archived && e.category === expense.category && new Date(e.date).getMonth() === expDate.getMonth()).reduce((s, e) => s + e.amount, 0);
        if (catTotal + expense.amount > catLimit) {
            alert(`Warning: This exceeds your monthly budget of ${formatCurrency(catLimit)} for ${expense.category}!`);
        }
    }
    
    expenses.push(expense);
    saveData();
    
    descInput.value = '';
    amountInput.value = '';
    categoryInput.value = '';
    
    updateUI();
}

window.deleteExpense = function(id) {
    expenses = expenses.filter(exp => exp.id !== id);
    saveData();
    updateUI();
}

// --- Formatting ---
function formatCurrency(amount) {
    if (!currentUser) return `$${amount}`;
    const config = currencyConfig[currentUser.currency] || currencyConfig['USD'];
    return new Intl.NumberFormat(config.locale, {
        style: 'currency',
        currency: config.format
    }).format(amount);
}

function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    const dateParts = dateString.split('-');
    if (dateParts.length === 3) {
       return new Date(dateParts[0], dateParts[1] - 1, dateParts[2]).toLocaleDateString('en-US', options);
    }
    return new Date(dateString).toLocaleDateString('en-US', options);
}

// --- UI Rendering ---
function getFilteredTimeExpenses() {
    const activeExpenses = expenses.filter(e => !e.archived);
    const today = new Date();
    today.setHours(0,0,0,0);
    
    return activeExpenses.filter(e => {
        const d = new Date(e.date);
        d.setHours(0,0,0,0);
        
        if (currentTimeView === 'Daily') {
            return d.getTime() === today.getTime();
        } else if (currentTimeView === 'Weekly') {
            const startOfWeek = new Date(today);
            startOfWeek.setDate(today.getDate() - today.getDay());
            const endOfWeek = new Date(today);
            endOfWeek.setDate(today.getDate() - today.getDay() + 6);
            return d >= startOfWeek && d <= endOfWeek;
        } else if (currentTimeView === 'Monthly') {
            return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
        }
        return true;
    });
}

function updateUI() {
    if(!expenseList) return;
    renderExpenses();
    updateMetrics();
    updateChart();
}

function renderExpenses() {
    expenseList.innerHTML = '';
    
    const timeFiltered = getFilteredTimeExpenses();
    const sortedExpenses = [...timeFiltered].sort((a, b) => new Date(b.date) - new Date(a.date));
    const filteredExpenses = currentFilter === 'All' 
        ? sortedExpenses 
        : sortedExpenses.filter(e => e.category === currentFilter);
        
    if (filteredExpenses.length === 0) {
        expenseList.innerHTML = `
            <div class="empty-state">
                <i class="ri-inbox-line"></i>
                <p>No expenses found.</p>
            </div>
        `;
        return;
    }
    
    filteredExpenses.forEach(expense => {
        const config = categoryConfig[expense.category] || categoryConfig['Other'];
        const el = document.createElement('div');
        el.className = 'expense-item';
        el.innerHTML = `
            <div class="expense-info">
                <div class="expense-icon ${config.class}">
                    <i class="${config.icon}"></i>
                </div>
                <div class="expense-details">
                    <h4>${expense.desc}</h4>
                    <p>${expense.category} • ${formatDate(expense.date)}</p>
                </div>
            </div>
            <div class="expense-meta">
                <span class="expense-amount">${formatCurrency(expense.amount)}</span>
                <button class="delete-btn" onclick="deleteExpense('${expense.id}')" title="Delete">
                    <i class="ri-delete-bin-line"></i>
                </button>
            </div>
        `;
        expenseList.appendChild(el);
    });
}

function updateMetrics() {
    if(!initialBalanceEl) return;
    const initialBal = currentUser.baseBalance || 0;
    const additionalInc = currentUser.additionalIncome || 0;
    
    const timeFiltered = getFilteredTimeExpenses();
    const totalSpent = timeFiltered.reduce((sum, item) => sum + item.amount, 0);
    const remaining = initialBal + additionalInc - totalSpent;
    
    initialBalanceEl.textContent = formatCurrency(initialBal);
    const addIncEl = document.getElementById('additional-income');
    if (addIncEl) addIncEl.textContent = formatCurrency(additionalInc);
    
    totalSpentEl.textContent = formatCurrency(totalSpent);
    remainingBalanceEl.textContent = formatCurrency(remaining);
    transactionCountEl.textContent = timeFiltered.length;
}

function initChart() {
    const canvas = document.getElementById('categoryChart');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    
    Chart.defaults.color = '#9CA3AF';
    Chart.defaults.font.family = 'Outfit, sans-serif';
    
    if (categoryChart) {
        categoryChart.destroy();
    }
    
    categoryChart = new Chart(ctx, {
        type: 'bar',
        data: { labels: [], datasets: [] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.9)',
                    titleColor: '#F3F4F6',
                    bodyColor: '#F3F4F6',
                    padding: 12,
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    displayColors: true,
                    callbacks: {
                        label: function(context) {
                            return ' ' + formatCurrency(context.raw);
                        }
                    }
                }
            },
            scales: {
                x: { grid: { display: false, drawBorder: false } },
                y: {
                    grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false },
                    ticks: {
                        callback: function(value) {
                            if (!currentUser) return '$' + value;
                            const config = currencyConfig[currentUser.currency] || currencyConfig['USD'];
                            return config.symbol + value;
                        }
                    }
                }
            }
        }
    });
}

// --- Category UI logic ---
function updateCategoryDropdown() {
    const categorySelect = document.getElementById('category');
    if (!categorySelect) return;
    
    // Remember current selection
    const currentVal = categorySelect.value;
    
    categorySelect.innerHTML = '';
    Object.keys(categoryConfig).forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        categorySelect.appendChild(opt);
    });
    
    if(categoryConfig[currentVal]) {
        categorySelect.value = currentVal;
    }
}

function updateChart() {
    if (!categoryChart) return;
    
    const categoryTotals = {};
    Object.keys(categoryConfig).forEach(cat => categoryTotals[cat] = 0);
    
    const timeFiltered = getFilteredTimeExpenses();
    timeFiltered.forEach(exp => {
        if (categoryTotals[exp.category] !== undefined) {
            categoryTotals[exp.category] += exp.amount;
        } else {
            categoryTotals['Other'] += exp.amount;
        }
    });
    
    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals);
    const backgroundColors = labels.map(label => categoryConfig[label].color);
    
    categoryChart.data = {
        labels: labels,
        datasets: [{
            label: 'Amount Spent',
            data: data,
            backgroundColor: backgroundColors,
            borderRadius: 6,
            borderSkipped: false,
            barThickness: 20
        }]
    };
    
    categoryChart.update();
}

// --- Service Worker Registration ---
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => console.log('ServiceWorker registered'))
            .catch(err => console.log('ServiceWorker registration failed: ', err));
    });
}
