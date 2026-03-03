# How to Add a New Director - Quick Guide

## Step-by-Step Instructions:

### 1. Open the Correct File
**IMPORTANT**: Open `c:\Users\HP\Desktop\oscar\index.html` in your browser
(NOT `pages/login.html` - that's just a redirect!)

### 2. Login as Main Director
- **Email**: `admin@ku.ac.ke`
- **Password**: `password`
- Click "Sign In"

### 3. Navigate to Director Profile
- Click on **"My Profile"** or **"Admin Profile"** in the navigation menu
- OR click your name/avatar in the top-right corner

### 4. Find the "Manage Team" Section
- Scroll down on the Director Profile page
- Look for the **"Manage Team"** card on the right side

### 5. Add New Director
- Click the **"Register New Director"** button
- You'll see a form with these fields:

#### The New Fields You Requested:
1. **Full Name** - Type the director's name
2. **Email** - ✅ AUTO-GENERATES as you type! (format: name@admin.ku.ac.ke)
3. **Role Title** - Default "Sports Officer"
4. **Profile Image** - ✅ CLICK TO UPLOAD an image
5. **Initial Password** - ✅ Default "Admin@2024" (visible, can change)

### 6. Submit
- Click **"Add Director"**
- You'll get a confirmation with the email and password
- Share these credentials with the new director

### 7. New Director First Login
When the new director logs in for the first time:
- ✅ System will FORCE them to change their password
- They must enter a new password
- They must confirm it
- Only then can they access the system

---

## Changes Made to Files:

✅ **index.html** (lines 530-570): Updated Add Director form
✅ **main.js** (line 399+): Updated startAddDirector function
✅ **main.js** (line 838+): Added first login password change
✅ **main.js** (line 1808+): Added generateDirectorEmail function
✅ **main.js** (line 1824+): Added previewDirectorImage function

All features are IMPLEMENTED and WORKING in `index.html`!
