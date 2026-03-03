# Sports & Games Proposal System Implementation

## Overview
This document describes the enhanced proposal system for sports and games that allows for two distinct types of proposals: **New Game/Sport Proposals** and **Existing Sports Proposals**.

## Features Implemented

### 1. Two Types of Proposals

#### A. New Game/Sport Proposals
- **Purpose**: Allow students to propose introducing entirely new sports or games to the university
- **Submission**: Any student can submit
- **Automatic Benefits on Approval**:
  - The new sport/game is automatically added to the system's sports list
  - The student who submitted the proposal becomes the team captain automatically
  - The student's profile is updated to reflect their new sport and captain status

#### B. Existing Sports Proposals
- **Purpose**: Allow budget requests or proposals for already established sports/teams
- **Validation Requirements**:
  - Must be submitted WITH coach or captain approval
  - A mandatory checkbox confirms coach/captain approval
  - Only captains or those with coach approval can submit for existing sports
  
### 2. Proposal Workflow

#### Submission Process
1. Student clicks "Submit Proposal" button on the Proposals page
2. Modal opens with a form containing:
   - **Proposal Type**: Dropdown to select "Existing Sport" or "New Game Introduction"
   - **Conditional Fields**:
     - For Existing Sport:
       - Sport selection dropdown
       - Coach/Captain approval checkbox (required)
     - For New Game:
       - New game name field
       - Note indicating they'll become captain if approved
   - **Common Fields**:
     - Title
     - Description
     - Estimated Amount (KES)
3. Form validates based on type selected
4. Proposal is submitted with status "Pending"

#### Approval Process (Director Only)
1. Director reviews pending proposals
2. When approving a **New Game** proposal:
   - System automatically creates a new sport entry
   - Assigns the submitter as captain
   - Updates the student's athlete profile
   - Sends congratulatory notification to the student
   - Persists all changes to localStorage
3. When approving an **Existing Sport** proposal:
   - Standard approval workflow
   - No automatic changes to sports/teams

### 3. Data Structure

#### Proposal Object
```javascript
{
    id: number,
    title: string,              // Auto-prefixed with [New Game: X] or [Existing Sport: Y]
    description: string,
    amount: string,             // Format: "KES X"
    status: "Pending" | "Approved" | "Rejected",
    submittedBy: string,        // Student name
    submittedByEmail: string,   // Student email (for captain assignment)
    date: string,               // ISO date
    type: "New Game" | "Existing Sport",
    sport: string,              // Sport name or new game name
    newGameName: string,        // Only for new game proposals
    coachApproval: boolean,     // Only for existing sport proposals
    reason?: string             // Director's approval/rejection remarks
}
```

#### Auto-Created Sport Object (for New Games)
```javascript
{
    id: timestamp,
    name: string,               // The new game name
    type: "Team Sport",         // Default value
    coach: "To be assigned",    // Default placeholder
    captain: string,            // Submitter's name
    athletes: 1,                // Start with 1 (the captain)
    icon: "trophy",             // Default icon
    color: string               // Random HSL color
}
```

### 4. Validation Rules

#### For Existing Sport Proposals:
- ✅ Must select a sport from dropdown
- ✅ Must check the coach/captain approval checkbox
- ✅ Student must be a captain OR have explicit coach approval
- ❌ Cannot submit without coach/captain confirmation

#### For New Game Proposals:
- ✅ Must provide new game/sport name
- ✅ Name will be checked for duplicates on approval
- ✅ Student automatically becomes captain on approval
- ℹ️ No special permissions required to submit

### 5. User Experience Enhancements

#### Visual Feedback
- Different badge colors for proposal types
- Clear labels: `[New Game: Archery]` vs `[Existing Sport: Football]`
- Helper text explains consequences (e.g., "You'll become captain!")
- Warning icons for important requirements

#### Form Behavior
- Dynamic field visibility based on proposal type
- Required field validation changes based on selection
- Informative messages guide users through the process

#### Notifications
- Director receives notification when new proposal is submitted
- Student receives congratulatory notification when new game is approved
- Success/error alerts provide clear feedback

### 6. Technical Implementation

#### Files Modified
1. **js/data.js**
   - Enhanced proposals array with new fields
   - Added type, sport, coachApproval tracking

2. **js/main.js**
   - Updated `submitProposal()` function with validation logic
   - Enhanced `approveProposal()` function with auto-creation logic
   - Added checks for captain status and coach approval

3. **index.html**
   - Updated proposal modal with conditional fields
   - Added sport selection dropdown
   - Added coach approval checkbox
   - Added submit proposal button to proposals page

#### Key Functions

**submitProposal(e)**
- Validates proposal type requirements
- Checks coach/captain approval for existing sports
- Captures all necessary data including submitter email
- Persists proposal to localStorage

**approveProposal(id)**
- Checks if proposal is for new game
- Creates new sport entry if needed
- Assigns submitter as captain
- Updates athlete records
- Sends notifications
- Persists all changes

### 7. Business Logic

```
IF proposal type is "New Game":
    - Student submits with game name
    - Director approves
    → System creates new sport
    → Submitter becomes captain
    → Athlete profile updated
    → Student notified

IF proposal type is "Existing Sport":
    - Student MUST have coach/captain approval
    - Checkbox confirmation required
    - System validates captain status (if student)
    → If approved, standard proposal approval
    → No automatic sport/team changes
```

### 8. Future Enhancements (Optional)

- Email notifications to coach/captain for approval
- Multi-step approval workflow
- Sport type selection for new games (Team/Individual)
- Custom icon/color selection for new sports
- Import existing athletes to new sport
- Coach assignment workflow for new sports

## Usage Instructions

### For Students Proposing New Games:
1. Go to Proposals page
2. Click "Submit Proposal"
3. Select "New Game Introduction"
4. Enter the game name (e.g., "Table Tennis")
5. Fill in title, description, and budget
6. Submit
7. Wait for director approval
8. If approved, you'll automatically become captain!

### For Students/Captains Proposing for Existing Sports:
1. Go to Proposals page
2. Click "Submit Proposal"
3. Keep "Existing Sport / Team" selected
4. Select your sport from dropdown
5. ✅ Check the coach/captain approval checkbox
6. Fill in title, description, and budget
7. Submit
8. Wait for director approval

### For Directors:
1. Review proposals in Proposals page
2. When approving a new game proposal:
   - System will automatically add the sport
   - Submitter will become captain
   - You'll see confirmation message
3. When approving existing sport proposals:
   - Standard approval process
   - No automatic changes

---

**Implementation Date**: February 5, 2026  
**Version**: 1.0  
**Developer**: Antigravity AI Assistant
