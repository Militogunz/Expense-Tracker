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

    const key = `nexus_expenses_${currentUser.username}`;
    let expenses = JSON.parse(localStorage.getItem(key)) || [];
    
    let currentDate = new Date();
    
    const monthYearText = document.getElementById('calendar-month-year');
    const calendarBody = document.getElementById('calendar-body');
    
    function formatCurrency(amount) {
        return `$${amount.toFixed(2)}`;
    }

    function renderCalendar(date) {
        calendarBody.innerHTML = '';
        
        const year = date.getFullYear();
        const month = date.getMonth();
        
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        monthYearText.textContent = `${monthNames[month]} ${year}`;
        
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        const today = new Date();
        const nextPayDateStr = currentUser.nextPayDate ? currentUser.nextPayDate.split('T')[0] : null;
        
        // Blank cells before month start
        for (let i = 0; i < firstDay; i++) {
            calendarBody.innerHTML += `<div class="calendar-cell" style="opacity: 0.3;"></div>`;
        }
        
        for (let day = 1; day <= daysInMonth; day++) {
            const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            
            const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
            const isPayDate = cellDateStr === nextPayDateStr;
            
            let classNames = 'calendar-cell';
            if (isToday) classNames += ' today';
            if (isPayDate) classNames += ' pay-date';
            
            // Calculate day total
            const dayExpenses = expenses.filter(e => !e.archived && e.date === cellDateStr);
            const dayTotal = dayExpenses.reduce((s, e) => s + e.amount, 0);
            
            let content = `<span class="date-number">${day}</span>`;
            if (isPayDate) content += `<span class="pay-badge">Pay Date</span>`;
            if (dayTotal > 0) content += `<span class="day-total">-${formatCurrency(dayTotal)}</span>`;
            
            calendarBody.innerHTML += `<div class="${classNames}">${content}</div>`;
        }
    }
    
    document.getElementById('prev-month').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar(currentDate);
    });
    
    document.getElementById('next-month').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar(currentDate);
    });

    renderCalendar(currentDate);
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js');
    });
}
