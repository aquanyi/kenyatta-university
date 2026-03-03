// --- DATA PERSISTENCE HELPERS ---
const storage = {
    save: (key, data) => localStorage.setItem(key, JSON.stringify(data)),
    load: (key) => JSON.parse(localStorage.getItem(key))
};

// --- INITIAL DATA ---
let athletes = storage.load('athletes') || [];

let sports = storage.load('sports') || [
    { id: 1, name: "Football", type: "Team Sport", coach: "Mr. Peter Otieno", captain: "Brian Kipchoge", athletes: 45, icon: "futbol", color: "#1a73e8" },
    { id: 2, name: "Basketball", type: "Team Sport", coach: "Ms. Mary Njeri", captain: "David Omondi", athletes: 38, icon: "basketball-ball", color: "#E65100" },
    { id: 3, name: "Athletics", type: "Individual Sport", coach: "Mr. John Kamau", captain: "Faith Kipyegon", athletes: 24, icon: "running", color: "#2E7D32" },
    { id: 4, name: "Rugby", type: "Team Sport", coach: "Mr. Benard Ochieng", captain: "James Mwangi", athletes: 30, icon: "football-ball", color: "#4527A0" },
    { id: 5, name: "Volleyball", type: "Team Sport", coach: "Mrs. Jane Doe", captain: "Alice Blue", athletes: 20, icon: "volleyball-ball", color: "#D32F2F" },
    { id: 6, name: "Swimming", type: "Individual Sport", coach: "Mrs. Alice Wambui", captain: "Grace Njoroge", athletes: 15, icon: "swimmer", color: "#0097A7" }
];

let upcomingEvents = storage.load('upcomingEvents') || [
    { id: 1, title: "Inter-University Championship", date: "2026-02-15", time: "09:00 AM", location: "Kasarani Stadium", referee: "Official Referee", refereeEmail: "official@referee.ku.ac.ke" },
    { id: 2, title: "Basketball League Finals", date: "2026-02-20", time: "02:00 PM", location: "KU Gymnasium" },
    { id: 3, title: "Swimming Gala", date: "2026-02-28", time: "10:00 AM", location: "KU Swimming Pool" },
];

const dashboardStats = {
    totalAthletes: 124,
    activeSports: 12,
    totalMedals: 45,
    upcomingEvents: 3
};

let directors = storage.load('directors') || [
    { id: 1, name: "Director of Sports", email: "admin.ku.ac.ke", role: "Director of Sports", joined: "2024-01-10", password: "12345", imageUrl: "assets/ku-logo.png" },
    { id: 2, name: "Dr. Kamau", email: "kamau@admin.ku.ac.ke", role: "Director of Sports", joined: "2024-01-10", password: "password", imageUrl: "https://i.pravatar.cc/150?img=12" },
    { id: 3, name: "Prof. Wanjala", email: "wanjala@admin.ku.ac.ke", role: "Assistant Director", joined: "2025-03-12", password: "password", imageUrl: "https://i.pravatar.cc/150?img=13" }
];

let referees = storage.load('referees') || [
    { id: 1, name: "Official Referee", email: "official@referee.ku.ac.ke", password: "password", joined: "2026-01-20" }
];

let currentUser = storage.load('currentUser') || null; // Don't default to admin session

let proposals = storage.load('proposals') || [
    { id: 1, title: "New Gym Equipment", description: "Request for treadmills and dumbbells for the main gym.", amount: "KES 500,000", status: "Pending", submittedBy: "Student Council", submittedByEmail: "council@students.ku.ac.ke", date: "2026-01-28", type: "Existing Sport", sport: "General" },
    { id: 2, title: "Basketball Court Renovation", description: "Repainting and fixing hoops at the outdoor court.", amount: "KES 200,000", status: "Approved", submittedBy: "Basketball Captain", submittedByEmail: "david@students.ku.ac.ke", date: "2026-01-15", type: "Existing Sport", sport: "Basketball", coachApproval: true },
    { id: 3, title: "Swimming Team Travel", description: "Transport and accommodation for Mombasa Gala.", amount: "KES 350,000", status: "Rejected", submittedBy: "Swimming Coach", submittedByEmail: "coach@students.ku.ac.ke", date: "2026-01-10", type: "Existing Sport", sport: "Swimming", coachApproval: true },
];


let results = storage.load('results') || [
    { id: 1, title: "Regional Athletics Meet", date: "2025-12-10", sport: "Athletics", winner: "Kenyatta University", score: "12 Gold, 5 Silver", document: "results_dec_25.pdf", status: "Approved" },
    { id: 2, title: "Basketball League Semi-Final", date: "2026-01-20", sport: "Basketball", winner: "KU Pirates", score: "78 - 65", document: "match_report.pdf", status: "Approved" }
];

let gallery = storage.load('gallery') || [];

