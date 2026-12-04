(function () {
    const USERS_KEY = 'nexus_users';
    const CURRENT_USER_KEY = 'nexus_current_user';
    const SESSIONS_KEY = 'nexus_active_sessions';
    const EVENTS_KEY = 'nexus_admin_events';
    const CODES_KEY = 'nexus_premium_codes';
    const USED_CODES_KEY = 'nexus_used_codes';
    const CHANNEL_NAME = 'nexus_presence_channel';
    const HEARTBEAT_MS = 3000;
    const SESSION_TTL_MS = 10000;
    const MAX_EVENTS = 50;
    const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const CODE_SECRET = 'NEXUS-SMITH-2026-KEY';
    const WHATSAPP_NUMBER = '+237 673359909';
    const WHATSAPP_WA_ID = '237673359909';

    const CURRENCY_META = {
        USD: { locale: 'en-US', currency: 'USD', decimals: 2 },
        EUR: { locale: 'de-DE', currency: 'EUR', decimals: 2 },
        GBP: { locale: 'en-GB', currency: 'GBP', decimals: 2 },
        JPY: { locale: 'ja-JP', currency: 'JPY', decimals: 0 },
        XAF: { locale: 'fr-FR', currency: 'XAF', decimals: 0 }
    };

    const PLAN_PRICES = {
        monthly: {
            label: 'Monthly',
            period: '/mo',
            prefix: 'NXM',
            amounts: { USD: 2.99, EUR: 2.79, GBP: 2.39, JPY: 450, XAF: 1800 }
        },
        yearly: {
            label: 'Yearly',
            period: '/yr',
            prefix: 'NXY',
            amounts: { USD: 19.99, EUR: 18.49, GBP: 15.99, JPY: 3000, XAF: 12000 }
        },
        lifetime: {
            label: 'Lifetime',
            period: '/once',
            prefix: 'NXL',
            amounts: { USD: 49.99, EUR: 45.99, GBP: 39.49, JPY: 7500, XAF: 30000 }
        }
    };

    let channel = null;
    try {
        if ('BroadcastChannel' in window) {
            channel = new BroadcastChannel(CHANNEL_NAME);
        }
    } catch (_) {
        channel = null;
    }

    function getTabId() {
        let tabId = sessionStorage.getItem('nexus_tab_id');
        if (!tabId) {
            tabId = (crypto && crypto.randomUUID)
                ? crypto.randomUUID()
                : 'tab_' + Date.now() + '_' + Math.random().toString(36).slice(2);
            sessionStorage.setItem('nexus_tab_id', tabId);
        }
        return tabId;
    }

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function broadcast(type, payload) {
        if (channel) {
            try {
                channel.postMessage({ type, payload, ts: Date.now() });
            } catch (_) {
                // Ignore closed channel errors
            }
        }
    }

    function ensureAdminAccount() {
        const users = readJSON(USERS_KEY, {});
        const existing = users['smith'] || {};
        const now = new Date().toISOString();

        const adminUser = {
            ...existing,
            username: 'smith',
            password: existing.password || 'smith123',
            isAdmin: true,
            isPremium: true,
            premiumPlan: 'unlimited',
            hasCompletedOnboarding: true,
            currency: existing.currency || 'USD',
            baseBalance: existing.baseBalance ?? 0,
            payCycle: existing.payCycle || 'monthly',
            monthlyBudget: existing.monthlyBudget ?? 0,
            createdAt: existing.createdAt || now
        };

        // Always enforce exact admin credentials, permissions, and unlimited premium access
        adminUser.password = 'smith123';
        adminUser.isAdmin = true;
        adminUser.isPremium = true;
        adminUser.premiumPlan = 'unlimited';

        users['smith'] = adminUser;
        writeJSON(USERS_KEY, users);

        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (currentUser && currentUser.username === 'smith') {
            writeJSON(CURRENT_USER_KEY, { ...currentUser, ...adminUser });
        }
    }

    function recordEvent(type, username, detail) {
        if (!username || username === 'smith') return;
        const events = readJSON(EVENTS_KEY, []);
        events.unshift({
            id: Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            type,
            username,
            detail: detail || '',
            timestamp: new Date().toISOString()
        });
        if (events.length > MAX_EVENTS) {
            events.length = MAX_EVENTS;
        }
        writeJSON(EVENTS_KEY, events);
        broadcast('event', { type, username });
    }

    function getPageLabel() {
        const path = window.location.pathname.split('/').pop() || 'index.html';
        const labels = {
            'index.html': 'Dashboard',
            '': 'Dashboard',
            'calendar.html': 'Calendar',
            'analytics.html': 'Smart Analytics',
            'budget.html': 'Budget Intelligence',
            'settings.html': 'Settings',
            'guide.html': 'User Guide',
            'premium.html': 'Premium',
            'admin.html': 'Live Admin'
        };
        return labels[path] || path;
    }

    function pruneAndGetSessions() {
        const sessions = readJSON(SESSIONS_KEY, {});
        const now = Date.now();
        let changed = false;

        Object.keys(sessions).forEach(tabId => {
            if (!sessions[tabId] || (now - sessions[tabId].lastPing) > SESSION_TTL_MS) {
                delete sessions[tabId];
                changed = true;
            }
        });

        if (changed) {
            writeJSON(SESSIONS_KEY, sessions);
        }
        return sessions;
    }

    function pingSession() {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (!currentUser || !currentUser.username) return;

        const tabId = getTabId();
        const sessions = pruneAndGetSessions();
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();

        sessions[tabId] = {
            username: currentUser.username,
            lastPing: nowMs,
            page: getPageLabel()
        };
        writeJSON(SESSIONS_KEY, sessions);

        const users = readJSON(USERS_KEY, {});
        if (users[currentUser.username]) {
            users[currentUser.username].lastSeen = nowIso;
            users[currentUser.username].isOnline = true;
            writeJSON(USERS_KEY, users);
        }

        injectAdminNavLink();
        injectHeaderLogoutControl();
        broadcast('heartbeat', { username: currentUser.username });
    }

    function removeTabSession(markUserOfflineIfLast) {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        const tabId = sessionStorage.getItem('nexus_tab_id');
        const sessions = pruneAndGetSessions();

        if (tabId && sessions[tabId]) {
            delete sessions[tabId];
            writeJSON(SESSIONS_KEY, sessions);
        }

        if (currentUser && currentUser.username) {
            const stillHasSession = Object.values(sessions).some(
                s => s && s.username === currentUser.username
            );
            const users = readJSON(USERS_KEY, {});
            if (users[currentUser.username]) {
                users[currentUser.username].lastSeen = new Date().toISOString();
                if (markUserOfflineIfLast && !stillHasSession) {
                    users[currentUser.username].isOnline = false;
                }
                writeJSON(USERS_KEY, users);
            }
            broadcast('presence', { username: currentUser.username });
        }
    }

    function markLogout(username) {
        if (!username) return;
        const sessions = pruneAndGetSessions();
        Object.keys(sessions).forEach(tabId => {
            if (sessions[tabId] && sessions[tabId].username === username) {
                delete sessions[tabId];
            }
        });
        writeJSON(SESSIONS_KEY, sessions);

        const users = readJSON(USERS_KEY, {});
        if (users[username]) {
            users[username].isOnline = false;
            users[username].lastSeen = new Date().toISOString();
            writeJSON(USERS_KEY, users);
        }
        recordEvent('logout', username, 'Signed out');
        broadcast('logout', { username });
    }

    function recordSignup(username) {
        const users = readJSON(USERS_KEY, {});
        const now = new Date().toISOString();
        if (users[username]) {
            users[username].createdAt = users[username].createdAt || now;
            users[username].lastSeen = now;
            users[username].isOnline = true;
            users[username].isAdmin = false;
            writeJSON(USERS_KEY, users);
        }
        recordEvent('signup', username, 'Created a new account');
        pingSession();
    }

    function recordLogin(username) {
        const users = readJSON(USERS_KEY, {});
        const now = new Date().toISOString();
        if (users[username]) {
            users[username].lastLogin = now;
            users[username].lastSeen = now;
            users[username].isOnline = true;
            writeJSON(USERS_KEY, users);
        }
        recordEvent('login', username, 'Signed in');
        pingSession();
    }

    function getActiveUserSessionsMap() {
        const sessions = pruneAndGetSessions();
        const map = {};
        Object.values(sessions).forEach(s => {
            if (!s || !s.username) return;
            if (!map[s.username] || s.lastPing > map[s.username].lastPing) {
                map[s.username] = s;
            }
        });
        return map;
    }

    function injectAdminNavLink() {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (!currentUser || !currentUser.isAdmin || currentUser.username !== 'smith') return;

        const isCurrent = window.location.pathname.endsWith('admin.html');
        const navMenu = document.querySelector('.sidebar .nav-menu');
        if (navMenu && !navMenu.querySelector('a[href="admin.html"]')) {
            const adminLink = document.createElement('a');
            adminLink.href = 'admin.html';
            adminLink.className = 'nav-item' + (isCurrent ? ' active' : '');
            adminLink.innerHTML = '<i class="ri-shield-user-line"></i> <span>Live Admin</span>';

            const premiumLink = navMenu.querySelector('a[href="premium.html"]');
            if (premiumLink) {
                navMenu.insertBefore(adminLink, premiumLink);
            } else {
                navMenu.appendChild(adminLink);
            }
        }

        const bottomNav = document.querySelector('.bottom-nav');
        if (bottomNav && !bottomNav.querySelector('a[href="admin.html"]')) {
            const mobileAdminLink = document.createElement('a');
            mobileAdminLink.href = 'admin.html';
            mobileAdminLink.className = 'nav-item' + (isCurrent ? ' active' : '');
            mobileAdminLink.title = 'Live Admin';
            mobileAdminLink.innerHTML = '<i class="ri-shield-user-line"></i>';
            bottomNav.appendChild(mobileAdminLink);
        }
    }

    function injectHeaderLogoutControl() {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (!currentUser || !currentUser.username) return;

        const topHeader = document.querySelector('.top-header');
        if (topHeader && !topHeader.querySelector('.header-logout-btn')) {
            const logoutBtn = document.createElement('button');
            logoutBtn.type = 'button';
            logoutBtn.className = 'header-logout-btn js-logout-btn';
            logoutBtn.title = `Log out of ${currentUser.username}`;
            logoutBtn.innerHTML = '<i class="ri-logout-box-r-line"></i> <span>Log Out</span>';

            const headerActions = topHeader.querySelector('.header-actions');
            const userProfile = topHeader.querySelector('.user-profile');
            if (headerActions) {
                headerActions.appendChild(logoutBtn);
            } else if (userProfile) {
                const wrapper = document.createElement('div');
                wrapper.className = 'header-account-controls';
                userProfile.parentNode.insertBefore(wrapper, userProfile);
                wrapper.appendChild(userProfile);
                wrapper.appendChild(logoutBtn);
            } else {
                topHeader.appendChild(logoutBtn);
            }
        }

        const premiumContainer = document.querySelector('.premium-container');
        if (premiumContainer && !premiumContainer.querySelector('.header-logout-btn')) {
            const bar = document.createElement('div');
            bar.style.cssText = 'display:flex; justify-content:flex-end; margin-bottom:1rem;';
            bar.innerHTML = '<button type="button" class="header-logout-btn js-logout-btn"><i class="ri-logout-box-r-line"></i> <span>Log Out</span></button>';
            premiumContainer.insertBefore(bar, premiumContainer.firstChild);
        }

        const guideContainer = document.querySelector('.guide-container');
        if (guideContainer && !guideContainer.querySelector('.header-logout-btn')) {
            const bar = document.createElement('div');
            bar.style.cssText = 'display:flex; justify-content:flex-end; margin-bottom:1rem;';
            bar.innerHTML = '<button type="button" class="header-logout-btn js-logout-btn"><i class="ri-logout-box-r-line"></i> <span>Log Out</span></button>';
            guideContainer.insertBefore(bar, guideContainer.firstChild);
        }
    }

    function performGlobalLogout() {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (currentUser && currentUser.username) {
            markLogout(currentUser.username);
        }
        localStorage.removeItem(CURRENT_USER_KEY);
        window.location.href = 'index.html';
    }

    // Initialize immediately
    ensureAdminAccount();

    document.addEventListener('DOMContentLoaded', () => {
        injectAdminNavLink();
        injectHeaderLogoutControl();
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (currentUser && currentUser.username) {
            pingSession();
        }
    });

    // Periodic heartbeat while page is open
    setInterval(() => {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (currentUser && currentUser.username) {
            pingSession();
        }
    }, HEARTBEAT_MS);

    document.addEventListener('visibilitychange', () => {
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        if (!currentUser || !currentUser.username) return;
        if (document.visibilityState === 'visible') {
            pingSession();
        }
    });

    window.addEventListener('pagehide', () => {
        removeTabSession(true);
    });

    // Capture logout clicks across all pages (sidebar, header, onboarding, settings)
    window.addEventListener('click', (e) => {
        const sidebarLogout = e.target.closest('#logout-btn');
        if (sidebarLogout) {
            const currentUser = readJSON(CURRENT_USER_KEY, null);
            if (currentUser && currentUser.username) {
                markLogout(currentUser.username);
            }
            return;
        }
        const genericLogout = e.target.closest('.js-logout-btn');
        if (genericLogout) {
            e.preventDefault();
            performGlobalLogout();
        }
    }, true);

    function formatPlanPrice(planKey, currencyCode) {
        const plan = PLAN_PRICES[planKey];
        if (!plan) return '';
        const code = CURRENCY_META[currencyCode] ? currencyCode : 'USD';
        const meta = CURRENCY_META[code];
        const amount = plan.amounts[code] ?? plan.amounts.USD;
        return new Intl.NumberFormat(meta.locale, {
            style: 'currency',
            currency: meta.currency,
            minimumFractionDigits: meta.decimals,
            maximumFractionDigits: meta.decimals
        }).format(amount);
    }

    function computeCodeSignature(prefix, nonce, targetScope) {
        const input = `${prefix}:${nonce}:${targetScope}:${CODE_SECRET}`;
        let h1 = 0x811c9dc5;
        let h2 = 0x9e3779b9;
        for (let i = 0; i < input.length; i++) {
            const c = input.charCodeAt(i);
            h1 ^= c;
            h1 = Math.imul(h1, 0x01000193);
            h2 = Math.imul(h2 ^ c, 0x85ebca6b);
        }
        const combined = ((h1 >>> 0) ^ (h2 >>> 0)) >>> 0;
        let sig = '';
        let val = combined;
        for (let i = 0; i < 4; i++) {
            sig += CODE_ALPHABET[val % CODE_ALPHABET.length];
            val = Math.floor(val / CODE_ALPHABET.length) + (i * 7 + 3);
        }
        return sig;
    }

    function generatePremiumCode(planKey, targetUsername) {
        const plan = PLAN_PRICES[planKey];
        if (!plan) return null;

        let nonce = '';
        for (let i = 0; i < 6; i++) {
            nonce += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
        }
        const cleanTarget = (targetUsername || '').trim();
        const scope = cleanTarget ? cleanTarget.toLowerCase() : '*';
        const sig = computeCodeSignature(plan.prefix, nonce, scope);
        const code = `${plan.prefix}-${nonce}-${sig}`;

        const codes = readJSON(CODES_KEY, []);
        const record = {
            code,
            plan: planKey,
            targetUsername: cleanTarget || null,
            createdAt: new Date().toISOString(),
            createdBy: 'smith',
            used: false,
            usedBy: null,
            usedAt: null
        };
        codes.unshift(record);
        writeJSON(CODES_KEY, codes);
        broadcast('codes', { code });
        return record;
    }

    function deletePremiumCode(code) {
        const codes = readJSON(CODES_KEY, []);
        const filtered = codes.filter(c => c.code !== code);
        writeJSON(CODES_KEY, filtered);
        broadcast('codes', { code, deleted: true });
    }

    function redeemPremiumCode(rawCode, username) {
        const normalized = String(rawCode || '').trim().toUpperCase();
        const match = normalized.match(/^(NXM|NXY|NXL)-([A-Z0-9]{6})-([A-Z0-9]{4})$/);
        if (!match) {
            return { ok: false, error: 'Invalid code format. Expected e.g. NXY-XXXXXX-XXXX.' };
        }

        const [, prefix, nonce, sig] = match;
        const planEntry = Object.entries(PLAN_PRICES).find(([, cfg]) => cfg.prefix === prefix);
        if (!planEntry) {
            return { ok: false, error: 'Unrecognized plan code.' };
        }
        const [planKey, planCfg] = planEntry;

        const usedLocally = readJSON(USED_CODES_KEY, []);
        if (usedLocally.includes(normalized)) {
            return { ok: false, error: 'This secret code has already been redeemed.' };
        }

        const codes = readJSON(CODES_KEY, []);
        const storedRecord = codes.find(c => c.code === normalized);

        if (storedRecord) {
            if (storedRecord.used) {
                return { ok: false, error: `This code was already used by ${storedRecord.usedBy || 'another user'}.` };
            }
            if (storedRecord.targetUsername && storedRecord.targetUsername.toLowerCase() !== username.toLowerCase()) {
                return { ok: false, error: `This code is reserved for user "${storedRecord.targetUsername}".` };
            }
            storedRecord.used = true;
            storedRecord.usedBy = username;
            storedRecord.usedAt = new Date().toISOString();
            writeJSON(CODES_KEY, codes);
        } else {
            // Allow verifying codes generated on another browser/device by smith
            const matchesUser = computeCodeSignature(prefix, nonce, username.toLowerCase()) === sig;
            const matchesAny = computeCodeSignature(prefix, nonce, '*') === sig;
            if (!matchesUser && !matchesAny) {
                return { ok: false, error: `Invalid secret code. Please contact ${WHATSAPP_NUMBER} on WhatsApp after payment.` };
            }
        }

        usedLocally.push(normalized);
        writeJSON(USED_CODES_KEY, usedLocally);

        const users = readJSON(USERS_KEY, {});
        const currentUser = readJSON(CURRENT_USER_KEY, null);
        const now = new Date().toISOString();

        if (users[username]) {
            users[username].isPremium = true;
            users[username].premiumPlan = planKey;
            users[username].activatedCode = normalized;
            users[username].premiumActivatedAt = now;
            writeJSON(USERS_KEY, users);
        }
        if (currentUser && currentUser.username === username) {
            const updated = {
                ...currentUser,
                isPremium: true,
                premiumPlan: planKey,
                activatedCode: normalized,
                premiumActivatedAt: now
            };
            writeJSON(CURRENT_USER_KEY, updated);
        }

        recordEvent('premium', username, `Unlocked ${planCfg.label} Premium via secret code`);
        broadcast('codes', { code: normalized, redeemedBy: username });
        return { ok: true, plan: planKey, planLabel: planCfg.label, code: normalized };
    }

    window.NexusPresence = {
        ensureAdminAccount,
        pingSession,
        recordSignup,
        recordLogin,
        markLogout,
        getActiveUserSessionsMap,
        getEvents: () => readJSON(EVENTS_KEY, []),
        getUsers: () => readJSON(USERS_KEY, {}),
        getPremiumCodes: () => readJSON(CODES_KEY, []),
        generatePremiumCode,
        deletePremiumCode,
        redeemPremiumCode,
        formatPlanPrice,
        PLAN_PRICES,
        CURRENCY_META,
        WHATSAPP_NUMBER,
        WHATSAPP_WA_ID,
        subscribe: (callback) => {
            window.addEventListener('storage', (e) => {
                if (
                    e.key === USERS_KEY ||
                    e.key === SESSIONS_KEY ||
                    e.key === EVENTS_KEY ||
                    e.key === CODES_KEY ||
                    (e.key && e.key.startsWith('nexus_expenses_'))
                ) {
                    callback();
                }
            });
            if (channel) {
                channel.addEventListener('message', callback);
            }
        }
    };
})();
