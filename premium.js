document.addEventListener('DOMContentLoaded', () => {
    if (window.NexusPresence) {
        window.NexusPresence.ensureAdminAccount();
    }

    const users = JSON.parse(localStorage.getItem('nexus_users')) || {};
    let currentUser = JSON.parse(localStorage.getItem('nexus_current_user')) || null;

    if (!currentUser) {
        window.location.href = 'index.html';
        return;
    }

    if (users[currentUser.username]) {
        currentUser = users[currentUser.username];
        localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (window.NexusPresence) {
                window.NexusPresence.markLogout(currentUser.username);
            }
            localStorage.removeItem('nexus_current_user');
            window.location.href = 'index.html';
        });
    }

    const pricingPlans = document.getElementById('pricing-plans');
    const activePremiumStatus = document.getElementById('active-premium-status');
    const statusTitle = document.getElementById('premium-status-title');
    const statusDesc = document.getElementById('premium-status-desc');
    const redeemSection = document.getElementById('redeem-section');
    const currencyIndicator = document.getElementById('currency-indicator');
    const upgradeBtns = document.querySelectorAll('.upgrade-action-btn');

    const userCurrency = currentUser.currency || 'USD';
    const activeCurrencyNameEl = document.getElementById('active-currency-name');
    if (activeCurrencyNameEl) {
        activeCurrencyNameEl.textContent = userCurrency;
    }

    function formatPrice(planKey) {
        if (window.NexusPresence && window.NexusPresence.formatPlanPrice) {
            return window.NexusPresence.formatPlanPrice(planKey, userCurrency);
        }
        const fallback = { monthly: '$2.99', yearly: '$19.99', lifetime: '$49.99' };
        return fallback[planKey] || '';
    }

    // Update price tags based on user's currency setting
    const priceMonthlyEl = document.getElementById('price-monthly');
    const priceYearlyEl = document.getElementById('price-yearly');
    const priceLifetimeEl = document.getElementById('price-lifetime');
    if (priceMonthlyEl) priceMonthlyEl.textContent = formatPrice('monthly');
    if (priceYearlyEl) priceYearlyEl.textContent = formatPrice('yearly');
    if (priceLifetimeEl) priceLifetimeEl.textContent = formatPrice('lifetime');

    // Check Admin or Premium status
    if (currentUser.isAdmin && currentUser.username === 'smith') {
        pricingPlans.style.display = 'none';
        if (redeemSection) redeemSection.style.display = 'none';
        if (currencyIndicator) currencyIndicator.style.display = 'none';
        activePremiumStatus.style.display = 'block';
        statusTitle.textContent = 'Admin Unlimited Premium Access';
        statusDesc.textContent = 'Signed in as administrator (smith). You already have unlimited access to all Nexus Premium features.';
        return;
    }

    if (currentUser.isPremium) {
        pricingPlans.style.display = 'none';
        if (redeemSection) redeemSection.style.display = 'none';
        if (currencyIndicator) currencyIndicator.style.display = 'none';
        activePremiumStatus.style.display = 'block';
        const planLabel = currentUser.premiumPlan
            ? currentUser.premiumPlan.charAt(0).toUpperCase() + currentUser.premiumPlan.slice(1)
            : 'Premium';
        statusTitle.textContent = `You are a ${planLabel} Premium Member!`;
        statusDesc.textContent = 'Thank you for your support. All premium features are currently unlocked.';
        return;
    }

    // Payment Modal + Secret Code Redemption
    const paymentModal = document.getElementById('payment-modal');
    const closePaymentModal = document.getElementById('close-payment-modal');
    const modalPlanName = document.getElementById('modal-plan-name');
    const modalPlanAmount = document.getElementById('modal-plan-amount');
    const modalWhatsappLink = document.getElementById('modal-whatsapp-link');
    const modalRedeemForm = document.getElementById('modal-redeem-form');
    const modalSecretInput = document.getElementById('modal-secret-code');
    const modalFeedback = document.getElementById('modal-code-feedback');

    const inlineRedeemForm = document.getElementById('inline-redeem-form');
    const inlineSecretInput = document.getElementById('inline-secret-code');
    const inlineFeedback = document.getElementById('inline-code-feedback');

    function showFeedback(el, message, isSuccess) {
        if (!el) return;
        el.className = 'code-feedback ' + (isSuccess ? 'success' : 'error');
        el.innerHTML = `<i class="${isSuccess ? 'ri-checkbox-circle-line' : 'ri-error-warning-line'}"></i><span>${message}</span>`;
    }

    function openPaymentModal(planKey) {
        const planLabel = planKey.charAt(0).toUpperCase() + planKey.slice(1);
        const formattedAmount = formatPrice(planKey);
        const waId = (window.NexusPresence && window.NexusPresence.WHATSAPP_WA_ID) || '237673359909';

        modalPlanName.textContent = `${planLabel} Plan`;
        modalPlanAmount.textContent = formattedAmount;

        const message = `Hello Nexus Support, I want to upgrade my account "${currentUser.username}" to the ${planLabel} Premium plan (${formattedAmount}). Please confirm my payment and send my secret activation code.`;
        modalWhatsappLink.href = `https://wa.me/${waId}?text=${encodeURIComponent(message)}`;

        modalFeedback.className = 'code-feedback';
        modalFeedback.innerHTML = '';
        modalSecretInput.value = '';
        paymentModal.style.display = 'flex';
    }

    upgradeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const plan = btn.dataset.plan;
            openPaymentModal(plan);
        });
    });

    if (closePaymentModal) {
        closePaymentModal.addEventListener('click', () => {
            paymentModal.style.display = 'none';
        });
    }

    function handleRedeem(codeValue, feedbackEl) {
        if (!window.NexusPresence || !window.NexusPresence.redeemPremiumCode) {
            showFeedback(feedbackEl, 'Activation module unavailable. Please reload the page.', false);
            return;
        }
        const result = window.NexusPresence.redeemPremiumCode(codeValue, currentUser.username);
        if (!result.ok) {
            showFeedback(feedbackEl, result.error, false);
            return;
        }
        showFeedback(feedbackEl, `${result.planLabel} Premium unlocked! Refreshing...`, true);
        setTimeout(() => {
            window.location.reload();
        }, 900);
    }

    if (modalRedeemForm) {
        modalRedeemForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleRedeem(modalSecretInput.value, modalFeedback);
        });
    }

    if (inlineRedeemForm) {
        inlineRedeemForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleRedeem(inlineSecretInput.value, inlineFeedback);
        });
    }
});
