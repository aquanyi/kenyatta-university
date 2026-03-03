
// Variables are assumed to be global from data.js
// no imports

// FIX: Ensure admin password matches updated default if persisted data is old
if (typeof directors !== 'undefined' && typeof storage !== 'undefined') {
    // ONE-TIME CLEANUP: Clear all students to allow fresh registration
    if (!localStorage.getItem('students_wiped_v1')) {
        if (typeof athletes !== 'undefined') {
            athletes = [];
            storage.save('athletes', athletes);
            // Also clear current user if they are a student
            let curr = storage.load('currentUser');
            if (curr && curr.role === 'student') {
                storage.save('currentUser', null);
                // reloading page to reflect logout would be good but might cause loop if not careful.
                // We will just let the app handle null currentUser on refresh or view switch.
            }
        }
        localStorage.setItem('students_wiped_v1', 'true');
        console.log("System: All students wiped for fresh start.");
    }

    // ADMIN CREDENTIALS PATCH: Ensure admin.ku.ac.ke exists with password 12345
    let adminDir = directors.find(d => d.email === 'admin.ku.ac.ke');
    if (!adminDir) {
        adminDir = { id: Date.now(), name: "Director of Sports", email: "admin.ku.ac.ke", role: "Director of Sports", joined: "2024-01-10", password: "12345", imageUrl: "assets/ku-logo.png" };
        directors.push(adminDir);
        storage.save('directors', directors);
        console.log("Admin account created.");
    } else if (adminDir.password !== '12345') {
        adminDir.password = '12345';
        storage.save('directors', directors);
        console.log("Admin password patch applied.");
    }
}

