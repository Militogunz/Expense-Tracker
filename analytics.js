document.addEventListener('DOMContentLoaded', () => {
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

    const currencyConfig = {
        'USD': { locale: 'en-US', format: 'USD', symbol: '$' },
        'EUR': { locale: 'de-DE', format: 'EUR', symbol: '€' },
        'GBP': { locale: 'en-GB', format: 'GBP', symbol: '£' },
        'JPY': { locale: 'ja-JP', format: 'JPY', symbol: '¥' },
        'XAF': { locale: 'fr-FR', format: 'XAF', symbol: 'FCFA' }
    };

    const categoryConfig = currentUser.customCategories || {
        'Food': { color: '#10B981' },
        'Transport': { color: '#3B82F6' },
        'Housing': { color: '#F59E0B' },
        'Health': { color: '#EF4444' },
        'Shopping': { color: '#A855F7' },
        'Entertainment': { color: '#EC4899' },
        'Utilities': { color: '#0EA5E9' },
        'Other': { color: '#9CA3AF' }
    };

    function formatCurrency(amount) {
        const config = currencyConfig[currentUser.currency] || currencyConfig['USD'];
        return new Intl.NumberFormat(config.locale, {
            style: 'currency',
            currency: config.format
        }).format(amount);
    }

    // Load Data
    const expenses = JSON.parse(localStorage.getItem(`nexus_expenses_${currentUser.username}`)) || [];
    
    // Process AI Prediction
    function runAIPrediction() {
        const predictionText = document.getElementById('ai-prediction-text');
        const initialBal = currentUser.initialBalance || 0;
        const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);
        const remaining = initialBal - totalSpent;

        if (expenses.length === 0) {
            predictionText.textContent = "Start adding expenses so I can learn your spending habits.";
            return;
        }
        
        if (remaining <= 0) {
            predictionText.textContent = "You have completely run out of money based on your initial balance!";
            predictionText.style.color = "#EF4444";
            return;
        }

        // Calculate velocity (average daily spend)
        const dates = expenses.map(e => new Date(e.date).getTime());
        const oldest = Math.min(...dates);
        const newest = new Date().getTime(); // up to today
        
        // Days difference
        let daysPassed = Math.ceil((newest - oldest) / (1000 * 3600 * 24));
        if (daysPassed < 1) daysPassed = 1; // Minimum 1 day

        const dailyAverage = totalSpent / daysPassed;
        
        if (dailyAverage <= 0) {
            predictionText.textContent = "You are spending almost nothing! Great job.";
            return;
        }

        const daysLeft = Math.floor(remaining / dailyAverage);
        
        predictionText.innerHTML = `Based on your average spending velocity of <b>${formatCurrency(dailyAverage)}/day</b>, you'll run out of money in <b>${daysLeft} days</b>.`;
    }

    function renderBreakdown() {
        const list = document.getElementById('category-breakdown-list');
        const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);
        
        if(totalSpent === 0) {
            list.innerHTML = "<p class='text-muted'>No data yet.</p>";
            return;
        }

        const totals = {};
        expenses.forEach(e => {
            totals[e.category] = (totals[e.category] || 0) + e.amount;
        });

        const sortedCats = Object.keys(totals).sort((a,b) => totals[b] - totals[a]);
        
        list.innerHTML = '';
        sortedCats.forEach(cat => {
            const amount = totals[cat];
            const pct = ((amount / totalSpent) * 100).toFixed(1);
            const color = (categoryConfig[cat] || {color:'#9ca3af'}).color;

            list.innerHTML += `
                <div class="breakdown-item">
                    <div class="item-label">
                        <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${color}"></span>
                        ${cat}
                    </div>
                    <div class="percentage-bar-container">
                        <div class="percentage-bar" style="width:${pct}%;background:${color}"></div>
                    </div>
                    <div class="item-value">${pct}%</div>
                    <div class="item-value text-muted" style="font-size:0.8rem">${formatCurrency(amount)}</div>
                </div>
            `;
        });
        
        // Generate Smart AI Tips
        const topCat = sortedCats[0];
        const tipsContainer = document.getElementById('ai-tips');
        tipsContainer.innerHTML = '';
        
        if(topCat) {
            const saveAmount = (totals[topCat] * 0.2).toFixed(2); // simulate 20% cut
            tipsContainer.innerHTML += `
                <div style="padding: 1rem; border-left: 3px solid #10b981; background: rgba(16,185,129,0.1); margin-bottom: 10px; border-radius: 4px;">
                    <i class="ri-lightbulb-flash-line" style="color: #10b981"></i> 
                    <b>Smart Suggestion:</b> If you cut your <b>${topCat}</b> spending by just 20%, you'll save <b>${formatCurrency(saveAmount)}</b> this period!
                </div>
            `;
        }

        // Weekend spending insight
        const weekendExpenses = expenses.filter(e => {
            const day = new Date(e.date).getDay();
            return day === 0 || day === 6; // Sunday or Saturday
        });
        const weekendTotal = weekendExpenses.reduce((s, e) => s + e.amount, 0);
        if(weekendTotal > (totalSpent * 0.4)) {
            tipsContainer.innerHTML += `
                <div style="padding: 1rem; border-left: 3px solid #f59e0b; background: rgba(245,158,11,0.1); margin-bottom: 10px; border-radius: 4px;">
                    <i class="ri-calendar-event-line" style="color: #f59e0b"></i> 
                    <b>Weekend Warning:</b> Over ${((weekendTotal/totalSpent)*100).toFixed(0)}% of your expenses happen on the weekend.
                </div>
            `;
        }
        
        // Biggest expense
        if(topCat) {
            tipsContainer.innerHTML += `
                <div style="padding: 1rem; border-left: 3px solid #3b82f6; background: rgba(59,130,246,0.1); border-radius: 4px;">
                    <i class="ri-pie-chart-2-line" style="color: #3b82f6"></i> 
                    <b>Insight:</b> <b>${topCat}</b> is your biggest expense right now, taking up ${((totals[topCat]/totalSpent)*100).toFixed(0)}% of your total spending.
                </div>
            `;
        }
    }

    function calculateScore() {
        let score = 100;
        const breakdown = [];
        
        // Base checks
        const initialBal = currentUser.baseBalance || currentUser.initialBalance || 0;
        const totalSpent = expenses.filter(e => !e.archived).reduce((sum, item) => sum + item.amount, 0);
        
        if (totalSpent > initialBal && initialBal > 0) {
            score -= 30;
            breakdown.push('<span class="text-danger"><i class="ri-arrow-down-line"></i> -30: Exceeded base balance</span>');
        } else if (totalSpent < (initialBal * 0.8)) {
            breakdown.push('<span style="color: #10b981;"><i class="ri-arrow-up-line"></i> +0: Good budgeting (under 80%)</span>');
        } else {
            score -= 10;
            breakdown.push('<span class="text-danger"><i class="ri-arrow-down-line"></i> -10: Approaching base balance limit</span>');
        }

        // Category limit checks
        if (currentUser.categoryLimits) {
            let limitBreaches = 0;
            const currentMonth = new Date().getMonth();
            Object.entries(currentUser.categoryLimits).forEach(([cat, limit]) => {
                const spent = expenses.filter(e => !e.archived && e.category === cat && new Date(e.date).getMonth() === currentMonth).reduce((s, e) => s + e.amount, 0);
                if (spent > limit) limitBreaches++;
            });
            if (limitBreaches > 0) {
                score -= (limitBreaches * 5);
                breakdown.push(`<span class="text-danger"><i class="ri-arrow-down-line"></i> -${limitBreaches*5}: Exceeded ${limitBreaches} category limits</span>`);
            } else if (Object.keys(currentUser.categoryLimits).length > 0) {
                breakdown.push('<span style="color: #10b981;"><i class="ri-arrow-up-line"></i> +0: Maintained category limits</span>');
            }
        }

        // Savings goal checks
        if (currentUser.savingsGoals && currentUser.savingsGoals.length > 0) {
            breakdown.push('<span style="color: #10b981;"><i class="ri-arrow-up-line"></i> +0: Active savings goals</span>');
        } else {
            score -= 10;
            breakdown.push('<span class="text-danger"><i class="ri-arrow-down-line"></i> -10: No active savings goals</span>');
        }

        // Ensure score bounds
        if (score < 0) score = 0;
        if (score > 100) score = 100;

        // UI Updates
        document.getElementById('score-text').textContent = score;
        const circle = document.getElementById('score-circle');
        const dashoffset = 100 - score;
        setTimeout(() => {
            circle.style.strokeDasharray = `${score}, 100`;
        }, 100);

        if (score >= 80) circle.style.stroke = '#10b981'; // Green
        else if (score >= 50) circle.style.stroke = '#f59e0b'; // Yellow
        else circle.style.stroke = '#ef4444'; // Red

        document.getElementById('score-text').style.color = circle.style.stroke;

        const breakdownContainer = document.getElementById('score-breakdown');
        if (breakdownContainer) {
            breakdownContainer.innerHTML = breakdown.join('<br><br>');
        }
    }

    function renderMonthlyChart() {
        const ctx = document.getElementById('monthlyChart').getContext('2d');
        Chart.defaults.color = '#9CA3AF';
        Chart.defaults.font.family = 'Outfit, sans-serif';

        // Group by month
        const monthlyTotals = {};
        expenses.forEach(e => {
            const d = new Date(e.date);
            const key = d.toLocaleString('default', { month: 'short' });
            monthlyTotals[key] = (monthlyTotals[key] || 0) + e.amount;
        });

        // Current requirement: Just show existing months
        const labels = Object.keys(monthlyTotals);
        const data = Object.values(monthlyTotals);

        new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels.length > 0 ? labels : ['No Data'],
                datasets: [{
                    label: 'Total Spent',
                    data: data.length > 0 ? data : [0],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.2)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false, drawBorder: false } },
                    y: { grid: { color: 'rgba(255,255,255,0.05)' } }
                }
            }
        });
    }

    runAIPrediction();
    renderBreakdown();
    renderMonthlyChart();
    calculateScore();
});
