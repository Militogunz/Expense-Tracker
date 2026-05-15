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

    const pricingPlans = document.getElementById('pricing-plans');
    const activePremiumStatus = document.getElementById('active-premium-status');
    const upgradeBtns = document.querySelectorAll('.upgrade-action-btn');

    // Check Premium Status
    if (currentUser.isPremium) {
        pricingPlans.style.display = 'none';
        activePremiumStatus.style.display = 'block';
    } else {
        upgradeBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const plan = e.target.dataset.plan;
                if(confirm(`Confirm purchase of ${plan} plan? (This is a mock transaction)`)) {
                    // Apply premium status
                    currentUser.isPremium = true;
                    currentUser.premiumPlan = plan;
                    
                    users[currentUser.username] = currentUser;
                    localStorage.setItem('nexus_users', JSON.stringify(users));
                    localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
                    
                    alert('Congratulations! You are now a Premium member.');
                    window.location.reload();
                }
            });
        });
    }
});