const app = {
    switchView: function (viewName) {
        const authLayout = document.getElementById('auth-layout');
        const appLayout = document.getElementById('app-layout');

        // AUTH VIEWS
        if (viewName === 'login' || viewName === 'register' || viewName === 'forgot-password') {
            authLayout.style.display = 'block';
            appLayout.style.display = 'none';
            document.getElementById('view-login').style.display = viewName === 'login' ? 'block' : 'none';
            document.getElementById('view-register').style.display = viewName === 'register' ? 'block' : 'none';
            document.getElementById('view-forgot-password').style.display = viewName === 'forgot-password' ? 'block' : 'none';
        }
        // APP VIEWS
        else {
            let activeView = viewName;

            // Route "director" target (Profile Tab) based on role
            if (activeView === 'director' && currentUser) {
                if (currentUser.role === 'student') activeView = 'student-profile';
                else if (currentUser.role === 'referee') activeView = 'referee-profile';
            }

            if (!viewName || viewName === 'app') {
                activeView = 'dashboard';
            }

            // Security Check for administrative sections
            const adminViews = ['director', 'notifications'];
            if (adminViews.includes(activeView)) {
                if (!currentUser || currentUser.role !== 'director') {
                    alert("Access Denied: Administrative access only.");
                    return;
                }
            }

            authLayout.style.display = 'none';
            appLayout.style.display = 'flex';

            // Hide all app views first
            const appViews = ['dashboard', 'athletes', 'sports', 'proposals', 'director', 'events', 'results', 'student-profile', 'notifications', 'referee-profile'];
            appViews.forEach(v => {
                const el = document.getElementById(`view-${v}`);
                if (el) el.style.display = 'none';
            });

            // Show target view
            const target = document.getElementById(`view-${activeView}`);
            if (target) {
                target.style.display = 'block';

                // Handle Dashboard Enhancements
                const dashViews = ['dashboard', 'student-profile', 'director', 'referee-profile'];
                if (dashViews.includes(activeView)) {
                    app.initDashboardAnimations();
                    app.startSlideshow();
                } else {
                    // Stop slideshow when not on a dashboard-like view
                    if (app.slideshowInterval) {
                        clearInterval(app.slideshowInterval);
                        app.slideshowInterval = null;
                    }
                }

                // Track every activity in the system (Now for everyone)
                if (currentUser && viewName !== 'login' && viewName !== 'register') {
                    app.trackActivity(`Viewed ${viewName} page`);
                }

                // Trigger View-Specific Functions
                if (activeView === 'proposals') renderProposals();
                if (activeView === 'director') renderDirectorsList();
                if (activeView === 'dashboard') renderDashboard();
                if (activeView === 'events') renderEvents();
                if (activeView === 'results') renderResults();
                if (activeView === 'sports') renderSports();
                if (activeView === 'athletes') renderAthletesTable();
                if (activeView === 'notifications') {
                    app.renderNotificationsPage();
                }

                // Update dropdowns if viewing management pages
                if (['sports', 'events', 'results', 'athletes', 'proposals'].includes(activeView)) {
                    updateSportDropdowns();
                }

                // Extra Director Dash Rendering
                if (activeView === 'dashboard' && currentUser && currentUser.role === 'director') renderNotificationSection();

                // Simple Fade In
                const inner = target.querySelector('.animate-fade-in');
                if (inner) {
                    inner.style.animation = 'none';
                    inner.offsetHeight; /* trigger reflow */
                    inner.style.animation = null;
                }
            }

            // Update Navigation State
            const navItems = document.querySelectorAll('.nav-item');
            navItems.forEach(nav => {
                if (nav.dataset.target === viewName) {
                    nav.classList.add('active');
                } else {
                    nav.classList.remove('active');
                }
            });

            updateUserProfile();

            // Close notification dropdown
            const dropdown = document.getElementById('notif-dropdown');
            if (dropdown) dropdown.style.display = 'none';
        }
    },

    // --- PROPOSAL FUNCTIONS ---
    approveProposal: function (id) {
        const prop = proposals.find(p => p.id === id);
        if (prop) {
            const reason = prompt("Enter approval remarks (optional):", "Approved as requested.");
            if (reason !== null) {
                prop.status = "Approved";
                prop.reason = reason;

                // AUTO-ADD NEW GAME TO SYSTEM
                if (prop.type === 'New Game' && prop.newGameName) {
                    const gameExists = sports.find(s => s.name.toLowerCase() === prop.newGameName.toLowerCase());

                    if (!gameExists) {
                        // Create new sport entry
                        const newSport = {
                            id: Date.now(),
                            name: prop.newGameName,
                            type: "Team Sport", // Default, can be changed later
                            coach: "To be assigned",
                            captain: prop.submittedBy, // Submitter becomes captain
                            athletes: 1, // The submitter is the first athlete
                            icon: "trophy", // Default icon
                            color: `hsl(${Math.random() * 360}, 70%, 50%)` // Random color
                        };

                        sports.push(newSport);
                        storage.save('sports', sports);

                        // Update the submitter's sport if they're a student
                        const submitter = athletes.find(a => a.email === prop.submittedByEmail);
                        if (submitter) {
                            submitter.sport = prop.newGameName;
                            submitter.event = "Captain"; // Mark as captain
                            storage.save('athletes', athletes);
                        }

                        alert(`✅ Proposal Approved!\n\n${prop.newGameName} has been added to the sports programs.\n${prop.submittedBy} is now the team captain.`);

                        // Notify the submitter
                        if (app.addNotification) {
                            app.addNotification(`🎉 Congratulations! Your new game proposal "${prop.newGameName}" has been approved. You are now the team captain!`, 'proposal_status', prop.submittedByEmail);
                        }
                    } else {
                        alert(`Proposal approved, but ${prop.newGameName} already exists in the system.`);
                    }
                } else {
                    alert("Proposal Approved!");
                }

                storage.save('proposals', proposals);
                renderProposals();
                updateSportDropdowns();

                // Refresh sports view if it's open
                if (typeof renderSports === 'function') {
                    renderSports();
                }
            }
        }
    },

    rejectProposal: function (id) {
        const prop = proposals.find(p => p.id === id);
        if (prop) {
            const reason = prompt("Enter reason for rejection:", "Budget limits.");
            if (reason) {
                prop.status = "Rejected";
                prop.reason = reason;

                // Notify submitter
                app.addNotification(`❌ Your proposal "${prop.title}" was rejected. Reason: ${reason}`, 'proposal_status', prop.submittedByEmail);

                renderProposals();
            }
        }
    },

    submitProposal: function (e) {
        e.preventDefault();
        const form = document.getElementById('new-proposal-form');
        const type = form.querySelector('[name="type"]').value;
        let title = form.querySelector('[name="title"]').value;
        const desc = form.querySelector('[name="desc"]').value;
        const amount = form.querySelector('[name="amount"]').value;
        const sport = form.querySelector('[name="sport"]')?.value || '';

        let newGameName = '';

        // Validation for Existing Sport Proposals
        if (type === 'Existing Sport') {
            const coachApproval = form.querySelector('[name="coach_approval"]')?.checked || false;

            if (!coachApproval) {
                alert("Existing sports proposals must be submitted with approval from the Sports & Games Coach or Captain.");
                return;
            }

            // Check if user is actually a coach or captain for this sport
            if (currentUser.role === 'student') {
                const athlete = athletes.find(a => a.email === currentUser.email);
                const selectedSport = sports.find(s => s.name === sport);

                if (selectedSport) {
                    const isCaptain = selectedSport.captain === currentUser.name ||
                        (athlete && selectedSport.captain === athlete.name);

                    if (!isCaptain && !coachApproval) {
                        alert("You must be the team captain to submit proposals for existing sports.");
                        return;
                    }
                }
            }

            title = `[Existing Sport: ${sport}] ${title}`;
        } else if (type === 'New Game') {
            newGameName = form.querySelector('[name="new_game_name"]').value;
            if (!newGameName) {
                alert("Please enter the name of the new game/sport.");
                return;
            }
            title = `[New Game: ${newGameName}] ${title}`;
        }

        const newProp = {
            id: proposals.length + 1,
            title: title,
            description: desc,
            amount: "KES " + amount,
            status: "Pending",
            submittedBy: currentUser.name,
            submittedByEmail: currentUser.email,
            date: new Date().toISOString().split('T')[0],
            type: type,
            sport: sport || newGameName,
            newGameName: newGameName,
            coachApproval: type === 'Existing Sport' ? form.querySelector('[name="coach_approval"]')?.checked : false
        };

        if (typeof proposals !== 'undefined') {
            proposals.unshift(newProp);
            storage.save('proposals', proposals);
        }

        document.getElementById('proposal-modal').style.display = 'none';
        form.reset();

        // Refresh View if active
        if (typeof renderProposals === 'function') renderProposals();

        // Notify Director
        if (app.addNotification) {
            app.addNotification(`New Proposal: ${title} submitted by ${currentUser.name}`, 'proposal', currentUser.email);
        } else {
            console.warn('Notification system not initialized yet');
        }

        alert("Proposal Submitted Successfully!");
    },

    // --- PRINT REPORT FUNCTIONS ---
    printProposalReport: function (status = 'all') {
        const filteredProposals = status === 'all' ? proposals : proposals.filter(p => p.status === status);

        if (filteredProposals.length === 0) {
            alert(`No ${status === 'all' ? '' : status.toLowerCase()} proposals to print.`);
            return;
        }

        const statusText = status === 'all' ? 'All' : status;
        const currentDate = new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });

        let reportHTML = `
            <div id="print-content" style="padding: 40px; font-family: 'Inter', sans-serif;">
                <div class="print-header">
                    <h1>KENYATTA UNIVERSITY</h1>
                    <h2>Sports Management System</h2>
                    <h3 style="font-size: 16px; margin-top: 16px;">Proposals Report - ${statusText}</h3>
                    <div class="print-meta">
                        Generated on: ${currentDate} | Total Proposals: ${filteredProposals.length}
                    </div>
                </div>

                <table class="print-table">
                    <thead>
                        <tr>
                            <th style="width: 5%;">#</th>
                            <th style="width: 25%;">Title</th>
                            <th style="width: 20%;">Submitted By</th>
                            <th style="width: 10%;">Amount</th>
                            <th style="width: 10%;">Date</th>
                            <th style="width: 10%;">Status</th>
                            <th style="width: 20%;">Remarks</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filteredProposals.map((p, index) => `
                            <tr>
                                <td>${index + 1}</td>
                                <td><strong>${p.title}</strong><br><small style="color: #666;">${p.description}</small></td>
                                <td>${p.submittedBy}<br><small style="color: #666;">${p.submittedByEmail}</small></td>
                                <td><strong>${p.amount}</strong></td>
                                <td>${p.date}</td>
                                <td><span style="padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 700; border: 1px solid #000;">${p.status}</span></td>
                                <td>${p.reason || '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="print-signature-section">
                    <div class="print-signature">
                        <div class="print-signature-line">Prepared By</div>
                        <div style="font-size: 11px; color: #666; margin-top: 4px;">${currentUser.name}</div>
                    </div>
                    <div class="print-signature">
                        <div class="print-signature-line">Approved By</div>
                        <div style="font-size: 11px; color: #666; margin-top: 4px;">Director of Sports</div>
                    </div>
                </div>

                <div class="print-footer">
                    <p>Kenyatta University Sports Management System | ${currentDate}</p>
                    <p style="font-size: 10px; margin-top: 4px;">This is an official document generated electronically.</p>
                </div>
            </div>
        `;

        // Create print window
        const printWindow = window.open('', '_blank', 'width=900,height=700');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Proposals Report - ${statusText}</title>
                <link rel="stylesheet" href="css/print.css">
                <style>
                    body { margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
                    @media print {
                        body { margin: 0; }
                        #print-content { padding: 20px; }
                    }
                </style>
            </head>
            <body>
                ${reportHTML}
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 500);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    printSportRoster: function (sportId) {
        const sport = sports.find(s => s.id === sportId);
        if (!sport) {
            alert('Sport not found.');
            return;
        }

        // Get athletes for this sport
        const sportAthletes = athletes.filter(a => a.sport === sport.name);

        const currentDate = new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });

        let reportHTML = `
            <div id="print-content" style="padding: 40px; font-family: 'Inter', sans-serif;">
                <div class="print-header">
                    <h1>KENYATTA UNIVERSITY</h1>
                    <h2>Sports Management System</h2>
                    <h3 style="font-size: 16px; margin-top: 16px;">${sport.name} - Team Roster</h3>
                    <div class="print-meta">
                        Generated on: ${currentDate} | Total Athletes: ${sportAthletes.length}
                    </div>
                </div>

                <div class="print-section">
                    <h3>Team Information</h3>
                    <table class="print-table" style="margin-bottom: 24px;">
                        <tr>
                            <th style="width: 30%;">Sport Name</th>
                            <td>${sport.name}</td>
                        </tr>
                        <tr>
                            <th>Type</th>
                            <td>${sport.type}</td>
                        </tr>
                        <tr>
                            <th>Coach</th>
                            <td>${sport.coach}</td>
                        </tr>
                        <tr>
                            <th>Captain</th>
                            <td>${sport.captain}</td>
                        </tr>
                        <tr>
                            <th>Total Athletes</th>
                            <td><strong>${sportAthletes.length}</strong></td>
                        </tr>
                    </table>
                </div>

                ${sportAthletes.length > 0 ? `
                    <div class="print-section">
                        <h3>Athletes Roster</h3>
                        <table class="print-table">
                            <thead>
                                <tr>
                                    <th style="width: 5%;">#</th>
                                    <th style="width: 25%;">Name</th>
                                    <th style="width: 15%;">Registration No.</th>
                                    <th style="width: 15%;">Academic Year</th>
                                    <th style="width: 25%;">Email</th>
                                    <th style="width: 15%;">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${sportAthletes.map((athlete, index) => `
                                    <tr>
                                        <td>${index + 1}</td>
                                        <td><strong>${athlete.name}</strong></td>
                                        <td>${athlete.regNo || 'N/A'}</td>
                                        <td>${athlete.year || 'N/A'}</td>
                                        <td style="font-size: 11px;">${athlete.email}</td>
                                        <td>${athlete.status || 'Active'}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                ` : `
                    <div class="print-section">
                        <p style="text-align: center; color: #666; padding: 40px;">No athletes registered for this sport yet.</p>
                    </div>
                `}

                <div class="print-signature-section">
                    <div class="print-signature">
                        <div class="print-signature-line">Coach</div>
                        <div style="font-size: 11px; color: #666; margin-top: 4px;">${sport.coach}</div>
                    </div>
                    <div class="print-signature">
                        <div class="print-signature-line">Director of Sports</div>
                        <div style="font-size: 11px; color: #666; margin-top: 4px;">Official Signature</div>
                    </div>
                </div>

                <div class="print-footer">
                    <p>Kenyatta University Sports Management System | ${currentDate}</p>
                    <p style="font-size: 10px; margin-top: 4px;">This is an official document generated electronically.</p>
                </div>
            </div>
        `;

        // Create print window
        const printWindow = window.open('', '_blank', 'width=900,height=700');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${sport.name} - Team Roster</title>
                <link rel="stylesheet" href="css/print.css">
                <style>
                    body { margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
                    @media print {
                        body { margin: 0; }
                        #print-content { padding: 20px; }
                    }
                </style>
            </head>
            <body>
                ${reportHTML}
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 500);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    printAllSportsReport: function () {
        const currentDate = new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });

        let reportHTML = `
            <div id="print-content" style="padding: 40px; font-family: 'Inter', sans-serif;">
                <div class="print-header">
                    <h1>KENYATTA UNIVERSITY</h1>
                    <h2>Sports Management System</h2>
                    <h3 style="font-size: 16px; margin-top: 16px;">Complete Sports Programs Report</h3>
                    <div class="print-meta">
                        Generated on: ${currentDate} | Total Sports: ${sports.length}
                    </div>
                </div>

                ${sports.map(sport => {
            const sportAthletes = athletes.filter(a => a.sport === sport.name);
            return `
                        <div class="print-section" style="page-break-inside: avoid; margin-bottom: 32px;">
                            <h3>${sport.name}</h3>
                            <table class="print-table" style="margin-bottom: 16px;">
                                <tr>
                                    <th style="width: 25%;">Type</th>
                                    <td>${sport.type}</td>
                                    <th style="width: 25%;">Coach</th>
                                    <td>${sport.coach}</td>
                                </tr>
                                <tr>
                                    <th>Captain</th>
                                    <td>${sport.captain}</td>
                                    <th>Total Athletes</th>
                                    <td><strong>${sportAthletes.length}</strong></td>
                                </tr>
                            </table>

                            ${sportAthletes.length > 0 ? `
                                <table class="print-table">
                                    <thead>
                                        <tr>
                                            <th style="width: 5%;">#</th>
                                            <th style="width: 30%;">Name</th>
                                            <th style="width: 20%;">Reg. No.</th>
                                            <th style="width: 15%;">Year</th>
                                            <th style="width: 30%;">Email</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${sportAthletes.map((athlete, index) => `
                                            <tr>
                                                <td>${index + 1}</td>
                                                <td>${athlete.name}</td>
                                                <td>${athlete.regNo || 'N/A'}</td>
                                                <td>${athlete.year || 'N/A'}</td>
                                                <td style="font-size: 11px;">${athlete.email}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            ` : `
                                <p style="text-align: center; color: #999; padding: 16px; font-size: 12px;">No athletes registered</p>
                            `}
                        </div>
                    `;
        }).join('')}

                <div class="print-footer" style="margin-top: 48px;">
                    <p>Kenyatta University Sports Management System | ${currentDate}</p>
                    <p style="font-size: 10px; margin-top: 4px;">This is an official document generated electronically.</p>
                </div>
            </div>
        `;

        // Create print window
        const printWindow = window.open('', '_blank', 'width=900,height=700');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>All Sports Programs Report</title>
                <link rel="stylesheet" href="css/print.css">
                <style>
                    body { margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
                    @media print {
                        body { margin: 0; }
                        #print-content { padding: 20px; }
                    }
                </style>
            </head>
            <body>
                ${reportHTML}
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                        }, 500);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    printResultsReport: function () {
        let visibleResults = results;
        if (currentUser && currentUser.role === 'student') {
            const student = athletes.find(a => a.email.toLowerCase() === currentUser.email.toLowerCase());
            const mySport = student ? student.sport : null;
            if (mySport) {
                visibleResults = results.filter(r => r.sport === mySport);
            }
        }

        if (visibleResults.length === 0) {
            alert('No results to print.');
            return;
        }

        const currentDate = new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });

        let reportHTML = `
            <div id="print-content" style="padding: 40px; font-family: 'Inter', sans-serif;">
                <div class="print-header">
                    <h1>KENYATTA UNIVERSITY</h1>
                    <h2>Sports Management System</h2>
                    <h3 style="font-size: 16px; margin-top: 16px;">Match Results Report</h3>
                    <div class="print-meta">
                        Generated on: ${currentDate} | Total Records: ${visibleResults.length}
                    </div>
                </div>

                <table class="print-table">
                    <thead>
                        <tr>
                            <th style="width: 5%;">#</th>
                            <th style="width: 30%;">Title</th>
                            <th style="width: 15%;">Date</th>
                            <th style="width: 15%;">Sport</th>
                            <th style="width: 20%;">Winner</th>
                            <th style="width: 15%;">Score</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${visibleResults.map((r, index) => `
                            <tr>
                                <td>${index + 1}</td>
                                <td><strong>${r.title}</strong></td>
                                <td>${r.date}</td>
                                <td>${r.sport}</td>
                                <td>${r.winner}</td>
                                <td>${r.score || '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="print-footer">
                    <p>Kenyatta University Sports Management System | ${currentDate}</p>
                    <p style="font-size: 10px; margin-top: 4px;">This is an official document generated electronically.</p>
                </div>
            </div>
        `;

        const printWindow = window.open('', '_blank', 'width=900,height=700');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Match Results Report</title>
                <link rel="stylesheet" href="css/print.css">
                <style>
                    body { margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
                    @media print {
                        body { margin: 0; }
                        #print-content { padding: 20px; }
                    }
                </style>
            </head>
            <body>
                ${reportHTML}
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                            window.close();
                        }, 500);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    printEventsSchedule: function () {
        let visibleEvents = upcomingEvents;
        if (currentUser && currentUser.role === 'student') {
            const student = athletes.find(a => a.email.toLowerCase() === currentUser.email.toLowerCase());
            const mySport = student ? student.sport : null;
            visibleEvents = upcomingEvents.filter(e => {
                const isGeneral = !e.sport || e.sport === 'General';
                const isMySport = mySport && e.sport === mySport;
                return isGeneral || isMySport;
            });
        }

        if (visibleEvents.length === 0) {
            alert('No upcoming events to print.');
            return;
        }

        const currentDate = new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });

        let reportHTML = `
            <div id="print-content" style="padding: 40px; font-family: 'Inter', sans-serif;">
                <div class="print-header">
                    <h1>KENYATTA UNIVERSITY</h1>
                    <h2>Sports Management System</h2>
                    <h3 style="font-size: 16px; margin-top: 16px;">Events Schedule</h3>
                    <div class="print-meta">
                        Generated on: ${currentDate} | Total Events: ${visibleEvents.length}
                    </div>
                </div>

                <table class="print-table">
                    <thead>
                        <tr>
                            <th style="width: 5%;">#</th>
                            <th style="width: 30%;">Event Title</th>
                            <th style="width: 15%;">Date & Time</th>
                            <th style="width: 25%;">Location</th>
                            <th style="width: 15%;">Sport</th>
                            <th style="width: 10%;">Referee</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${visibleEvents.map((e, index) => `
                            <tr>
                                <td>${index + 1}</td>
                                <td><strong>${e.title}</strong></td>
                                <td>${e.date}<br><small>${e.time || ''}</small></td>
                                <td>${e.location}</td>
                                <td>${e.sport || 'General'}</td>
                                <td>${e.referee || '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="print-footer">
                    <p>Kenyatta University Sports Management System | ${currentDate}</p>
                    <p style="font-size: 10px; margin-top: 4px;">This is an official document generated electronically.</p>
                </div>
            </div>
        `;

        const printWindow = window.open('', '_blank', 'width=900,height=700');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Events Schedule</title>
                <link rel="stylesheet" href="css/print.css">
                <style>
                    body { margin: 0; padding: 0; font-family: 'Inter', sans-serif; }
                    @media print {
                        body { margin: 0; }
                        #print-content { padding: 20px; }
                    }
                </style>
            </head>
            <body>
                ${reportHTML}
                <script>
                    window.onload = function() {
                        setTimeout(function() {
                            window.print();
                            window.close();
                        }, 500);
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    },

    // --- EVENT FUNCTIONS ---
    startAddEvent: function () {
        const select = document.getElementById('event-referee-select');
        if (select) {
            select.innerHTML = '<option value="">-- No Assignment --</option>' +
                referees.map(r => `<option value="${r.email}">${r.name}</option>`).join('');
        }
        document.getElementById('event-modal').style.display = 'flex';
    },

    submitEvent: function (e) {
        e.preventDefault();
        const form = e.target;
        const title = form.querySelector('[name="title"]').value;
        const loc = form.querySelector('[name="location"]').value;
        const date = form.querySelector('[name="date"]').value;
        const time = form.querySelector('[name="time"]').value;

        // Optional capture sport if it was there (it wasn't in the original form view but context suggest general events don't have sport?)
        // Wait, the original code had: const sport = form.querySelector('[name="sport"]').value; BUT the form didn't have a sport field in the snippet I saw!
        // Ah, looking at the snippet again...
        // 730: <input type="text" name="title" ...>
        // 735: <input type="text" name="location" ...>
        // 740: <input type="date" name="date" ...>
        // 744: <input type="time" name="time" ...>
        // There is NO sport field in the modal form I viewed!
        // But the JS `submitEvent` I read had `const sport = form.querySelector('[name="sport"]').value;`
        // Wait, line 287 in JS view says `const sport = form.querySelector('[name="sport"]').value;`
        // If the element doesn't exist, this will throw an error or return null.
        // Let's check if there is a sport field in the HTML I missed.

        let sport = "General";
        const sportSelect = form.querySelector('[name="sport"]');
        if (sportSelect) sport = sportSelect.value;

        const refEmailSelect = form.querySelector('[name="referee_email"]');
        let refName = null;
        let refEmail = null;

        if (refEmailSelect && refEmailSelect.value) {
            refEmail = refEmailSelect.value;
            const ref = referees.find(r => r.email === refEmail);
            if (ref) refName = ref.name;
        }

        const newEvent = {
            id: Date.now(),
            title: title,
            date: date,
            time: time,
            location: loc,
            sport: sport,
            referee: refName,
            refereeEmail: refEmail
        };

        upcomingEvents.push(newEvent);
        storage.save('upcomingEvents', upcomingEvents);

        // Sort by date optional but nice
        upcomingEvents.sort((a, b) => new Date(a.date) - new Date(b.date));

        document.getElementById('event-modal').style.display = 'none';
        form.reset();
        renderEvents();

        // Notify System (Public)
        app.addNotification(`New sports event scheduled: ${title} on ${date}`, 'event', currentUser.email);

        alert("Event Scheduled Successfully!");
    },

    // --- ATHLETE MANAGEMENT FUNCTIONS ---
    startAddAthlete: function () {
        document.getElementById('athlete-modal').style.display = 'flex';
    },

    submitAthlete: function (e) {
        e.preventDefault();
        const form = e.target;
        const name = form.querySelector('[name="name"]').value;
        const email = form.querySelector('[name="email"]').value;
        const regNo = form.querySelector('[name="regNo"]').value;
        const year = form.querySelector('[name="academic_year"]').value;
        const sport = form.querySelector('[name="sport"]').value;
        const event = form.querySelector('[name="event"]').value; // Specific activity/role
        const password = form.querySelector('[name="password"]').value;

        // Check if email already exists
        const exists = athletes.some(a => a.email.toLowerCase() === email.toLowerCase());
        if (exists) {
            alert("Error: This athlete email is already registered.");
            return;
        }

        const newAthlete = {
            id: Date.now(),
            name: name,
            email: email,
            regNo: regNo,
            year: year,
            sport: sport,
            event: event,
            status: "Active",
            password: password
        };

        athletes.push(newAthlete);
        storage.save('athletes', athletes);

        document.getElementById('athlete-modal').style.display = 'none';
        form.reset();
        renderAthletesTable();

        app.addNotification(`Admin registered new athlete: ${name}`, 'registration', currentUser.email);
        alert("Athlete Registered Successfully!");
    },

    deleteAthlete: function (id) {
        if (confirm("Are you sure you want to remove this athlete?")) {
            const idx = athletes.findIndex(a => a.id === id);
            if (idx > -1) {
                athletes.splice(idx, 1);
                storage.save('athletes', athletes);
                renderAthletesTable();
            }
        }
    },



    // --- SPORT MANAGEMENT FUNCTIONS ---
    openEditSport: function (id) {
        const sport = sports.find(s => s.id === id);
        if (!sport) return;

        const isDirector = currentUser && currentUser.role === 'director';

        // Populate Modal
        document.getElementById('edit-sport-name').innerText = sport.name;
        const form = document.getElementById('edit-sport-form');
        form.querySelector('[name="sport_id"]').value = sport.id;

        const coachInput = form.querySelector('[name="coach"]');
        const captainInput = form.querySelector('[name="captain"]');
        const athletesInput = form.querySelector('[name="athletes"]');

        coachInput.value = sport.coach;
        captainInput.value = sport.captain;
        athletesInput.value = sport.athletes || 0;

        // Permissions: Only directors can change coach/captain
        if (!isDirector) {
            coachInput.readOnly = true;
            coachInput.style.background = '#f8f9fa';
            captainInput.readOnly = true;
            captainInput.style.background = '#f8f9fa';

            // Helpful note
            const note = document.createElement('div');
            note.id = 'edit-permission-note';
            note.style.fontSize = '11px';
            note.style.color = 'var(--text-secondary)';
            note.style.marginTop = '-12px';
            note.style.marginBottom = '12px';
            note.innerHTML = '<i class="fas fa-info-circle"></i> As Team Official, you can only update the Team Size.';

            const existingNote = document.getElementById('edit-permission-note');
            if (!existingNote) {
                athletesInput.parentElement.insertBefore(note, athletesInput);
            }
        } else {
            coachInput.readOnly = false;
            coachInput.style.background = 'white';
            captainInput.readOnly = false;
            captainInput.style.background = 'white';

            const existingNote = document.getElementById('edit-permission-note');
            if (existingNote) existingNote.remove();
        }

        document.getElementById('edit-sport-modal').style.display = 'flex';
    },

    updateSportDetails: function (e) {
        e.preventDefault();
        const form = e.target;
        const id = parseInt(form.querySelector('[name="sport_id"]').value);
        const coach = form.querySelector('[name="coach"]').value;
        const captain = form.querySelector('[name="captain"]').value;
        const athletesCount = parseInt(form.querySelector('[name="athletes"]').value) || 0;

        const sport = sports.find(s => s.id === id);
        if (sport) {
            const isDirector = currentUser && currentUser.role === 'director';

            // Only update coach/captain if director
            if (isDirector) {
                sport.coach = coach;
                sport.captain = captain;
            }

            sport.athletes = athletesCount;
            storage.save('sports', sports); // Persist
            renderSports();
            document.getElementById('edit-sport-modal').style.display = 'none';
            alert(`${sport.name} details updated successfully.`);

            app.trackActivity(`Updated details for ${sport.name} (Team Size: ${athletesCount})`);
        }
    },

    submitSport: function (e) {
        e.preventDefault();
        const form = e.target;
        const name = form.querySelector('[name="name"]').value;
        const type = form.querySelector('[name="type"]').value;
        const coach = form.querySelector('[name="coach"]').value;
        const captain = form.querySelector('[name="captain"]').value;
        const icon = form.querySelector('[name="icon"]').value;
        const color = form.querySelector('[name="color"]').value;

        const newSport = {
            id: Date.now(),
            name: name,
            type: type,
            coach: coach,
            captain: captain,
            icon: icon,
            color: color,
            athletes: 0
        };

        sports.push(newSport);
        storage.save('sports', sports);
        renderSports();

        form.reset();
        document.getElementById('sport-modal').style.display = 'none';

        // Notify Director
        app.addNotification(`New sport program initialized: ${name}`, 'info');
        app.trackActivity(`Added new sport: ${name}`);

        alert(`${name} has been added to the sports programs.`);
    },

    startUploadResult: function (id) {
        const evt = upcomingEvents.find(e => e.id === id);
        if (!evt) return;

        const modal = document.getElementById('result-modal');
        const form = document.getElementById('new-result-form');
        if (form) {
            form.querySelector('[name="title"]').value = evt.title || '';
            const sportSelect = form.querySelector('[name="sport"]');
            if (sportSelect) {
                // If sport is available and not 'General', try to select it
                if (evt.sport && evt.sport !== 'General') sportSelect.value = evt.sport;
                else sportSelect.selectedIndex = 0;
            }
            form.querySelector('[name="date"]').value = evt.date || '';
        }
        if (modal) modal.style.display = 'flex';
    },

    // --- RESULT FUNCTIONS ---
    submitResult: function (e) {
        e.preventDefault();
        const form = e.target;
        const title = form.querySelector('[name="title"]').value;
        const sport = form.querySelector('[name="sport"]').value;
        const winner = form.querySelector('[name="winner"]').value;
        const date = form.querySelector('[name="date"]').value;

        const newRes = {
            id: Date.now(),
            title: title,
            sport: sport,
            winner: winner,
            date: date,
            document: "new_uploaded_file.pdf" // mock
        };

        results.unshift(newRes); // Newest first
        document.getElementById('result-modal').style.display = 'none';
        form.reset();
        renderResults();

        // NOTIFY DIRECTOR OF RESULT UPLOAD
        app.addNotification(`Match result uploaded by ${currentUser.name}: ${title} (${sport})`, 'result', currentUser.email);

        // Track this specific action
        app.trackActivity(`Uploaded match result: ${title} (${sport})`);

        alert("Result Uploaded Successfully!");
    },

    // --- DIRECTOR MANAGEMENT FUNCTIONS ---
    removeDirector: function (id) {
        const dir = directors.find(d => d.id === id);
        if (!dir) return;

        if (dir.email === currentUser.email) {
            alert("You cannot remove your own active account while logged in.");
            return;
        }

        if (confirm(`Are you sure you want to remove ${dir.name} from the team?`)) {
            const idx = directors.findIndex(d => d.id === id);
            if (idx > -1) {
                directors.splice(idx, 1);
                storage.save('directors', directors); // Persist removal
            }
            renderDirectorsList();
        }
    },

    startAddDirector: function (e) {
        e.preventDefault();
        const form = e.target;
        const name = form.querySelector('[name="new_name"]').value;
        const email = form.querySelector('[name="new_email"]').value;
        const role = form.querySelector('[name="new_role"]').value;
        const password = form.querySelector('[name="new_password"]').value;
        const imageData = form.querySelector('[name="new_image"]').value;

        if (!name || !email || !password) {
            alert("Please fill in all required fields");
            return;
        }

        // Check if email already exists
        const emailExists = directors.find(d => d.email === email);
        if (emailExists) {
            alert("A director with this email already exists!");
            return;
        }

        const newDir = {
            id: Date.now(),
            name: name,
            email: email,
            role: role,
            password: password,
            imageUrl: imageData || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(name) + '&background=003366&color=fff',
            joined: new Date().toISOString().split('T')[0],
            firstLogin: true // Flag for password change requirement
        };

        directors.push(newDir);
        storage.save('directors', directors);
        renderDirectorsList();

        // Reset and hide form
        form.reset();
        form.style.display = 'none';
        const preview = document.getElementById('director-preview');
        if (preview) preview.style.display = 'none';

        // Show "Register" button again
        const btn = document.querySelector('#view-director button[onclick*="add-director-form"]');
        if (btn) btn.style.display = 'block';

        alert(`${name} has been added as a new Director.\nEmail: ${email}\nInitial Password: ${password}\n\nThey will be prompted to change their password on first login.`);
    },

    updateDirectorProfile: function (e) {
        e.preventDefault();

        // SAFEGUARD: Ensure strictly only director can perform this
        if (currentUser.role !== 'director') {
            alert("Security Alert: Unauthorized attempt to modify director profile.");
            return;
        }

        const form = e.target;
        const name = form.querySelector('[name="name"]').value;
        const dob = form.querySelector('[name="dir_dob"]').value;
        const nationality = form.querySelector('[name="dir_nationality"]').value;
        const country = form.querySelector('[name="dir_country"]').value;
        const county = form.querySelector('[name="dir_county"]').value;
        const town = form.querySelector('[name="dir_town"]').value;
        const imgUrl = form.querySelector('[name="image_url"]').value;
        const imgBase64 = form.querySelector('[name="image_base64"]').value;
        const pass = form.querySelector('[name="password"]').value;
        const confirmPass = form.querySelector('[name="confirm_password"]').value;
        const securityQuestion = form.querySelector('[name="dir_security_question"]').value;
        const securityAnswer = form.querySelector('[name="dir_security_answer"]').value;

        if (pass && pass !== confirmPass) {
            alert("Passwords do not match!");
            return;
        }

        // Update Current User (Session)
        currentUser.name = name;

        // Prioritize uploaded image over URL
        if (imgBase64) {
            currentUser.imageUrl = imgBase64;
        } else if (imgUrl) {
            currentUser.imageUrl = imgUrl;
        }

        storage.save('currentUser', currentUser); // Persist session

        // SYNC: Update the global directors list to reflect changes
        const dirIndex = directors.findIndex(d => d.email === currentUser.email);
        if (dirIndex !== -1) {
            directors[dirIndex].name = name;
            directors[dirIndex].dob = dob;
            directors[dirIndex].nationality = nationality;
            directors[dirIndex].country = country;
            directors[dirIndex].county = county;
            directors[dirIndex].town = town;
            if (imgBase64) {
                directors[dirIndex].imageUrl = imgBase64;
            } else if (imgUrl) {
                directors[dirIndex].imageUrl = imgUrl;
            }
            if (pass) directors[dirIndex].password = pass; // Save new password
            if (securityQuestion) directors[dirIndex].securityQuestion = securityQuestion;
            if (securityAnswer) directors[dirIndex].securityAnswer = securityAnswer.toLowerCase().trim();
            storage.save('directors', directors); // Persist updated list
            renderDirectorsList();
        }

        // Update UI
        updateUserProfile();

        const display = document.querySelector('.director-name-display');
        if (display) display.innerText = name;

        // Clear password fields
        form.querySelector('[name="password"]').value = "";
        form.querySelector('[name="confirm_password"]').value = "";

        alert(`Profile updated successfully!`);
    },

    // --- REFEREE MANAGEMENT FUNCTIONS ---
    startAddReferee: function (e) {
        e.preventDefault();
        const form = e.target;
        const name = form.querySelector('[name="ref_name"]').value;
        const email = form.querySelector('[name="ref_email"]').value;
        const password = form.querySelector('[name="ref_password"]').value;

        if (!name || !email || !password) {
            alert("Please fill in all fields");
            return;
        }

        const newRef = {
            id: Date.now(),
            name: name,
            email: email.toLowerCase(),
            password: password,
            isOneTime: true,
            joined: new Date().toISOString().split('T')[0]
        };

        referees.push(newRef);
        storage.save('referees', referees);
        renderRefereesList();

        form.reset();
        form.style.display = 'none';
        const btn = document.querySelector('#view-director button[onclick*="add-referee-form"]');
        if (btn) btn.style.display = 'block';

        alert(`${name} has been registered as a Referee.`);
    },

    removeReferee: function (id) {
        if (confirm(`Are you sure you want to remove this referee?`)) {
            const idx = referees.findIndex(r => r.id === id);
            if (idx > -1) {
                referees.splice(idx, 1);
                storage.save('referees', referees);
                renderRefereesList();
            }
        }
    },

    updateStudentProfile: function (e) {
        e.preventDefault();
        const form = e.target;
        const name = form.querySelector('[name="student_name"]').value;
        const imgUrl = form.querySelector('[name="student_image_url"]').value;
        const imgBase64 = form.querySelector('[name="student_image_base64"]').value;
        const sport = form.querySelector('[name="student_sport"]').value;
        const dob = form.querySelector('[name="student_dob"]').value;
        const nationality = form.querySelector('[name="student_nationality"]').value;
        const country = form.querySelector('[name="student_country"]').value;
        const county = form.querySelector('[name="student_county"]').value;
        const town = form.querySelector('[name="student_town"]').value;
        const academicLevel = form.querySelector('[name="student_academic_level"]').value;
        const password = form.querySelector('[name="student_password"]').value;
        const securityQuestion = form.querySelector('[name="student_security_question"]').value;
        const securityAnswer = form.querySelector('[name="student_security_answer"]').value;

        const finalImage = imgBase64 || imgUrl || currentUser.imageUrl;

        // Update Current User
        currentUser.name = name;
        currentUser.imageUrl = finalImage;

        // Update Global Athlete Data
        const athlete = athletes.find(a => a.email === currentUser.email);
        if (athlete) {
            athlete.name = name;
            athlete.sport = sport;
            athlete.imageUrl = finalImage;
            athlete.dob = dob;
            athlete.nationality = nationality;
            athlete.country = country;
            athlete.county = county;
            athlete.town = town;
            athlete.academicLevel = academicLevel;
            if (password && password.trim() !== '') {
                athlete.password = password;
            }
            if (securityQuestion) athlete.securityQuestion = securityQuestion;
            if (securityAnswer) athlete.securityAnswer = securityAnswer.toLowerCase().trim();
        }

        storage.save('currentUser', currentUser);
        storage.save('athletes', athletes);

        updateUserProfile();
        alert("Student Profile updated successfully!");
    },

    updateRefereeProfile: function (e) {
        e.preventDefault();
        const form = e.target;
        const name = form.querySelector('[name="ref_name"]').value;
        const dob = form.querySelector('[name="ref_dob"]').value;
        const nationality = form.querySelector('[name="ref_nationality"]').value;
        const country = form.querySelector('[name="ref_country"]').value;
        const county = form.querySelector('[name="ref_county"]').value;
        const town = form.querySelector('[name="ref_town"]').value;
        const imgUrl = form.querySelector('[name="ref_image_url"]').value;
        const imgBase64 = form.querySelector('[name="ref_image_base64"]').value;
        const pass = form.querySelector('[name="ref_password"]').value;
        const securityQuestion = form.querySelector('[name="ref_security_question"]').value;
        const securityAnswer = form.querySelector('[name="ref_security_answer"]').value;

        // Update Current User
        currentUser.name = name;
        if (imgBase64) {
            currentUser.imageUrl = imgBase64;
        } else if (imgUrl) {
            currentUser.imageUrl = imgUrl;
        }

        // Update Global Referee Data
        const ref = referees.find(r => r.email === currentUser.email);
        if (ref) {
            ref.name = name;
            ref.dob = dob;
            ref.nationality = nationality;
            ref.country = country;
            ref.county = county;
            ref.town = town;
            if (imgBase64) {
                ref.imageUrl = imgBase64;
            } else if (imgUrl) {
                ref.imageUrl = imgUrl;
            }
            if (pass) ref.password = pass;
            if (securityQuestion) ref.securityQuestion = securityQuestion;
            if (securityAnswer) ref.securityAnswer = securityAnswer.toLowerCase().trim();
        }

        storage.save('currentUser', currentUser);
        storage.save('referees', referees);

        updateUserProfile();
        alert("Referee Profile updated successfully!");
    },

    deleteAthlete: function (id) {
        if (currentUser.role !== 'director') return;
        const athlete = athletes.find(a => a.id === id);
        if (!athlete) return;

        if (confirm(`Are you sure you want to delete ${athlete.name}? This will permanently remove their account.`)) {
            const idx = athletes.findIndex(a => a.id === id);
            if (idx > -1) {
                athletes.splice(idx, 1);
                storage.save('athletes', athletes);
                renderAthletesTable();
                app.addNotification(`Administrator deleted student: ${athlete.name}`);
                alert("Student profile deleted successfully.");
            }
        }
    },

    openEditAthlete: function (id) {
        if (currentUser.role !== 'director') return;
        const athlete = athletes.find(a => a.id === id);
        if (!athlete) return;

        // Populate Modal
        document.getElementById('edit-athlete-name-title').innerText = athlete.name;
        const form = document.getElementById('edit-athlete-form');
        form.querySelector('[name="athlete_id"]').value = athlete.id;
        form.querySelector('[name="name"]').value = athlete.name;
        form.querySelector('[name="email"]').value = athlete.email;
        form.querySelector('[name="regNo"]').value = athlete.regNo;
        form.querySelector('[name="academic_year"]').value = athlete.year || '1st Year';
        form.querySelector('[name="academic_year"]').value = athlete.year || '1st Year';
        form.querySelector('[name="sport"]').value = athlete.sport || 'Not Assigned';
        form.querySelector('[name="event"]').value = athlete.event || '';

        document.getElementById('edit-athlete-modal').style.display = 'flex';
    },

    updateAthleteDetails: function (e) {
        e.preventDefault();
        const form = e.target;
        const id = parseInt(form.querySelector('[name="athlete_id"]').value);
        const name = form.querySelector('[name="name"]').value;
        const email = form.querySelector('[name="email"]').value;
        const regNo = form.querySelector('[name="regNo"]').value;
        const year = form.querySelector('[name="academic_year"]').value;
        const sport = form.querySelector('[name="sport"]').value;
        const event = form.querySelector('[name="event"]').value;

        const athlete = athletes.find(a => a.id === id);
        if (athlete) {
            athlete.name = name;
            athlete.email = email;
            athlete.regNo = regNo;
            athlete.year = year;
            athlete.sport = sport;
            athlete.event = event;

            storage.save('athletes', athletes);
            renderAthletesTable();
            document.getElementById('edit-athlete-modal').style.display = 'none';
            app.addNotification(`Administrator updated details for: ${name}`);
            alert(`Details for ${name} updated successfully.`);
        }
    }
};

// Expose app to global window scope so HTML onclicks work
window.app = app;

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    // Initial Render
    renderDashboard();
    setupNavigation();
    setupAuthHandlers();
    updateSportDropdowns();

    // Default view: If session exists, go straight to dashboard
    if (currentUser) {
        app.switchView('dashboard');
    } else {
        app.switchView('login');
    }
});

// --- HELPER FUNCTIONS ---

function updateUserProfile() {
    if (!currentUser) return;
    const profileBlocks = document.querySelectorAll('.user-profile-light');
    profileBlocks.forEach(block => {
        const nameEl = block.querySelector('.user-name');
        const roleEl = block.querySelector('.user-role');
        const imgEl = block.querySelector('img');

        if (nameEl) nameEl.innerText = currentUser.name;
        if (roleEl) {
            if (currentUser.role === 'director') roleEl.innerText = 'Director of Sports';
            else if (currentUser.role === 'referee') roleEl.innerText = 'Official Referee';
            else {
                const st = athletes.find(a => a.email === currentUser.email);
                roleEl.innerText = st ? (st.event ? `${st.sport} - ${st.event}` : st.sport) : 'Student Athlete';
            }
        }
        if (imgEl) {
            if (currentUser.imageUrl) {
                imgEl.src = currentUser.imageUrl;
            } else {
                // Generic Placeholder if no image uploaded
                imgEl.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser.name)}&background=ccc&color=fff`;
            }
        }
    });

    // Also update director form name/image if on that page
    if (currentUser.role === 'director') {
        const dirNameInput = document.querySelector('input[name="name"]');
        const dirImgInput = document.querySelector('input[name="image_url"]');
        const dirImgPreview = document.querySelector('.director-img-preview');
        const dirNameDisplay = document.querySelector('.director-name-display');

        // New Director inputs
        const dobInput = document.querySelector('input[name="dir_dob"]');
        const nationalityInput = document.querySelector('input[name="dir_nationality"]');
        const countryInput = document.querySelector('input[name="dir_country"]');
        const countyInput = document.querySelector('input[name="dir_county"]');
        const townInput = document.querySelector('input[name="dir_town"]');
        const securityQInput = document.querySelector('select[name="dir_security_question"]');
        const securityAInput = document.querySelector('input[name="dir_security_answer"]');

        if (dirNameInput) dirNameInput.value = currentUser.name;
        if (dirNameDisplay) dirNameDisplay.innerText = currentUser.name;
        if (dirImgInput && currentUser.imageUrl) dirImgInput.value = currentUser.imageUrl;
        if (dirImgPreview && currentUser.imageUrl) dirImgPreview.src = currentUser.imageUrl;

        const dir = directors.find(d => d.email === currentUser.email);
        if (dir) {
            if (dobInput) dobInput.value = dir.dob || '';
            if (nationalityInput) nationalityInput.value = dir.nationality || '';
            if (countryInput) countryInput.value = dir.country || '';
            if (countyInput) countyInput.value = dir.county || '';
            if (townInput) townInput.value = dir.town || '';
            if (securityQInput) securityQInput.value = dir.securityQuestion || '';
            if (securityAInput) securityAInput.value = dir.securityAnswer || '';

            // Update Side Info Card
            const infoCard = document.getElementById('dir-personal-info');
            if (infoCard) {
                infoCard.innerHTML = `
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Date of Birth</span>
                            <span style="font-weight: 600; font-size: 13px;">${dir.dob || 'Not Set'}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Nationality</span>
                            <span style="font-weight: 600; font-size: 13px;">${dir.nationality || 'Not Set'}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Location</span>
                            <span style="font-weight: 600; font-size: 13px; text-align: right;">${dir.town || ''}, ${dir.county || ''} ${dir.country || ''}</span>
                        </div>
                    </div>
                `;
            }
        }
    } else if (currentUser.role === 'student') {
        // Update Student Profile View
        const nameDisplay = document.querySelector('.student-name-display');
        const emailDisplay = document.querySelector('.student-email-display');
        const regDisplay = document.querySelector('.student-reg-display');
        const imgPreviews = document.querySelectorAll('.student-img-preview');

        // Input fields
        const nameInput = document.querySelector('input[name="student_name"]');
        const regNoInput = document.querySelector('input[name="student_regNo"]');
        const dobInput = document.querySelector('input[name="student_dob"]');
        const nationalityInput = document.querySelector('input[name="student_nationality"]');
        const countryInput = document.querySelector('input[name="student_country"]');
        const countyInput = document.querySelector('input[name="student_county"]');
        const townInput = document.querySelector('input[name="student_town"]');
        const academicLevelInput = document.querySelector('select[name="student_academic_level"]');
        const sportInput = document.querySelector('select[name="student_sport"]');
        const securityQInput = document.querySelector('select[name="student_security_question"]');
        const securityAInput = document.querySelector('input[name="student_security_answer"]');

        if (nameDisplay) nameDisplay.innerText = currentUser.name;
        if (emailDisplay) emailDisplay.innerText = currentUser.email;
        if (regDisplay) regDisplay.innerText = currentUser.regNo || 'N/A';
        if (nameInput) nameInput.value = currentUser.name;
        if (regNoInput) regNoInput.value = currentUser.regNo || 'N/A';

        if (currentUser.imageUrl) {
            imgPreviews.forEach(img => img.src = currentUser.imageUrl);
        }

        // Find athlete record for more details
        const athlete = athletes.find(a => a.email === currentUser.email);
        if (athlete) {
            if (sportInput) sportInput.value = athlete.sport || 'Athletics';
            if (dobInput) dobInput.value = athlete.dob || '';
            if (nationalityInput) nationalityInput.value = athlete.nationality || '';
            if (countryInput) countryInput.value = athlete.country || '';
            if (countyInput) countyInput.value = athlete.county || '';
            if (townInput) townInput.value = athlete.town || '';
            if (academicLevelInput) academicLevelInput.value = athlete.academicLevel || 'Undergraduate';
            if (securityQInput) securityQInput.value = athlete.securityQuestion || '';
            if (securityAInput) securityAInput.value = athlete.securityAnswer || '';

            // Update Side Info Card
            const infoCard = document.getElementById('student-personal-info');
            if (infoCard) {
                infoCard.innerHTML = `
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Nationality</span>
                            <span style="font-weight: 600; font-size: 13px;">${athlete.nationality || 'Not Set'}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Academic Level</span>
                            <span style="font-weight: 600; font-size: 13px; color: var(--ku-blue);">${athlete.academicLevel || 'Undergraduate'}</span>
                        </div>
                         <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">DOB</span>
                            <span style="font-weight: 600; font-size: 13px;">${athlete.dob || 'Not Set'}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between;">
                            <span style="color: var(--text-secondary); font-size: 13px;">City/County</span>
                            <span style="font-weight: 600; font-size: 13px; text-align: right;">${athlete.town || ''}, ${athlete.county || ''}</span>
                        </div>
                    </div>
                `;
            }

            // --- POPULATE DYNAMIC STATS ---
            const studentEventsCountEl = document.getElementById('student-stats-events-count');
            const studentMedalsCountEl = document.getElementById('student-stats-medals-count');
            const studentAchievementsListEl = document.getElementById('student-achievements-list');

            if (studentEventsCountEl && studentMedalsCountEl) {
                const mySport = athlete.sport || 'General';
                const myResults = (typeof results !== 'undefined') ? results.filter(r => r.sport === mySport) : [];

                studentEventsCountEl.innerText = myResults.length;

                let medalCount = 0;
                myResults.forEach(r => {
                    const win = r.winner ? r.winner.toLowerCase() : '';
                    const sportLower = mySport.toLowerCase();
                    if (win.includes(sportLower) || win.includes('kenyatta') || win.includes('ku ')) {
                        medalCount++;
                    }
                });
                studentMedalsCountEl.innerHTML = `<i class="fas fa-medal"></i> ${medalCount}`;

                if (studentAchievementsListEl) {
                    if (myResults.length > 0) {
                        studentAchievementsListEl.innerHTML = myResults.map(r => {
                            const isWin = r.winner && (r.winner.toLowerCase().includes(mySport.toLowerCase()) || r.winner.toLowerCase().includes('kenyatta') || r.winner.toLowerCase().includes('ku '));
                            return `
                                <div style="padding: 12px; background: #f8f9fa; border-radius: 8px; border-left: 4px solid var(--ku-blue); display: flex; justify-content: space-between; align-items: center;">
                                    <div>
                                        <div style="font-weight: 700; font-size: 14px;">${r.title}</div>
                                        <div style="font-size: 11px; color: var(--text-secondary);">${r.date} • ${r.sport}</div>
                                    </div>
                                    <div style="text-align: right;">
                                        <div style="font-size: 11px; font-weight: 700; color: ${isWin ? 'var(--success)' : 'var(--text-secondary)'};">
                                            ${isWin ? '🏆 Victory' : 'Participant'}
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('');
                    } else {
                        studentAchievementsListEl.innerHTML = `
                             <div style="font-size: 13px; color: var(--text-secondary); text-align: center; padding: 10px;">
                                No achievements recorded for ${mySport} yet.
                            </div>
                        `;
                    }
                }
            }
        }
    } else if (currentUser.role === 'referee') {
        const nameDisplay = document.querySelector('.referee-name-display');
        const emailDisplay = document.querySelector('.referee-email-display');
        const imgPreview = document.querySelector('.referee-img-preview');
        const nameInput = document.querySelector('input[name="ref_name"]');

        if (nameDisplay) nameDisplay.innerText = currentUser.name;
        if (emailDisplay) emailDisplay.innerText = currentUser.email;
        if (nameInput) nameInput.value = currentUser.name;
        if (imgPreview && currentUser.imageUrl) imgPreview.src = currentUser.imageUrl;

        // Referee inputs
        const dobInput = document.querySelector('input[name="ref_dob"]');
        const nationalityInput = document.querySelector('input[name="ref_nationality"]');
        const countryInput = document.querySelector('input[name="ref_country"]');
        const countyInput = document.querySelector('input[name="ref_county"]');
        const townInput = document.querySelector('input[name="ref_town"]');
        const securityQInput = document.querySelector('select[name="ref_security_question"]');
        const securityAInput = document.querySelector('input[name="ref_security_answer"]');

        const ref = referees.find(r => r.email === currentUser.email);
        if (ref) {
            if (dobInput) dobInput.value = ref.dob || '';
            if (nationalityInput) nationalityInput.value = ref.nationality || '';
            if (countryInput) countryInput.value = ref.country || '';
            if (countyInput) countyInput.value = ref.county || '';
            if (townInput) townInput.value = ref.town || '';
            if (securityQInput) securityQInput.value = ref.securityQuestion || '';
            if (securityAInput) securityAInput.value = ref.securityAnswer || '';

            // Update Side Info Card
            const infoCard = document.getElementById('ref-personal-info');
            if (infoCard) {
                infoCard.innerHTML = `
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #f5f5f5; padding-bottom: 8px;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Nationality</span>
                            <span style="font-weight: 600; font-size: 13px;">${ref.nationality || 'Not Set'}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between;">
                            <span style="color: var(--text-secondary); font-size: 13px;">Location</span>
                            <span style="font-weight: 600; font-size: 13px;">${ref.town || ''}, ${ref.county || ''}, ${ref.country || ''}</span>
                        </div>
                    </div>
                `;
            }
        }
    }

    // Update Profile Nav Item Icon and Text
    const profileNavItem = document.querySelector('.profile-nav-item');
    if (profileNavItem) {
        if (currentUser.role === 'director') {
            profileNavItem.innerHTML = '<i class="fas fa-user-cog"></i> Profile';
            profileNavItem.dataset.target = 'director';
        } else if (currentUser.role === 'referee') {
            profileNavItem.innerHTML = '<i class="fas fa-user-shield"></i> Profile';
            profileNavItem.dataset.target = 'referee-profile';
        } else {
            profileNavItem.innerHTML = '<i class="fas fa-user-circle"></i> Profile';
            profileNavItem.dataset.target = 'student-profile';
        }
    }

    // Nav Visibility for Referee
    const navNotifItem = document.getElementById('nav-notifications');
    if (navNotifItem) {
        navNotifItem.innerHTML = `<i class="fas fa-history"></i> Notifications`;
    }

    const navItems = document.querySelectorAll('.nav-item[data-target]');
    navItems.forEach(item => {
        const target = item.dataset.target;
        if (currentUser.role === 'referee') {
            const allowed = ['dashboard', 'results', 'events', 'referee-profile', 'notifications'];
            item.style.display = allowed.includes(target) ? 'flex' : 'none';
        } else if (currentUser.role === 'student') {
            const allowed = ['dashboard', 'sports', 'events', 'results', 'proposals', 'student-profile', 'notifications'];
            item.style.display = allowed.includes(target) ? 'flex' : 'none';
        } else {
            // Director visibility (show all)
            item.style.display = 'flex';
        }
    });

    if (currentUser.role === 'director') renderRefereesList();

    // Show/Hide Notifications Nav Item for Director
    const navNotif = document.getElementById('nav-notifications');
    const bellContainer = document.getElementById('notification-bell-container');
    const isDirector = currentUser.role === 'director';

    // Show Notifications for everyone
    if (navNotif) navNotif.style.display = 'flex';
    const bellWrapper = document.querySelector('.notifications-wrapper');
    if (bellWrapper) bellWrapper.style.display = 'block';

    const manageBtn = document.getElementById('manage-gallery-btn');
    if (manageBtn) manageBtn.style.display = isDirector ? 'block' : 'none';

    if (isDirector) {
        app.renderNotifications();
        app.renderGalleryManageList();
    } else {
        app.renderNotifications();
    }

    // Athletes View UI Adjustments
    const addAthleteBtn = document.getElementById('add-athlete-btn');
    const athletesPageTitle = document.getElementById('athletes-page-title');
    const athletesPageDesc = document.getElementById('athletes-page-desc');

    if (addAthleteBtn) addAthleteBtn.style.display = isDirector ? 'block' : 'none';
    if (athletesPageTitle) {
        athletesPageTitle.innerText = isDirector ? 'Athletes Management' : (currentUser.role === 'referee' ? 'Official Athletes List' : 'My Athlete Profile');
    }
    if (athletesPageDesc) {
        athletesPageDesc.innerText = isDirector ? 'Manage student athletes and their information' : 'View registration details and department associations.';
    }
}

function setupAuthHandlers() {
    // LOGIN
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        // Clear fields on load
        loginForm.querySelector('[name="login_identifier"]').value = '';
        loginForm.querySelector('[name="login_password"]').value = '';

        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const identifier = loginForm.querySelector('[name="login_identifier"]').value.toLowerCase();
            const password = loginForm.querySelector('[name="login_password"]').value;
            const btn = loginForm.querySelector('button');
            const originalText = btn.innerText;

            btn.innerText = "Authenticating...";

            setTimeout(() => {
                // Mock Role Logic: Search by email or regNo for athletes
                const userAthlete = athletes.find(a => a.email.toLowerCase() === identifier || (a.regNo && a.regNo.toLowerCase() === identifier));
                const userDirector = directors.find(d => d.email.toLowerCase() === identifier);
                const userReferee = referees.find(r => r.email.toLowerCase() === identifier);

                if (userAthlete || userDirector || userReferee) {
                    const targetUser = userAthlete || userDirector || userReferee;

                    // Password Check for all
                    if (targetUser.password && targetUser.password !== password) {
                        alert("Invalid password. Please try again.");
                        loginForm.querySelector('[name="login_password"]').value = '';
                        btn.innerText = originalText;
                        return;
                    }

                    if (userReferee) {
                        // Check for One-Time Password
                        if (userReferee.isOneTime) {
                            const newPass = prompt("This is a one-time password. Please set your new permanent password:");
                            if (!newPass || newPass.trim() === "" || newPass === password) {
                                alert("You must choose a new password to proceed.");
                                btn.innerText = originalText;
                                return;
                            }
                            userReferee.password = newPass;
                            userReferee.isOneTime = false;
                            storage.save('referees', referees);
                            alert("Password updated successfully. You can now log in with your new password.");
                        }

                        currentUser = {
                            name: userReferee.name,
                            role: "referee",
                            email: identifier
                        };

                        // NOTIFY DIRECTOR OF REFEREE LOGIN
                        app.addNotification(`Referee ${userReferee.name} just logged in.`, 'login', userReferee.email);
                        // Start tracking for referee
                        storage.save('session_start_' + userReferee.email, Date.now());
                        storage.save('session_activities_' + userReferee.email, []);
                    } else if (userAthlete) {
                        currentUser = {
                            name: userAthlete.name,
                            role: "student",
                            email: userAthlete.email,
                            regNo: userAthlete.regNo,
                            imageUrl: userAthlete.imageUrl
                        };
                        // NOTIFY DIRECTOR OF LOGIN
                        app.addNotification(`${userAthlete.name} just logged in.`, 'login', userAthlete.email);
                        // Start tracking for student
                        storage.save('session_start_' + userAthlete.email, Date.now());
                        storage.save('session_activities_' + userAthlete.email, []);
                    } else if (userDirector) {
                        // Check for first-time login
                        if (userDirector.firstLogin) {
                            const newPass = prompt("This is your first login. Please set a new password:");
                            if (!newPass || newPass.trim() === "" || newPass === password) {
                                alert("You must choose a new password different from the initial one.");
                                btn.innerText = originalText;
                                return;
                            }
                            const confirmPass = prompt("Confirm your new password:");
                            if (newPass !== confirmPass) {
                                alert("Passwords do not match. Please try logging in again.");
                                btn.innerText = originalText;
                                return;
                            }

                            const q = prompt("For future password recovery, please select a security question (e.g., 'What is your favorite pet?'):");
                            if (!q) {
                                alert("Security question is required for account safety. Please try logging in again.");
                                btn.innerText = originalText;
                                return;
                            }
                            const a = prompt("Enter the answer to your security question:");
                            if (!a) {
                                alert("Security answer is required. Please try logging in again.");
                                btn.innerText = originalText;
                                return;
                            }

                            userDirector.password = newPass;
                            userDirector.securityQuestion = q;
                            userDirector.securityAnswer = a.toLowerCase().trim();
                            userDirector.firstLogin = false;

                            storage.save('directors', directors);
                            alert("Profile security setup complete! You can now access the system.");
                        }

                        currentUser = {
                            name: userDirector.name,
                            role: "director",
                            email: identifier,
                            imageUrl: userDirector.imageUrl || null
                        };
                        app.addNotification(`${userDirector.name} (Director) logged in.`, 'login', identifier);
                    }
                } else {
                    // Provide helpful feedback based on email domain
                    let errorMessage = "Error: No account found with this email.";

                    if (identifier.includes('@')) {
                        if (identifier.endsWith('@students.ku.ac.ke')) {
                            errorMessage += "\n\nThis appears to be a student email. Please register first using the registration form.";
                        } else if (identifier.endsWith('@admin.ku.ac.ke')) {
                            errorMessage += "\n\nAdmin accounts can only be created by existing directors. Please contact the director if you need admin access.";
                        } else if (identifier.endsWith('@referee.ku.ac.ke')) {
                            errorMessage += "\n\nReferee accounts can only be created by directors. Please contact the director if you need referee access.";
                        } else {
                            errorMessage += "\n\nPlease ensure you're using the correct email domain:\n• Students: @students.ku.ac.ke\n• Admins: @admin.ku.ac.ke\n• Referees: @referee.ku.ac.ke";
                        }
                    } else {
                        errorMessage += " Please use your email address to log in.";
                    }

                    alert(errorMessage);
                    loginForm.querySelector('[name="login_password"]').value = '';
                    btn.innerText = originalText;
                    return; // DO NOT create account or switch view
                }

                storage.save('currentUser', currentUser); // Start Session

                // Clear password and identifier on successful login
                loginForm.querySelector('[name="login_password"]').value = '';
                loginForm.querySelector('[name="login_identifier"]').value = '';

                btn.innerText = originalText;
                app.switchView('dashboard');
            }, 800);
        });
    }

    // REGISTER
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = registerForm.querySelector('[name="full_name"]').value;
            const regNo = registerForm.querySelector('[name="reg_no"]').value;
            const email = registerForm.querySelector('[name="email"]').value.toLowerCase();
            const year = registerForm.querySelector('[name="academic_year"]').value;
            const sport = registerForm.querySelector('[name="sport"]').value;
            const password = registerForm.querySelector('[name="password"]').value;
            const confirmPassword = registerForm.querySelector('[name="confirm_password"]').value;
            const profileImage = registerForm.querySelector('[name="profile_image"]').value;
            const securityQuestion = registerForm.querySelector('[name="security_question"]').value;
            const securityAnswer = registerForm.querySelector('[name="security_answer"]').value;

            if (password !== confirmPassword) {
                alert("Passwords do not match!");
                return;
            }

            // VALIDATE EMAIL DOMAIN
            if (!email.endsWith('@students.ku.ac.ke')) {
                if (email.endsWith('@admin.ku.ac.ke')) {
                    alert("Error: Admin accounts cannot be created through student registration.\n\nPlease use your appropriate student email (@students.ku.ac.ke) or contact the director to create an admin account.");
                    return;
                } else if (email.endsWith('@referee.ku.ac.ke')) {
                    alert("Error: Referee accounts cannot be created through student registration.\n\nPlease use your appropriate student email (@students.ku.ac.ke) or contact the director to create a referee account.");
                    return;
                } else {
                    alert("Error: Invalid email domain.\n\nStudent registration requires a valid Kenyatta University student email ending with @students.ku.ac.ke");
                    return;
                }
            }

            // CHECK UNIQUE - Email only
            const emailExists = athletes.some(a => a.email.toLowerCase() === email) ||
                directors.some(d => d.email.toLowerCase() === email) ||
                referees.some(r => r.email.toLowerCase() === email);

            if (emailExists) {
                alert(`Error: The email ${email} is already registered. Please use a different email or log in.`);
                return;
            }

            // Create student record
            const newStudent = {
                id: Date.now(),
                name: name,
                email: email,
                regNo: regNo,
                year: year,
                password: password,
                imageUrl: profileImage || null, // Capture uploaded image
                sport: sport || "Not Assigned",
                status: "Active",
                securityQuestion: securityQuestion,
                securityAnswer: securityAnswer.toLowerCase().trim()
            };
            athletes.push(newStudent);
            storage.save('athletes', athletes);

            currentUser = {
                name: name,
                role: "student",
                email: email,
                regNo: regNo,
                year: year,
                imageUrl: profileImage || null
            };
            storage.save('currentUser', currentUser);

            // NOTIFY DIRECTOR OF NEW REGISTRATION
            app.addNotification(`New Student Registered: ${name}`, 'registration', email);
            // Start tracking
            storage.save('session_start_' + email, Date.now());
            storage.save('session_activities_' + email, []);

            app.switchView('dashboard');
            setTimeout(() => {
                alert(`Welcome, ${name}! Your account has been created and you are now logged in.`);
            }, 100);
        });
    }

    // LOGOUT
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();

            if (currentUser.role === 'student' || currentUser.role === 'referee') {
                const startTime = storage.load('session_start_' + currentUser.email);
                const activities = storage.load('session_activities_' + currentUser.email) || [];

                if (startTime) {
                    const endTime = Date.now();
                    const durationMs = endTime - startTime;
                    const durationMin = Math.round(durationMs / 60000);
                    const durationStr = durationMin > 0 ? `${durationMin} minutes` : 'less than a minute';

                    app.addNotification(`${currentUser.name} logged out.`, 'logout', currentUser.email, {
                        duration: durationStr,
                        activities: activities
                    });
                }

                // Cleanup
                localStorage.removeItem('session_start_' + currentUser.email);
                localStorage.removeItem('session_activities_' + currentUser.email);
            }

            currentUser = null;
            localStorage.removeItem('currentUser');
            app.switchView('login');
        });
    }
}

function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-target]');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetView = item.dataset.target;
            app.switchView(targetView);
        });
    });
}

function renderDashboard() {
    const statsContainer = document.getElementById('stats-grid');
    if (statsContainer) {
        const totalAthletesCount = athletes.length;
        const activeSportsCount = sports.length;
        const upcomingEventsCount = upcomingEvents.length;
        const totalMedalsCount = results.length > 0 ? results.reduce((sum, r) => sum + (r.score ? (parseInt(r.score) || 0) : 0), 0) : 45;

        statsContainer.innerHTML = `
            <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-icon icon-blue"><i class="fas fa-users"></i></div>
                    <i class="fas fa-arrow-up trend-icon"></i>
                </div>
                <div>
                    <div class="stat-label">Total Athletes</div>
                    <div class="stat-value">${totalAthletesCount}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Currently Registered</div>
                </div>
            </div>
             <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-icon icon-green"><i class="fas fa-trophy"></i></div>
                     <i class="fas fa-arrow-up trend-icon"></i>
                </div>
                <div>
                    <div class="stat-label">Active Sports</div>
                    <div class="stat-value">${activeSportsCount}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Ongoing programs</div>
                </div>
            </div>
             <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-icon icon-orange"><i class="fas fa-calendar-alt"></i></div>
                     <i class="fas fa-arrow-up trend-icon"></i>
                </div>
                <div>
                    <div class="stat-label">Upcoming Events</div>
                    <div class="stat-value">${upcomingEventsCount}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Next 30 days</div>
                </div>
            </div>
             <div class="stat-card">
                <div class="stat-header">
                     <div class="stat-icon icon-purple"><i class="fas fa-medal"></i></div>
                      <i class="fas fa-arrow-up trend-icon"></i>
                </div>
                <div>
                    <div class="stat-label">Total Medals</div>
                    <div class="stat-value">${totalMedalsCount}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Recent achievements</div>
                </div>
            </div>
        `;

        if (currentUser && currentUser.role === 'director') {
            renderDirectorDashboardAddons();
        } else {
            const extra = document.getElementById('dashboard-extra-content');
            if (extra) extra.innerHTML = '';
        }
    }
}

function renderDirectorDashboardAddons() {
    const container = document.getElementById('dashboard-extra-content');
    if (!container) return;

    container.innerHTML = `
        <div style="margin-top: 32px; display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
            <div class="stat-card" style="padding: 24px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                    <div>
                        <h3 style="font-size: 18px; font-weight: 700;">Team Management</h3>
                        <p style="font-size: 13px; color: var(--text-secondary);">Quick access to administrator settings.</p>
                    </div>
                    <i class="fas fa-users-cog" style="font-size: 24px; color: var(--ku-blue); opacity: 0.5;"></i>
                </div>
                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <button onclick="window.app.switchView('director'); setTimeout(() => { document.getElementById('add-director-form').style.display = 'block'; document.querySelector('#view-director button[onclick*=\'add-director-form\']').style.display='none'; }, 100);" 
                        style="width: 100%; padding: 12px; background: var(--bg-body); border: 1px solid var(--border-color); border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 12px; color: var(--text-main); font-weight: 600; text-align: left; transition: all 0.2s;">
                        <div style="width: 32px; height: 32px; border-radius: 6px; background: #e8f0fe; color: #1a73e8; display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-plus"></i>
                        </div>
                        Add New Director
                    </button>
                    <button onclick="window.app.switchView('director')" 
                        style="width: 100%; padding: 12px; background: var(--bg-body); border: 1px solid var(--border-color); border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 12px; color: var(--text-main); font-weight: 600; text-align: left; transition: all 0.2s;">
                        <div style="width: 32px; height: 32px; border-radius: 6px; background: #f0f7ff; color: var(--ku-blue); display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-shield-alt"></i>
                        </div>
                        Manage Admin Team (${directors.length})
                    </button>
                </div>
            </div>

            <div class="stat-card" style="padding: 24px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                    <div>
                        <h3 style="font-size: 18px; font-weight: 700;">Official Roles</h3>
                        <p style="font-size: 13px; color: var(--text-secondary);">Manage referees and game officials.</p>
                    </div>
                    <i class="fas fa-user-check" style="font-size: 24px; color: var(--warning); opacity: 0.5;"></i>
                </div>
                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <button onclick="window.app.switchView('director'); setTimeout(() => { document.getElementById('add-referee-form').style.display='block'; document.querySelector('#view-director button[onclick*=\\'add-referee-form\\']').style.display='none'; }, 100);"
                        style="width: 100%; padding: 12px; background: var(--bg-body); border: 1px solid var(--border-color); border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 12px; color: var(--text-main); font-weight: 600; text-align: left; transition: all 0.2s;">
                        <div style="width: 32px; height: 32px; border-radius: 6px; background: #fff8e1; color: #ff8f00; display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-plus"></i>
                        </div>
                        Register New Referee
                    </button>
                    <button onclick="window.app.switchView('director')"
                        style="width: 100%; padding: 12px; background: var(--bg-body); border: 1px solid var(--border-color); border-radius: 8px; cursor: pointer; display: flex; align-items: center; gap: 12px; color: var(--text-main); font-weight: 600; text-align: left; transition: all 0.2s;">
                        <div style="width: 32px; height: 32px; border-radius: 6px; background: #fffde7; color: #fbc02d; display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-user-shield"></i>
                        </div>
                        Manage Referees (${referees.length})
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderProposals() {
    const container = document.getElementById('proposals-list');
    const statusBar = document.getElementById('proposal-status-bar');

    if (!container) return;

    // Filter proposals based on role (students only see their own)
    let visibleProposals = proposals;
    if (currentUser && currentUser.role === 'student') {
        visibleProposals = proposals.filter(p => p.submittedByEmail === currentUser.email);
    }

    const total = visibleProposals.length;
    const approved = visibleProposals.length > 0 ? visibleProposals.filter(p => p.status === 'Approved').length : 0;
    const pending = visibleProposals.length > 0 ? visibleProposals.filter(p => p.status === 'Pending').length : 0;

    if (statusBar) {
        statusBar.innerHTML = `
            <div style="flex: 1; display:flex; gap: 20px;">
                <div style="text-align: center;">
                    <div style="font-size: 20px; font-weight: 700; color: var(--ku-blue);">${total}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Total</div>
                </div>
                <div style="width: 1px; background: var(--border-color);"></div>
                 <div style="text-align: center;">
                    <div style="font-size: 20px; font-weight: 700; color: var(--success);">${approved}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Approved</div>
                </div>
                <div style="width: 1px; background: var(--border-color);"></div>
                 <div style="text-align: center;">
                    <div style="font-size: 20px; font-weight: 700; color: var(--warning);">${pending}</div>
                    <div style="font-size: 12px; color: var(--text-secondary);">Pending</div>
                </div>
            </div>
        `;
    }

    // Show/hide print button based on role
    const printBtn = document.getElementById('print-proposals-btn');
    if (printBtn) {
        printBtn.style.display = (currentUser && currentUser.role === 'director') ? 'inline-flex' : 'none';
    }

    container.innerHTML = visibleProposals.map(p => {
        let badgeColor = 'var(--warning)';
        if (p.status === 'Approved') badgeColor = 'var(--success)';
        if (p.status === 'Rejected') badgeColor = 'var(--error)';

        const isDirector = currentUser.role === 'director';

        return `
            <div class="proposal-card" style="background: white; border-radius: 12px; padding: 20px; border: 1px solid var(--border-color); margin-bottom: 16px; display: flex; justify-content: space-between; align-items: start;">
                <div>
                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                        <span style="font-weight: 700; font-size: 16px;">${p.title}</span>
                         <span class="badge" style="background: ${badgeColor}; color: white; opacity: 1;">${p.status}</span>
                    </div>
                    <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 8px;">${p.description}</p>
                    
                    ${p.reason ? `
                        <div style="background: #f8f9fa; padding: 8px 12px; border-radius: 6px; font-size: 13px; color: var(--text-main); margin-bottom: 8px; border-left: 3px solid ${badgeColor};">
                            <strong>Note:</strong> ${p.reason}
                        </div>
                    ` : ''}

                    <div style="font-size: 12px; color: var(--text-main); font-weight: 600;">
                        ${p.amount} <span style="color: var(--text-secondary); font-weight: 400;">• Submitted by ${p.submittedBy} • ${p.date}</span>
                    </div>
                </div>
                <div style="display: flex; gap: 8px;">
                     ${isDirector && p.status === 'Pending' ? `
                        <button onclick="window.app.approveProposal(${p.id})" style="background: rgba(5, 205, 153, 0.1); color: var(--success); border: none; padding: 8px 16px; border-radius: 8px; cursor: pointer; font-weight: 600;">Approve</button>
                        <button onclick="window.app.rejectProposal(${p.id})" style="background: rgba(238, 93, 80, 0.1); color: var(--error); border: none; padding: 8px 16px; border-radius: 8px; cursor: pointer; font-weight: 600;">Reject</button>
                     ` : ''}
                     ${!isDirector ? '<button style="background: transparent; border: 1px solid var(--border-color); padding: 8px 12px; border-radius: 8px; cursor: pointer; color: var(--text-main);">View</button>' : ''}
                </div>
            </div>
        `;
    }).join('');
}

app.renderNotifications = function () {
    const allNotifications = storage.load('system_notifications') || [];

    // Filter based on role
    let notifications = allNotifications;
    if (currentUser && currentUser.role !== 'director') {
        notifications = allNotifications.filter(n => {
            if (n.type === 'login' && n.userEmail === currentUser.email) return true;
            if (n.type === 'result' || n.type === 'event') return true;
            if (n.type === 'proposal_status' && n.userEmail === currentUser.email) return true;
            return false;
        });
    }

    const unreadCount = notifications.filter(n => n.unread).length;

    // Update Badge
    const badge = document.getElementById('notification-badge');
    if (badge) {
        badge.innerText = unreadCount;
        badge.style.display = unreadCount > 0 ? 'block' : 'none';
    }

    // Update Dropdown List
    const list = document.getElementById('notification-list');
    if (list) {
        if (notifications.length === 0) {
            list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-secondary); font-size: 13px;">No new notifications</div>';
        } else {
            list.innerHTML = notifications.slice(0, 8).map(n => {
                let icon = 'bell';
                if (n.type === 'login') icon = 'sign-in-alt';
                if (n.type === 'logout') icon = 'sign-out-alt';
                if (n.type === 'result') icon = 'trophy';
                if (n.type === 'event') icon = 'calendar-check';
                if (n.type === 'proposal_status') icon = 'file-signature';

                return `
                <div style="padding: 12px 16px; border-bottom: 1px solid var(--border-color); display: flex; gap: 12px; align-items: start; background: ${n.unread ? '#f0f7ff' : 'white'}; cursor: pointer;" onclick="window.app.viewAllNotifications()">
                    <div style="background: var(--ku-blue); color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 14px; flex-shrink: 0;">
                        <i class="fas fa-${icon}"></i>
                    </div>
                    <div>
                        <div style="font-size: 13px; color: var(--text-main); font-weight: ${n.unread ? '700' : '400'}; line-height: 1.4;">${n.text}</div>
                        <div style="font-size: 11px; color: var(--text-secondary); margin-top: 4px;">${n.time}</div>
                    </div>
                </div>
                `;
            }).join('');
        }
    }
};

app.toggleNotifications = function (e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('notification-dropdown');
    if (dropdown) {
        dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
    }
};

app.markAllRead = function (e) {
    if (e) e.stopPropagation();
    let notifications = storage.load('system_notifications') || [];
    notifications.forEach(n => n.unread = false);
    storage.save('system_notifications', notifications);
    app.renderNotifications();
};

app.viewAllNotifications = function () {
    app.switchView('notifications');
    // Hide dropdown
    const dropdown = document.getElementById('notification-dropdown');
    if (dropdown) dropdown.style.display = 'none';
};

// Aliases for backward compatibility
app.updateNotifUI = function () {
    app.renderNotifications();
    if (document.getElementById('view-notifications').style.display !== 'none') {
        app.renderNotificationsPage();
    }
};

function renderEvents() {
    const container = document.getElementById('events-list');
    const addEventBtn = document.getElementById('add-event-btn');

    if (addEventBtn) {
        if (currentUser && currentUser.role === 'director') {
            addEventBtn.style.display = 'block';
        } else {
            addEventBtn.style.display = 'none';
        }
    }

    if (!container) return;

    // Filter events for students: Show their sport + General events (default)
    let visibleEvents = upcomingEvents;
    if (currentUser.role === 'student') {
        const student = athletes.find(a => a.email.toLowerCase() === currentUser.email.toLowerCase());
        const mySport = student ? student.sport : null;
        visibleEvents = upcomingEvents.filter(e => {
            const isGeneral = !e.sport || e.sport === 'General';
            const isMySport = mySport && e.sport === mySport;
            return isGeneral || isMySport;
        });
    }

    if (!visibleEvents || visibleEvents.length === 0) {
        container.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-secondary);">No relevant upcoming events scheduled.</div>';
        return;
    }

    container.innerHTML = visibleEvents.map(evt => {
        const canUploadResult = currentUser.role === 'referee' && evt.refereeEmail && currentUser.email.toLowerCase() === evt.refereeEmail.toLowerCase();

        return `
        <div class="stat-card" style="padding: 0; overflow: hidden; display: flex; flex-direction: column;">
            <div style="background: var(--tech-gradient); height: 6px;"></div>
            <div style="padding: 24px; flex: 1; display: flex; flex-direction: column;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div style="color: var(--text-secondary); font-size: 12px; font-weight: 700; margin-bottom: 8px;">${evt.date} • ${evt.time || 'TBD'}</div>
                    ${currentUser.role === 'director' ? `<button onclick="window.app.deleteEvent(${evt.id})" style="background: transparent; border: none; color: var(--error); cursor: pointer; font-size: 12px;"><i class="fas fa-trash"></i></button>` : ''}
                </div>
                <h3 style="font-size: 18px; margin-bottom: 8px;">${evt.title}</h3>
                <div style="display: flex; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 14px;">
                    <i class="fas fa-map-marker-alt"></i> ${evt.location}
                </div>
                ${evt.sport && evt.sport !== 'General' ? `<div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">Sport: ${evt.sport}</div>` : ''}
                
                <div style="margin-top: auto; padding-top: 16px;">
                    ${evt.referee ?
                `<div style="font-size: 12px; color: var(--ku-blue); display: flex; align-items: center; gap: 6px; background: #e8f0fe; padding: 6px 10px; border-radius: 6px; width: fit-content;">
                            <i class="fas fa-user-shield"></i> Referee: ${evt.referee}
                         </div>` :
                (currentUser.role === 'director' ? '<div style="font-size: 11px; color: var(--text-secondary); font-style: italic;">No referee assigned</div>' : '')
            }
                    
                    ${canUploadResult ?
                `<button onclick="window.app.startUploadResult(${evt.id})" class="btn-dashed" style="margin-top: 12px;">
                            <i class="fas fa-cloud-upload-alt"></i> Upload Result
                         </button>`
                : ''}
                </div>
            </div>
        </div>
    `}).join('');
}

// Duplicate renderAthletesTable removed. Using the enhanced version defined later.

app.deleteEvent = function (id) {
    if (confirm("Cancel this event?")) {
        const idx = upcomingEvents.findIndex(e => e.id === id);
        if (idx > -1) {
            upcomingEvents.splice(idx, 1);
            storage.save('upcomingEvents', upcomingEvents);
            renderEvents();
        }
    }
}

function renderResults() {
    const container = document.getElementById('results-list');
    const addBtn = document.getElementById('add-result-btn');
    if (!container) return;

    // Show upload button for director and referee
    if (addBtn) {
        addBtn.style.display = (currentUser.role === 'director' || currentUser.role === 'referee') ? 'block' : 'none';
    }

    // Filter results for students: Only show games they are involved in (their sport)
    let visibleResults = results;
    if (currentUser.role === 'student') {
        const student = athletes.find(a => a.email.toLowerCase() === currentUser.email.toLowerCase());
        const mySport = student ? student.sport : null;
        visibleResults = results.filter(r => mySport && r.sport === mySport);
    }

    if (!visibleResults || visibleResults.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-secondary); padding: 40px;">No relevant results published yet.</div>';
        return;
    }

    container.innerHTML = visibleResults.map(r => `
        <div class="stat-card" style="display: flex; justify-content: space-between; align-items: center; padding: 20px;">
            <div style="display: flex; gap: 16px; align-items: center;">
                 <div style="background: rgba(46, 91, 255, 0.1); color: var(--ku-blue); width: 48px; height: 48px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 20px; box-shadow: 0 0 10px var(--ku-blue-glow);">
                    <i class="fas fa-trophy"></i>
                </div>
                <div>
                    <h3 style="font-size: 16px; font-weight: 700; margin-bottom: 4px;">${r.title}</h3>
                    <div style="font-size: 13px; color: var(--text-secondary);">
                        <span style="font-weight: 600; color: var(--text-main);">${r.sport}</span> • ${r.date}
                    </div>
                    <div style="margin-top: 6px; font-size: 14px;">
                        <span style="color: var(--success); font-weight: 600;"><i class="fas fa-check-circle"></i> Winner:</span> ${r.winner}
                    </div>
                </div>
            </div>
            <div>
                 <button style="border: var(--glass-border); background: rgba(255,255,255,0.05); padding: 8px 16px; border-radius: 8px; cursor: pointer; color: var(--text-main); font-size: 13px;">
                    <i class="fas fa-file-download" style="margin-right: 6px; color: var(--ku-cyan);"></i> Download PDF
                </button>
            </div>
        </div>
    `).join('');
}

function renderSports() {
    const container = document.getElementById('sports-list');
    if (!container) return;

    if (!sports || sports.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-secondary); padding: 40px; grid-column: 1/-1;">No sports programs initialized.</div>';
        return;
    }

    container.innerHTML = sports.map(s => {
        const isDirector = currentUser && currentUser.role === 'director';
        const isCoach = currentUser && currentUser.name === s.coach;
        const isCaptain = currentUser && currentUser.name === s.captain;
        const canEdit = isDirector || isCoach || isCaptain;

        return `
        <div class="sport-card stat-card" style="padding: 0;">
            <div style="background: ${s.color}; height: 100px; display: flex; align-items: center; padding: 0 24px; color: white; position: relative; box-shadow: inset 0 -20px 40px rgba(0,0,0,0.2);">
                <div>
                    <h3 style="font-size: 20px;">${s.name}</h3>
                    <span style="font-size: 13px; opacity: 0.9;">${s.type}</span>
                </div>
                 <i class="fas fa-${s.icon}" style="position: absolute; right: 24px; font-size: 40px; opacity: 0.2;"></i>
            </div>
            <div style="padding: 24px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 16px;">
                    <span style="color: var(--text-secondary);">Coach</span>
                    <span style="font-weight: 600;">${s.coach}</span>
                </div>
                 <div style="display: flex; justify-content: space-between; margin-bottom: 16px;">
                    <span style="color: var(--text-secondary);">Captain</span>
                    <span style="font-weight: 600;">${s.captain}</span>
                </div>
                 <div style="display: flex; justify-content: space-between; margin-bottom: ${canEdit ? '16px' : '0'};">
                    <span style="color: var(--text-secondary);">Team Size</span>
                    <span style="font-weight: 600;"><i class="fas fa-users"></i> ${s.athletes} athletes</span>
                </div>
                
                ${canEdit ? `
                <div style="display: flex; gap: 8px;">
                    <button onclick="window.app.printSportRoster(${s.id})" style="flex: 1; padding: 10px; border: 1px solid #34a853; background: rgba(52, 168, 83, 0.1); border-radius: 8px; cursor: pointer; color: #34a853; font-weight: 600; font-size: 13px;">
                        <i class="fas fa-print" style="margin-right: 6px;"></i> Print Roster
                    </button>
                    <button onclick="window.app.openEditSport(${s.id})" style="flex: 1; padding: 10px; border: var(--glass-border); background: rgba(255,255,255,0.05); border-radius: 8px; cursor: pointer; color: var(--ku-cyan); font-weight: 600; font-size: 13px;">
                        <i class="fas fa-pen" style="margin-right: 6px;"></i> Edit
                    </button>
                </div>
                ` : ''}
            </div>
        </div>
    `}).join('');
}

function renderDirectorsList() {
    const container = document.getElementById('directors-list');
    if (!container) return;

    if (!directors || directors.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-secondary);">No directors found.</div>';
        return;
    }

    container.innerHTML = directors.map(d => {
        const avatarUrl = d.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(d.name)}&background=003366&color=fff`;

        return `
            <div class="list-item">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <img src="${avatarUrl}" style="width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 1px solid var(--border-color);">
                    <div>
                         <div style="font-weight: 600;">${d.name}</div>
                         <div style="font-size: 11px; color: var(--text-secondary);">${d.role}</div>
                    </div>
                </div>
                ${d.email !== currentUser.email ?
                `<button onclick="window.app.removeDirector(${d.id})" style="color: var(--error); background: transparent; border: none; cursor: pointer; opacity: 0.7;" title="Remove Access"><i class="fas fa-trash"></i></button>` :
                `<span style="font-size: 10px; color: var(--success); background: rgba(5, 205, 153, 0.1); padding: 2px 6px; border-radius: 4px;">You</span>`
            }
            </div>
        `;
    }).join('');
}

function renderRefereesList() {
    const container = document.getElementById('referees-list');
    if (!container) return;

    if (!referees || referees.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-secondary);">No referees registered.</div>';
        return;
    }

    container.innerHTML = referees.map(r => `
        <div class="list-item">
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="width: 32px; height: 32px; background: rgba(0, 245, 155, 0.1); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: var(--success); font-weight: 700;">
                    <i class="fas fa-user-shield" style="font-size: 14px;"></i>
                </div>
                <div>
                     <div style="font-weight: 600;">${r.name}</div>
                     <div style="font-size: 11px; color: var(--text-secondary);">${r.email}</div>
                </div>
            </div>
            <button onclick="window.app.removeReferee(${r.id})" style="color: var(--error); background: transparent; border: none; cursor: pointer; opacity: 0.7;" title="Remove Referee"><i class="fas fa-trash"></i></button>
        </div>
    `).join('');
}

// --- NOTIFICATION SYSTEM ---
app.addNotification = function (text, type = 'info', userEmail = null, extraData = null) {
    let notifications = storage.load('system_notifications') || [];
    notifications.unshift({
        id: Date.now(),
        text: text,
        type: type, // 'login', 'logout', 'registration', 'info'
        userEmail: userEmail,
        extraData: extraData, // { duration: '5 min', activities: [...] }
        time: new Date().toLocaleTimeString(),
        date: new Date().toLocaleDateString(),
        unread: true
    });
    storage.save('system_notifications', notifications.slice(0, 500)); // Keep last 500 for more detailed history
    app.renderNotifications(); // Changed from updateNotifUI to renderNotifications
    if (currentUser.role === 'director') {
        app.updateNotifUI();
    }
};

// Global Password Toggle
window.togglePassword = function (icon) {
    const input = icon.previousElementSibling;
    if (input.type === "password") {
        input.type = "text";
        icon.classList.remove("fa-eye");
        icon.classList.add("fa-eye-slash");
    } else {
        input.type = "password";
        icon.classList.remove("fa-eye-slash");
        icon.classList.add("fa-eye");
    }
};

// Global Image Preview Helper
window.previewRegisterImage = function (input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function (e) {
            const preview = document.getElementById('register-preview');
            if (preview) {
                preview.src = e.target.result;
                preview.style.display = 'block';
            }
            // Set hidden input value
            const hidden = input.form.querySelector('[name="profile_image"]');
            if (hidden) hidden.value = e.target.result;
        }
        reader.readAsDataURL(input.files[0]);
    }
};

app.trackActivity = function (action) {
    if (!currentUser || !currentUser.email) return;

    // Per-user session tracking
    let activities = storage.load('session_activities_' + currentUser.email) || [];
    activities.push({
        action: action,
        time: new Date().toLocaleTimeString()
    });
    storage.save('session_activities_' + currentUser.email, activities);

    // Global Activity Tracking (Director/Admin Level)
    if (typeof app.addNotification === 'function') {
        app.addNotification(`${currentUser.name} (${currentUser.role}): ${action}`, 'info', currentUser.email);
    }
};

app.clearNotifications = function () {
    if (confirm("Are you sure you want to clear all notification logs?")) {
        storage.save('system_notifications', []);
        app.renderNotificationsPage();
        app.renderNotifications();
    }
};

app.renderNotificationsPage = function () {
    const container = document.getElementById('full-notification-list');
    if (!container) return;

    let allNotifications = storage.load('system_notifications') || [];

    // Filter based on role
    let notifications = allNotifications;
    if (currentUser && currentUser.role !== 'director') {
        notifications = allNotifications.filter(n => {
            if (n.type === 'login' && n.userEmail === currentUser.email) return true;
            if (n.type === 'result' || n.type === 'event') return true;
            if (n.type === 'proposal_status' && n.userEmail === currentUser.email) return true;
            return false;
        });
    }

    // Mark these as read
    let changed = false;
    notifications.forEach(n => {
        if (n.unread) {
            n.unread = false;
            changed = true;
        }
    });

    if (changed) {
        storage.save('system_notifications', allNotifications);
        app.renderNotifications(); // Update dropdown/badge
    }

    if (notifications.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-secondary); padding: 40px;">No notifications recorded.</div>';
        return;
    }

    container.innerHTML = notifications.map(n => {
        let icon = 'info-circle';
        let iconColor = 'var(--ku-blue)';

        if (n.type === 'login') { icon = 'sign-in-alt'; iconColor = 'var(--success)'; }
        if (n.type === 'logout') { icon = 'sign-out-alt'; iconColor = 'var(--warning)'; }
        if (n.type === 'registration') { icon = 'user-plus'; iconColor = 'var(--ku-blue)'; }
        if (n.type === 'result') { icon = 'trophy'; iconColor = 'var(--success)'; }
        if (n.type === 'event') { icon = 'calendar-check'; iconColor = 'var(--ku-blue)'; }
        if (n.type === 'proposal_status') { icon = 'file-signature'; iconColor = 'var(--success)'; }

        // Determine if there is historic session data
        const hasExtraData = n.extraData && n.extraData.duration && Array.isArray(n.extraData.activities);

        // Determine if there is live session data (only for logins that haven't been closed by a logout yet)
        let liveDataHtml = '';
        if (!hasExtraData && n.type === 'login' && n.userEmail) {
            const liveActivities = storage.load('session_activities_' + n.userEmail);
            const startTime = storage.load('session_start_' + n.userEmail);
            if (startTime) {
                liveDataHtml = `
                    <div style="background: rgba(46, 91, 255, 0.05); padding: 12px; border-radius: 8px; border-left: 4px solid var(--ku-blue); border: var(--glass-border);">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div style="font-weight: 700; font-size: 13px; color: var(--ku-cyan); margin-bottom: 4px;">Live Session Tracking</div>
                            <span style="font-size: 10px; background: var(--success); color: #000; padding: 2px 6px; border-radius: 4px; text-transform: uppercase; font-weight: 800;">Active Now</span>
                        </div>
                        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">Started at ${new Date(startTime).toLocaleTimeString()}</div>
                        ${(Array.isArray(liveActivities) && liveActivities.length > 0) ? `
                            <div style="margin-top: 8px;">
                                <div style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase;">Recent Actions:</div>
                                <ul style="margin: 4px 0 0 16px; font-size: 12px; color: var(--text-main); list-style-type: circle;">
                                    ${liveActivities.slice().reverse().map(a => `<li>${a.action} (${a.time})</li>`).join('')}
                                </ul>
                            </div>
                        ` : '<div style="font-size: 12px; color: var(--text-secondary); font-style: italic;">No actions recorded yet.</div>'}
                    </div>
                `;
            }
        }

        return `
            <div class="stat-card" style="margin-bottom: 20px; padding: 24px; display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div style="display: flex; gap: 16px; align-items: center;">
                        <div style="background: ${iconColor}22; color: ${iconColor}; width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 18px;">
                            <i class="fas fa-${icon}"></i>
                        </div>
                        <div>
                            <h3 style="font-size: 16px; font-weight: 700; margin-bottom: 2px;">${n.text}</h3>
                            <div style="font-size: 12px; color: var(--text-secondary);">${n.date} at ${n.time}</div>
                        </div>
                    </div>
                </div>
                
                ${hasExtraData ? `
                    <div style="background: var(--bg-body); padding: 12px; border-radius: 8px; border-left: 4px solid var(--warning);">
                        <div style="font-weight: 700; font-size: 13px; color: var(--text-main); margin-bottom: 4px;">Session Summary (Historic)</div>
                        <div style="font-size: 13px; color: var(--text-secondary);">Total Time: <strong>${n.extraData.duration}</strong></div>
                        <div style="margin-top: 8px;">
                            <div style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase;">Activities:</div>
                            <ul style="margin: 4px 0 0 16px; font-size: 12px; color: var(--text-main); list-style-type: circle;">
                                ${n.extraData.activities.map(a => `<li>${a.action} (${a.time})</li>`).join('')}
                            </ul>
                        </div>
                    </div>
                ` : (liveDataHtml ? liveDataHtml : `
                    <div style="font-size: 13px; color: var(--text-secondary); padding: 5px 0;">
                        No further details available for this log.
                    </div>
                `)}
            </div>
        `;
    }).join('');
};

function updateSportDropdowns() {
    const dropdowns = document.querySelectorAll('select[name="sport"]');
    dropdowns.forEach(select => {
        const currentValue = select.value;
        const opts = Array.from(select.options);

        // Find existing non-sport options to preserve them
        const hasGeneral = opts.some(o => o.value === 'General');
        const hasNotAssigned = opts.some(o => o.value === 'Not Assigned');
        const placeholder = opts.find(o => o.value === '');

        let html = '';
        if (placeholder) {
            html += `<option value="">${placeholder.text}</option>`;
        } else if (select.placeholder) {
            html += `<option value="">${select.placeholder}</option>`;
        }

        if (hasNotAssigned) html += '<option value="Not Assigned">Not Assigned</option>';
        if (hasGeneral) html += '<option value="General">General/All</option>';

        // Add all sports from the system
        if (typeof sports !== 'undefined') {
            sports.forEach(s => {
                html += `<option value="${s.name}">${s.name}</option>`;
            });
        }

        select.innerHTML = html;
        if (currentValue) select.value = currentValue;
    });
}

// --- DYNAMIC ATHLETE TABLE ---
function renderAthletesTable() {
    const tbody = document.querySelector('#view-athletes tbody');
    if (!tbody) return;

    if (!athletes || athletes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">No athletes registered yet.</td></tr>';
        return;
    }

    // Filter visibility: Students only see themselves, others see all
    let visibleAthletes = athletes;
    if (currentUser.role === 'student') {
        visibleAthletes = athletes.filter(a => a.email.toLowerCase() === currentUser.email.toLowerCase());
    }

    tbody.innerHTML = visibleAthletes.map(a => `
        <tr>
            <td style="font-weight: 700;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <img src="${a.imageUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(a.name)}&background=ccc&color=fff`}" style="width:30px; height:30px; border-radius:50%;">
                    ${a.name}
                </div>
            </td>
            <td style="color: var(--text-secondary);">${a.regNo}</td>
            <td><span style="background: #e8f0fe; color: #1a73e8; padding: 4px 12px; border-radius: 50px; font-size: 12px; font-weight: 700;">${a.sport || 'Not Assigned'}</span></td>
            <td>${a.year || 'N/A'}</td>
            <td>${a.email}</td>
            <td style="color: #FFD700;"><i class="fas fa-medal"></i> Active</td>
            <td>
                ${currentUser.role === 'director' ? `
                    <i class="fas fa-pen" onclick="window.app.openEditAthlete(${a.id})" style="color: #1a73e8; cursor: pointer; margin-right: 12px;"></i>
                    <i class="fas fa-trash" onclick="window.app.deleteAthlete(${a.id})" style="color: #EE5D50; cursor: pointer;"></i>
                ` : `
                    <span style="color: var(--text-secondary); font-size: 12px;">View Only</span>
                `}
            </td>
        </tr>
    `).join('');
}

// --- DYNAMIC EVENT LISTENERS ---

// Toggle Notification Dropdown
document.addEventListener('click', (e) => {
    const bell = document.getElementById('notification-bell');
    const dropdown = document.getElementById('notif-dropdown');
    if (!bell || !dropdown) return;

    if (bell.contains(e.target)) {
        const isVisible = dropdown.style.display === 'block';
        dropdown.style.display = isVisible ? 'none' : 'block';

        // Mark as read when opening dropdown (optional, but good for UX)
        if (!isVisible) {
            // Optional: Mark as read here or keep them as unread until page viewed
        }
    } else if (!dropdown.contains(e.target)) {
        dropdown.style.display = 'none';
    }
});

// Initialization: Add Mock notifications if empty
document.addEventListener('DOMContentLoaded', () => {
    let notifications = storage.load('system_notifications');
    if (!notifications || notifications.length === 0) {
        app.addNotification("System Initialization Complete", 'info');
        app.addNotification("Director of Sports logged in", 'login', 'admin.ku.ac.ke');
        app.addNotification("James Mwangi updated his profile", 'info');
    }
});

function renderNotificationSection() {
    const dashboard = document.getElementById('view-dashboard');
    if (!dashboard) return;

    let section = document.getElementById('director-notifications-section');
    if (!section) {
        section = document.createElement('div');
        section.id = 'director-notifications-section';
        section.style.marginTop = '32px';
        dashboard.appendChild(section);
    }

    const notifications = storage.load('system_notifications') || [];

    const isShowingAll = dashboard.dataset.showAllNotifications === 'true';

    section.innerHTML = `
        <div class="chart-card" style="width: 100%; border: 1px solid var(--border-color); box-shadow: var(--shadow-sm);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <div class="card-title" style="margin-bottom: 0; display: flex; align-items: center; gap: 10px;">
                    <i class="fas fa-history" style="color: var(--ku-blue);"></i> 
                    System Activity Logs
                </div>
                <div style="display: flex; gap: 16px; align-items: center;">
                    <a href="#" onclick="app.toggleDashboardNotifications(); return false;" style="font-size: 13px; color: var(--text-secondary); font-weight: 600;">
                        <i class="fas fa-${isShowingAll ? 'chevron-up' : 'chevron-down'}"></i> ${isShowingAll ? 'Show Less' : 'Show More'}
                    </a>
                    <a href="#" onclick="app.switchView('notifications'); return false;" style="font-size: 13px; color: var(--ku-blue); font-weight: 700;">
                        Full History <i class="fas fa-external-link-alt"></i>
                    </a>
                </div>
            </div>
            <div style="max-height: ${isShowingAll ? '800px' : '350px'}; overflow-y: auto; transition: all 0.3s ease; border-top: 1px solid var(--border-color);">
                ${notifications.length === 0 ? `
                    <div style="text-align: center; padding: 40px; color: var(--text-secondary);">
                        <i class="fas fa-inbox" style="font-size: 24px; margin-bottom: 12px; display: block; opacity: 0.5;"></i>
                        No recent activity recorded.
                    </div>
                ` :
            (isShowingAll ? notifications : notifications.slice(0, 8)).map(n => {
                let icon = 'bell';
                let color = 'var(--text-secondary)';
                if (n.type === 'login') { icon = 'sign-in-alt'; color = 'var(--success)'; }
                if (n.type === 'logout') { icon = 'sign-out-alt'; color = 'var(--warning)'; }
                if (n.type === 'registration') { icon = 'user-plus'; color = 'var(--ku-blue)'; }
                if (n.type === 'result') { icon = 'trophy'; color = 'var(--success)'; }
                if (n.type === 'event') { icon = 'calendar-check'; color = 'var(--ku-blue)'; }
                if (n.type === 'proposal_status') { icon = 'file-signature'; color = 'var(--success)'; }

                return `
                    <div style="padding: 14px 16px; border-bottom: 1px solid #f8f9fa; display: flex; justify-content: space-between; align-items: flex-start; background: ${n.unread ? '#fdfdfd' : 'white'};">
                        <div style="display: flex; gap: 12px; align-items: center;">
                            <div style="width: 32px; height: 32px; border-radius: 50%; background: ${color}11; color: ${color}; display: flex; align-items: center; justify-content: center; font-size: 14px;">
                                <i class="fas fa-${icon}"></i>
                            </div>
                            <div>
                                <div style="font-size: 14px; color: var(--text-main); font-weight: ${n.unread ? '600' : '400'}; line-height: 1.4;">${n.text}</div>
                                <div style="font-size: 11px; color: var(--text-secondary); margin-top: 2px;">${n.time} ${n.date}</div>
                            </div>
                        </div>
                        ${n.extraData && n.extraData.duration ? `
                             <span style="font-size: 11px; padding: 2px 8px; background: #fff3e0; color: #e65100; border-radius: 4px; border: 1px solid #ffe0b2;">Session: ${n.extraData.duration}</span>
                        ` : ''}
                    </div>
                `;
            }).join('')
        }
            </div>
        </div>
    `;
}

app.toggleDashboardNotifications = function () {
    const dashboard = document.getElementById('view-dashboard');
    if (!dashboard) return;
    const current = dashboard.dataset.showAllNotifications === 'true';
    dashboard.dataset.showAllNotifications = !current;
    renderNotificationSection();
};




// Auto-generate director email from name
window.generateDirectorEmail = function (nameInput) {
    const emailInput = nameInput.closest('form').querySelector('[name=\"new_email\"]');
    if (!emailInput) return;

    const name = nameInput.value.toLowerCase().trim();
    // Remove spaces and special characters
    const cleanName = name.replace(/[^a-z]/g, '');

    if (cleanName) {
        emailInput.value = cleanName + '@admin.ku.ac.ke';
    } else {
        emailInput.value = '';
    }
};

// Preview student profile image for self
window.previewStudentProfileSelf = function (input) {
    const preview = document.querySelector('.student-img-preview');
    const hiddenInput = document.querySelector('input[name="student_image_base64"]');

    if (input.files && input.files[0]) {
        resizeImage(input.files[0], 300, function (base64) {
            if (preview) preview.src = base64;
            if (hiddenInput) hiddenInput.value = base64;
        });
    }
};

// Helper to resize images for localStorage
function resizeImage(file, maxWidth, callback) {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = function (event) {
        const img = new Image();
        img.src = event.target.result;
        img.onload = function () {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            const scaleFactor = maxWidth / img.width;
            canvas.width = maxWidth;
            canvas.height = img.height * scaleFactor;

            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            callback(canvas.toDataURL('image/jpeg', 0.7)); // Compress to 70% quality JPEG
        };
    };
}

// Preview director profile image for self
window.previewDirectorProfileSelf = function (input) {
    const preview = document.querySelector('.director-img-preview');
    const hiddenInput = input.nextElementSibling; // hidden input for base64

    if (input.files && input.files[0]) {
        // Resize before previewing/saving to ensure it fits in localStorage
        resizeImage(input.files[0], 300, function (base64) {
            if (preview) preview.src = base64;
            if (hiddenInput) hiddenInput.value = base64;
        });
    }
};

window.previewDirectorImage = function (input) {
    const preview = document.getElementById('director-preview');
    const hiddenInput = input.nextElementSibling; // hidden input for base64

    if (input.files && input.files[0]) {
        resizeImage(input.files[0], 300, function (base64) {
            if (preview) preview.src = base64;
            if (hiddenInput) hiddenInput.value = base64;
        });
    }
};


// Preview referee profile image for self
window.previewRefereeProfileSelf = function (input) {
    const preview = document.querySelector('.referee-img-preview');
    const hiddenInput = input.nextElementSibling; // hidden input for base64

    if (input.files && input.files[0]) {
        resizeImage(input.files[0], 300, function (base64) {
            if (preview) preview.src = base64;
            if (hiddenInput) hiddenInput.value = base64;
        });
    }
};

// --- Gallery & Animation Extensions ---

app.initDashboardAnimations = function () {
    const container = document.getElementById('dashboard-bg-animations');
    if (!container) return;
    container.innerHTML = '';

    const icons = ['futbol', 'basketball-ball', 'volleyball-ball', 'football-ball', 'running', 'swimmer'];
    const colors = ['#1a73e8', '#FFD700', '#2E7D32']; // blue, gold, green

    for (let i = 0; i < 15; i++) {
        const ball = document.createElement('div');
        ball.className = 'animated-ball';
        const icon = icons[Math.floor(Math.random() * icons.length)];
        const color = colors[Math.floor(Math.random() * colors.length)];

        ball.innerHTML = `<i class="fas fa-${icon}" style="color: ${color}; font-size: ${20 + Math.random() * 40}px;"></i>`;
        ball.style.left = Math.random() * 100 + 'vw';
        ball.style.top = Math.random() * 100 + 'vh';
        ball.style.animationDuration = (15 + Math.random() * 25) + 's';
        ball.style.animationDelay = (Math.random() * -20) + 's';

        container.appendChild(ball);
    }
};

app.handleGalleryUpload = function (event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    let loaded = 0;
    const newImages = [];
    Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = function (e) {
            newImages.push({
                id: Date.now() + Math.random(),
                url: e.target.result
            });
            loaded++;
            if (loaded === files.length) {
                gallery = [...gallery, ...newImages];
                storage.save('gallery', gallery);
                app.renderGalleryManageList();
                alert("Images added to dashboard slideshow.");
            }
        };
        reader.readAsDataURL(file);
    });
};

app.renderGalleryManageList = function () {
    const container = document.getElementById('gallery-manage-list');
    if (!container) return;

    if (!gallery || gallery.length === 0) {
        container.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-secondary); font-size: 12px; padding: 10px;">No images in gallery.</div>';
        return;
    }

    container.innerHTML = gallery.map(img => `
        <div class="gallery-item">
            <img src="${img.url}">
            <button class="remove-btn" onclick="window.app.removeGalleryImage(${img.id})"><i class="fas fa-times"></i></button>
        </div>
    `).join('');
};

app.removeGalleryImage = function (id) {
    if (confirm("Remove this image from the slideshow?")) {
        gallery = gallery.filter(img => img.id !== id);
        storage.save('gallery', gallery);
        app.renderGalleryManageList();
    }
};

app.startSlideshow = function () {
    const containers = [
        document.getElementById('dashboard-slideshow'),
        document.getElementById('student-slideshow')
    ].filter(c => c !== null);

    if (containers.length === 0) return;

    if (!gallery || gallery.length === 0) {
        containers.forEach(container => {
            container.innerHTML = `
                <div class="slideshow-placeholder" style="height: 100%; display: flex; align-items: center; justify-content: center; background: #f0f2f5; color: var(--text-secondary);">
                    <div style="text-align: center;">
                        <i class="fas fa-images" style="font-size: 48px; opacity: 0.2; margin-bottom: 10px;"></i>
                        <p>No images uploaded yet.</p>
                    </div>
                </div>
            `;
        });
        return;
    }

    let currentIdx = 0;
    containers.forEach(container => {
        container.innerHTML = gallery.map((img, idx) => `
            <img src="${img.url}" class="${idx === 0 ? 'active' : ''}">
        `).join('');
    });

    if (gallery.length > 1) {
        if (app.slideshowInterval) clearInterval(app.slideshowInterval);
        app.slideshowInterval = setInterval(() => {
            containers.forEach(container => {
                const images = container.querySelectorAll('img');
                if (images.length === 0) return;
                images[currentIdx].classList.remove('active');
            });

            currentIdx = (currentIdx + 1) % gallery.length;

            containers.forEach(container => {
                const images = container.querySelectorAll('img');
                if (images[currentIdx]) images[currentIdx].classList.add('active');
            });
        }, 5000);
    }
};

// --- PASSWORD RECOVERY LOGIC ---
let recoveryUser = null;
let recoveryType = ''; // 'athlete', 'director', 'referee'

app.handleRecoveryStep1 = function (e) {
    e.preventDefault();
    const id = e.target.querySelector('[name="recovery_id"]').value.toLowerCase().trim();

    // Search in all user lists
    const athlete = (typeof athletes !== 'undefined') ? athletes.find(a => a.email.toLowerCase() === id || a.regNo.toLowerCase() === id) : null;
    const director = (typeof directors !== 'undefined') ? directors.find(d => d.email.toLowerCase() === id) : null;
    const referee = (typeof referees !== 'undefined') ? referees.find(r => r.email.toLowerCase() === id) : null;

    if (athlete) {
        recoveryUser = athlete;
        recoveryType = 'athlete';
    } else if (director) {
        recoveryUser = director;
        recoveryType = 'director';
    } else if (referee) {
        recoveryUser = referee;
        recoveryType = 'referee';
    } else {
        alert("No account found with that identifier.");
        return;
    }

    if (!recoveryUser.securityQuestion) {
        alert("This account does not have a security question set. Please contact the director for a manual password reset.");
        return;
    }

    // Show Step 2
    document.getElementById('recovery-step-1').style.display = 'none';
    document.getElementById('recovery-step-2').style.display = 'block';
    document.getElementById('display-security-question').innerText = recoveryUser.securityQuestion;
};

app.handleRecoveryStep2 = function (e) {
    e.preventDefault();
    const answer = e.target.querySelector('[name="recovery_answer"]').value.toLowerCase().trim();

    if (answer === recoveryUser.securityAnswer) {
        // Show Step 3
        document.getElementById('recovery-step-2').style.display = 'none';
        document.getElementById('recovery-step-3').style.display = 'block';
    } else {
        alert("Incorrect answer. Please try again.");
    }
};

app.handleRecoveryStep3 = function (e) {
    e.preventDefault();
    const pass = e.target.querySelector('[name="new_password"]').value;
    const confirm = e.target.querySelector('[name="confirm_new_password"]').value;

    if (pass.length < 4) {
        alert("Password must be at least 4 characters long.");
        return;
    }

    if (pass !== confirm) {
        alert("Passwords do not match.");
        return;
    }

    // Update permanent data
    recoveryUser.password = pass;

    // Save to correct storage
    if (recoveryType === 'athlete') storage.save('athletes', athletes);
    if (recoveryType === 'director') storage.save('directors', directors);
    if (recoveryType === 'referee') storage.save('referees', referees);

    alert("Success! Your password has been updated. You can now login.");

    // Reset recovery state and go to login
    recoveryUser = null;
    recoveryType = '';

    // Reset views
    document.getElementById('recovery-step-1').style.display = 'block';
    document.getElementById('recovery-step-2').style.display = 'none';
    document.getElementById('recovery-step-3').style.display = 'none';
    e.target.reset();

    app.switchView('login');
};
