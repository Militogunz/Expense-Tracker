document.addEventListener('DOMContentLoaded', () => {
    let users = JSON.parse(localStorage.getItem('nexus_users')) || {};
    let currentUser = JSON.parse(localStorage.getItem('nexus_current_user')) || null;

    if (!currentUser) {
        window.location.href = 'index.html';
        return;
    }

    const settingsForm = document.getElementById('settings-form');
    const logoutBtn = document.getElementById('logout-btn');
    const userAvatar = document.getElementById('user-avatar');

    // Populate initial data
    document.getElementById('settings-username').value = currentUser.username;
    document.getElementById('settings-currency').value = currentUser.currency || 'USD';
    document.getElementById('settings-balance').value = currentUser.baseBalance || 0;
    document.getElementById('settings-daily-limit').value = currentUser.dailyLimit || '';
    const sessionUsernameEl = document.getElementById('session-username');
    if (sessionUsernameEl) sessionUsernameEl.textContent = currentUser.username;
    userAvatar.src = `https://ui-avatars.com/api/?name=${currentUser.username}&background=3b82f6&color=fff`;

    settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const newUsername = document.getElementById('settings-username').value.trim();
        const newPassword = document.getElementById('settings-password').value;
        const newCurrency = document.getElementById('settings-currency').value;
        const newBalance = parseFloat(document.getElementById('settings-balance').value);
        const newDailyLimit = parseFloat(document.getElementById('settings-daily-limit').value);
        
        if (!newUsername) return;
        
        // If username changed
        if (newUsername !== currentUser.username) {
            if (currentUser.isAdmin || currentUser.username === 'smith') {
                alert('The admin username cannot be changed.');
                document.getElementById('settings-username').value = currentUser.username;
                return;
            }
            if (newUsername.toLowerCase() === 'smith') {
                alert('This username is reserved!');
                return;
            }
            if (users[newUsername]) {
                alert('This username is already taken!');
                return;
            }
            
            // Migrate data
            const oldKey = `nexus_expenses_${currentUser.username}`;
            const newKey = `nexus_expenses_${newUsername}`;
            const existingData = localStorage.getItem(oldKey);
            if (existingData) {
                localStorage.setItem(newKey, existingData);
                localStorage.removeItem(oldKey);
            }
            
            // Remove old user
            delete users[currentUser.username];
            currentUser.username = newUsername;
        }
        
        // Update fields
        if (newPassword) currentUser.password = newPassword;
        currentUser.currency = newCurrency;
        currentUser.baseBalance = newBalance || 0;
        currentUser.dailyLimit = newDailyLimit || 0;
        
        users[currentUser.username] = currentUser;
        
        // Save state
        localStorage.setItem('nexus_users', JSON.stringify(users));
        localStorage.setItem('nexus_current_user', JSON.stringify(currentUser));
        
        alert('Settings saved successfully!');
        const sessionUsernameEl = document.getElementById('session-username');
        if (sessionUsernameEl) sessionUsernameEl.textContent = currentUser.username;
        if (window.NexusPresence) window.NexusPresence.pingSession();
        userAvatar.src = `https://ui-avatars.com/api/?name=${currentUser.username}&background=3b82f6&color=fff`;
        document.getElementById('settings-password').value = '';
    });

    function performLogout(e) {
        e.preventDefault();
        if (window.NexusPresence && currentUser) {
            window.NexusPresence.markLogout(currentUser.username);
        }
        localStorage.removeItem('nexus_current_user');
        window.location.href = 'index.html';
    }

    logoutBtn.addEventListener('click', performLogout);
    const settingsLogoutBtn = document.getElementById('settings-logout-btn');
    if (settingsLogoutBtn) {
        settingsLogoutBtn.addEventListener('click', performLogout);
    }

    // Export JSON
    const exportJsonBtn = document.getElementById('export-json-btn');
    if (exportJsonBtn) {
        exportJsonBtn.addEventListener('click', () => {
            if (!currentUser.isPremium && !currentUser.isAdmin) {
                alert('Export JSON is a Premium Feature.');
                return;
            }
            const key = `nexus_expenses_${currentUser.username}`;
            const expenses = JSON.parse(localStorage.getItem(key)) || [];
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(expenses, null, 2));
            const downloadAnchorNode = document.createElement('a');
            downloadAnchorNode.setAttribute("href",     dataStr);
            downloadAnchorNode.setAttribute("download", `nexus_expenses_${currentUser.username}.json`);
            document.body.appendChild(downloadAnchorNode);
            downloadAnchorNode.click();
            downloadAnchorNode.remove();
        });
    }

    // Export PDF
    const exportPdfBtn = document.getElementById('export-pdf-btn');
    if (exportPdfBtn) {
        exportPdfBtn.addEventListener('click', () => {
            if (!currentUser.isPremium && !currentUser.isAdmin) {
                alert('Export PDF is a Premium Feature.');
                return;
            }
            const key = `nexus_expenses_${currentUser.username}`;
            const expenses = JSON.parse(localStorage.getItem(key)) || [];
            
            // Build simple HTML table string
            let htmlStr = `
                <div style="padding: 20px; font-family: sans-serif; color: black; background: white;">
                    <h1 style="color: #3b82f6;">Nexus Financial Statement</h1>
                    <p><b>User:</b> ${currentUser.username}</p>
                    <p><b>Initial Balance:</b> ${currentUser.initialBalance || 0}</p>
                    <hr>
                    <table style="width: 100%; text-align: left; border-collapse: collapse;">
                        <tr style="border-bottom: 2px solid #ccc;">
                            <th>Date</th>
                            <th>Description</th>
                            <th>Category</th>
                            <th>Amount</th>
                        </tr>
            `;
            expenses.forEach(e => {
                htmlStr += `
                    <tr style="border-bottom: 1px solid #eee;">
                        <td style="padding: 8px 0;">${e.date}</td>
                        <td style="padding: 8px 0;">${e.desc}</td>
                        <td style="padding: 8px 0;">${e.category}</td>
                        <td style="padding: 8px 0;">${e.amount}</td>
                    </tr>
                `;
            });
            htmlStr += `</table></div>`;

            const element = document.createElement('div');
            element.innerHTML = htmlStr;

            html2pdf().from(element).save(`nexus_statement_${currentUser.username}.pdf`);
        });
    }

    const joinWorkspaceBtn = document.getElementById('join-workspace-btn');
    if (joinWorkspaceBtn) {
        joinWorkspaceBtn.addEventListener('click', () => {
            const code = document.getElementById('workspace-id').value;
            if (!code) return;
            alert(`Successfully joined shared workspace: ${code}. (Note: As this app runs locally in your browser, this is a mocked feature demonstrating how Group Budget sync would feel).`);
            document.getElementById('workspace-id').value = '';
        });
    }
});
