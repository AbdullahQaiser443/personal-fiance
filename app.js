// Logic to parse CSV and render dashboard

// 1. Data Parsing
function parseCSV(csv) {
    const lines = csv.trim().split('\n');
    const headers = lines[0].split(',');

    return lines.slice(1).map(line => {
        const values = line.split(',');
        return headers.reduce((obj, header, index) => {
            obj[header.trim()] = values[index].trim();
            return obj;
        }, {});
    });
}

// 2. Data Processing
function processTransactions(transactions) {
    let income = 0;
    let expenses = 0;
    const expenseCategories = {};
    const subscriptionMap = new Map();
    const recurringSubs = [];

    transactions.forEach(t => {
        const amount = parseFloat(t.amount);

        if (t.category === 'Income') {
            income += amount;
        } else {
            expenses += amount;

            // Category grouping for Pie Chart
            if (expenseCategories[t.category]) {
                expenseCategories[t.category] += amount;
            } else {
                expenseCategories[t.category] = amount;
            }

            // Subscription Detection
            // Key: Merchant-Amount
            const key = `${t.merchant}-${t.amount}`;
            if (subscriptionMap.has(key)) {
                subscriptionMap.set(key, subscriptionMap.get(key) + 1);
            } else {
                subscriptionMap.set(key, 1);
            }
        }
    });

    // Identify recurring: If same merchant/amount appears > 1 OR category is Subscription
    // (Improved logic: The prompt explicitly says 'detected subscriptions', implying logic, but also has explicit 'Subscription' category.
    // I will treat 'Subscription' category as confirmed, and others as detected if freq > 1)

    let totalSubCost = 0;
    const uniqueSubs = new Set(); // To avoid double counting cost in the list view for this simple demo

    transactions.forEach(t => {
        const key = `${t.merchant}-${t.amount}`;
        const count = subscriptionMap.get(key);

        // It's a subscription if Category is 'Subscription' OR it appears more than once
        if (t.category === 'Subscription' || count > 1) {
            if (!uniqueSubs.has(key)) {
                // Using the count to project monthly cost?
                // For this dataset, we see Netflix twice (45*2), Spotify twice (20*2). 
                // We should probably list the UNIQUE subscriptions found.
                recurringSubs.push({
                    merchant: t.merchant,
                    amount: parseFloat(t.amount),
                    cycle: count > 1 ? 'Recurring' : 'Monthly',
                    category: t.category
                });
                uniqueSubs.add(key);
                totalSubCost += parseFloat(t.amount); // Adding one instance of the cost representing "Monthly Cost"
            }
        }
    });

    return {
        income,
        expenses,
        expenseCategories,
        recurringSubs,
        totalSubCost,
        transactions
    }; // return latest 
}

// 3. Rendering
function formatCurrency(num) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
}

function renderDashboard() {
    const data = parseCSV(csvData);
    const stats = processTransactions(data);

    // Update Summary Cards
    document.getElementById('total-income').textContent = formatCurrency(stats.income);
    animateValue(document.getElementById('total-income'), 0, stats.income, 1000);

    document.getElementById('total-expenses').textContent = formatCurrency(stats.expenses);
    animateValue(document.getElementById('total-expenses'), 0, stats.expenses, 1000);

    document.getElementById('total-subscriptions').textContent = formatCurrency(stats.totalSubCost);
    document.getElementById('sub-count').textContent = `${stats.recurringSubs.length} Active`;

    // Render Lists
    const subList = document.getElementById('subscription-list');
    stats.recurringSubs.forEach((sub, index) => {
        const li = document.createElement('li');
        li.className = 'list-item';
        li.style.animationDelay = `${index * 100}ms`;
        li.innerHTML = `
            <div class="item-info">
                <span class="item-name">${sub.merchant}</span>
                <span class="item-meta">${sub.category}</span>
            </div>
            <span class="item-amount expense">$${sub.amount}</span>
        `;
        subList.appendChild(li);
    });

    const transList = document.getElementById('transaction-list');
    // Show last 5 transactions
    stats.transactions.slice().reverse().slice(0, 5).forEach((t, index) => {
        const li = document.createElement('li');
        li.className = 'list-item';
        li.style.animationDelay = `${index * 100}ms`;
        li.innerHTML = `
            <div class="item-info">
                <span class="item-name">${t.merchant}</span>
                <span class="item-meta">${t.date}</span>
            </div>
            <span class="item-amount ${t.category === 'Income' ? 'income' : 'expense'}">
                ${t.category === 'Income' ? '+' : '-'} $${t.amount}
            </span>
        `;
        transList.appendChild(li);
    });

    // Charts
    initCharts(stats);
}

function animateValue(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = formatCurrency(progress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

function initCharts(stats) {
    // Pie Chart - Expenses
    const ctxPie = document.getElementById('categoryChart').getContext('2d');
    const categories = Object.keys(stats.expenseCategories);
    const values = Object.values(stats.expenseCategories);

    new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: values,
                backgroundColor: [
                    '#6366f1', // Indigo
                    '#8b5cf6', // Violet
                    '#ec4899', // Pink
                    '#10b981', // Emerald
                    '#f59e0b'  // Amber
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#a1a1aa', font: { family: 'Outfit' } }
                }
            },
            cutout: '70%'
        }
    });

    // Bar Chart - Cash Flow (Mocked for this single month demo, using categories as fallback or mocked weekly)
    // Let's visualize Expense vs Income simply
    const ctxBar = document.getElementById('flowChart').getContext('2d');
    new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: ['Income', 'Expenses'],
            datasets: [{
                label: 'USD',
                data: [stats.income, stats.expenses],
                backgroundColor: ['#10b981', '#ef4444'],
                borderRadius: 8,
                barThickness: 40
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: '#a1a1aa' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#a1a1aa' }
                }
            }
        }
    });
}

document.addEventListener('DOMContentLoaded', renderDashboard);
