document.addEventListener('DOMContentLoaded', () => {
    if (window.NexusPresence) {
        window.NexusPresence.ensureAdminAccount();
    }

    const currentUser = JSON.parse(localStorage.getItem('nexus_current_user') || 'null');
    const users = JSON.parse(localStorage.getItem('nexus_users') || '{}');

    // Enforce admin-only permission (username: "smith")
    const isAuthorizedAdmin = Boolean(
        currentUser &&
        currentUser.username === 'smith' &&
        currentUser.isAdmin === true &&
        users['smith'] &&
        users['smith'].isAdmin === true
    );

    if (!isAuthorizedAdmin) {
        alert('Access denied. Admin permission (smith) is required.');
        window.location.href = 'index.html';
        return;
    }

    document.getElementById('admin-root').style.display = 'flex';
    document.getElementById('admin-username').textContent = currentUser.username;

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

    let currentStatusFilter = 'all';
    let searchQuery = '';

    const searchInput = document.getElementById('account-search');
    const filterButtons = document.querySelectorAll('#status-filters .filter-btn');

    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        renderDashboard();
    });

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentStatusFilter = btn.dataset.filter;
            renderDashboard();
        });
    });

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatDateTime(iso) {
        if (!iso) return 'Not recorded';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return 'Not recorded';
        return d.toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    }

    function formatRelativeTime(iso) {
        if (!iso) return 'Never';
        const time = new Date(iso).getTime();
        if (Number.isNaN(time)) return 'Never';
        const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
        if (diffSec < 5) return 'Just now';
        if (diffSec < 60) return `${diffSec}s ago`;
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `${diffMin}m ago`;
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return `${diffHr}h ago`;
        const diffDays = Math.floor(diffHr / 24);
        return `${diffDays}d ago`;
    }

    function getUserAccounts() {
        const allUsers = window.NexusPresence
            ? window.NexusPresence.getUsers()
            : JSON.parse(localStorage.getItem('nexus_users') || '{}');
        const activeMap = window.NexusPresence
            ? window.NexusPresence.getActiveUserSessionsMap()
            : {};

        // List all created user accounts (exclude the built-in admin account "smith")
        return Object.values(allUsers)
            .filter(u => u && u.username && u.username !== 'smith' && !u.isAdmin)
            .map(u => {
                const activeSession = activeMap[u.username];
                const isOnline = Boolean(activeSession);
                const lastSeenIso = activeSession
                    ? new Date(activeSession.lastPing).toISOString()
                    : (u.lastSeen || u.lastLogin || u.createdAt || null);
                const userExpenses = JSON.parse(localStorage.getItem(`nexus_expenses_${u.username}`) || '[]');
                return {
                    ...u,
                    isOnline,
                    activePage: activeSession ? activeSession.page : null,
                    lastSeenIso,
                    expenseCount: userExpenses.length
                };
            })
            .sort((a, b) => {
                if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
                const timeA = a.lastSeenIso ? new Date(a.lastSeenIso).getTime() : 0;
                const timeB = b.lastSeenIso ? new Date(b.lastSeenIso).getTime() : 0;
                return timeB - timeA;
            });
    }

    function renderAccountsTable(accounts) {
        const tbody = document.getElementById('accounts-table-body');
        const filtered = accounts.filter(acc => {
            if (searchQuery && !acc.username.toLowerCase().includes(searchQuery)) {
                return false;
            }
            if (currentStatusFilter === 'online') return acc.isOnline;
            if (currentStatusFilter === 'offline') return !acc.isOnline;
            if (currentStatusFilter === 'premium') return Boolean(acc.isPremium);
            return true;
        });

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
                        ${accounts.length === 0
                            ? 'No user accounts created yet. Accounts signed up in Nexus will appear here live.'
                            : 'No accounts match the selected filter.'}
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(acc => {
            const safeName = escapeHtml(acc.username);
            const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(acc.username)}&background=3b82f6&color=fff`;
            const statusHtml = acc.isOnline
                ? `<span class="status-badge status-online"><span class="pulse-dot"></span> Online</span>
                   <span class="subtext">On ${escapeHtml(acc.activePage || 'App')}</span>`
                : `<span class="status-badge status-offline"><span class="offline-dot"></span> Offline</span>`;

            const lastSeenMain = acc.isOnline ? 'Active now' : formatRelativeTime(acc.lastSeenIso);
            const lastSeenExact = formatDateTime(acc.lastSeenIso);
            const createdExact = formatDateTime(acc.createdAt);
            const premiumBadge = acc.isPremium
                ? `<span class="crown-tag"><i class="ri-vip-crown-fill"></i> Premium</span>`
                : '';

            return `
                <tr>
                    <td>
                        <div class="user-cell">
                            <img src="${avatarUrl}" alt="${safeName}">
                            <div>
                                <strong>${safeName}</strong>${premiumBadge}
                                <span class="subtext">${escapeHtml(acc.currency || 'USD')} • ${escapeHtml(acc.payCycle || 'Not set')}</span>
                            </div>
                        </div>
                    </td>
                    <td>${statusHtml}</td>
                    <td>
                        <strong>${escapeHtml(lastSeenMain)}</strong>
                        <span class="subtext">${escapeHtml(lastSeenExact)}</span>
                    </td>
                    <td>
                        <span>${escapeHtml(createdExact)}</span>
                    </td>
                    <td>
                        <strong>${acc.expenseCount}</strong> ${acc.expenseCount === 1 ? 'expense' : 'expenses'}
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderEvents() {
        const container = document.getElementById('admin-events-list');
        const events = window.NexusPresence ? window.NexusPresence.getEvents() : [];

        if (events.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 2rem 1rem;">
                    <i class="ri-pulse-line"></i>
                    <p>No live account activity recorded yet.</p>
                </div>
            `;
            return;
        }

        const iconMap = {
            signup: { cls: 'event-signup', icon: 'ri-user-add-line', label: 'Signed up' },
            login: { cls: 'event-login', icon: 'ri-login-circle-line', label: 'Logged in' },
            logout: { cls: 'event-logout', icon: 'ri-logout-circle-r-line', label: 'Logged out' },
            premium: { cls: 'event-premium', icon: 'ri-vip-crown-fill', label: 'Unlocked Premium' }
        };

        container.innerHTML = events.slice(0, 20).map(ev => {
            const meta = iconMap[ev.type] || { cls: 'event-login', icon: 'ri-information-line', label: ev.type };
            const detailText = ev.type === 'premium' && ev.detail ? ev.detail : meta.label.toLowerCase();
            return `
                <div class="event-item">
                    <div class="event-icon ${meta.cls}">
                        <i class="${meta.icon}"></i>
                    </div>
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-size: 0.92rem;">
                            <strong>${escapeHtml(ev.username)}</strong> ${escapeHtml(detailText)}
                        </div>
                        <span class="subtext">${escapeHtml(formatRelativeTime(ev.timestamp))} • ${escapeHtml(formatDateTime(ev.timestamp))}</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    function populateTargetUsers(accounts) {
        const select = document.getElementById('code-target-user');
        if (!select) return;
        const previousVal = select.value;
        select.innerHTML = '<option value="">Any User</option>' +
            accounts.map(a => `<option value="${escapeHtml(a.username)}">${escapeHtml(a.username)}</option>`).join('');
        if ([...select.options].some(o => o.value === previousVal)) {
            select.value = previousVal;
        }
    }

    function renderCodesTable() {
        const tbody = document.getElementById('codes-table-body');
        if (!tbody || !window.NexusPresence) return;
        const codes = window.NexusPresence.getPremiumCodes();

        if (codes.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                        No secret codes generated yet.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = codes.map(c => {
            const safeCode = escapeHtml(c.code);
            const planLabel = c.plan ? c.plan.charAt(0).toUpperCase() + c.plan.slice(1) : 'Premium';
            const assigned = c.targetUsername ? escapeHtml(c.targetUsername) : '<span class="text-muted">Any User</span>';
            const statusHtml = c.used
                ? `<span class="status-badge code-status-used">Redeemed</span>
                   <span class="subtext">by ${escapeHtml(c.usedBy || 'user')} • ${escapeHtml(formatRelativeTime(c.usedAt))}</span>`
                : `<span class="status-badge code-status-unused">Unused</span>
                   <span class="subtext">Created ${escapeHtml(formatRelativeTime(c.createdAt))}</span>`;

            return `
                <tr>
                    <td><code style="font-size: 0.95rem; color: #6ee7b7; font-weight: 600;">${safeCode}</code></td>
                    <td>${escapeHtml(planLabel)}</td>
                    <td>${assigned}</td>
                    <td>${statusHtml}</td>
                    <td>
                        <div style="display: flex; gap: 6px;">
                            <button type="button" class="text-btn copy-code-btn" data-code="${safeCode}" title="Copy code"><i class="ri-file-copy-line"></i></button>
                            ${!c.used ? `<button type="button" class="text-btn text-danger delete-code-btn" data-code="${safeCode}" title="Revoke code"><i class="ri-delete-bin-line"></i></button>` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    const generateForm = document.getElementById('generate-code-form');
    const latestBanner = document.getElementById('generated-code-banner');
    const latestCodeEl = document.getElementById('latest-generated-code');
    const copyLatestBtn = document.getElementById('copy-latest-code-btn');
    const sendWaBtn = document.getElementById('send-code-wa-btn');

    if (generateForm && window.NexusPresence) {
        generateForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const plan = document.getElementById('code-plan-select').value;
            const targetUser = document.getElementById('code-target-user').value;
            const record = window.NexusPresence.generatePremiumCode(plan, targetUser);
            if (!record) return;

            latestCodeEl.textContent = record.code;
            latestBanner.classList.add('show');

            const planLabel = plan.charAt(0).toUpperCase() + plan.slice(1);
            const waText = `Hello${targetUser ? ' ' + targetUser : ''}, your Nexus ${planLabel} Premium payment is confirmed! Your secret activation code is: ${record.code}`;
            sendWaBtn.href = `https://wa.me/?text=${encodeURIComponent(waText)}`;
            renderCodesTable();
        });
    }

    if (copyLatestBtn) {
        copyLatestBtn.addEventListener('click', async () => {
            const code = latestCodeEl.textContent.trim();
            if (navigator.clipboard && code) {
                await navigator.clipboard.writeText(code);
                copyLatestBtn.innerHTML = '<i class="ri-check-line"></i> Copied!';
                setTimeout(() => {
                    copyLatestBtn.innerHTML = '<i class="ri-file-copy-line"></i> Copy Code';
                }, 1500);
            }
        });
    }

    const codesTableBody = document.getElementById('codes-table-body');
    if (codesTableBody) {
        codesTableBody.addEventListener('click', async (e) => {
            const copyBtn = e.target.closest('.copy-code-btn');
            if (copyBtn) {
                const code = copyBtn.dataset.code;
                if (navigator.clipboard && code) {
                    await navigator.clipboard.writeText(code);
                    copyBtn.innerHTML = '<i class="ri-check-line"></i>';
                    setTimeout(() => { copyBtn.innerHTML = '<i class="ri-file-copy-line"></i>'; }, 1200);
                }
                return;
            }
            const delBtn = e.target.closest('.delete-code-btn');
            if (delBtn && window.NexusPresence) {
                window.NexusPresence.deletePremiumCode(delBtn.dataset.code);
                renderCodesTable();
            }
        });
    }

    function renderDashboard() {
        const accounts = getUserAccounts();
        const onlineCount = accounts.filter(a => a.isOnline).length;
        const offlineCount = accounts.length - onlineCount;
        const premiumCount = accounts.filter(a => a.isPremium).length;

        document.getElementById('stat-total-accounts').textContent = accounts.length;
        document.getElementById('stat-online-accounts').textContent = onlineCount;
        document.getElementById('stat-offline-accounts').textContent = offlineCount;
        document.getElementById('stat-premium-accounts').textContent = premiumCount;

        populateTargetUsers(accounts);
        renderAccountsTable(accounts);
        renderEvents();
        renderCodesTable();

        document.getElementById('last-updated-text').textContent =
            'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    // Initial render
    renderDashboard();

    // Instant updates from other tabs/windows via storage & BroadcastChannel
    if (window.NexusPresence) {
        window.NexusPresence.subscribe(renderDashboard);
    }

    // 1-second live refresh for relative "Last Seen" timers & session expirations
    setInterval(renderDashboard, 1000);
});
