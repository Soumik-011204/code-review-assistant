# CODE REVIEW ASSISTANT WITH CONVERSATION MEMORY
## Final Year CSE Project Report

**Submitted by:** Soumik-011204  
**Date:** September 2026  
**Institution:** [Your College Name]  
**Department:** Computer Science & Engineering  

---

## TABLE OF CONTENTS

1. [Executive Summary](#executive-summary)
2. [Project Overview](#project-overview)
3. [Problem Statement](#problem-statement)
4. [Project Objectives](#project-objectives)
5. [Scope of the Project](#scope-of-the-project)
6. [Detailed Methodology](#detailed-methodology)
7. [Technology Stack](#technology-stack)
8. [System Architecture](#system-architecture)
9. [Project Timeline](#project-timeline)
10. [Resource Requirements](#resource-requirements)
11. [Expected Outcomes](#expected-outcomes)
12. [Risk Analysis](#risk-analysis)
13. [References](#references)

---

## EXECUTIVE SUMMARY

**Code Review Assistant (CRA)** is an intelligent GitHub bot designed to automate code reviews while learning and remembering your team's coding conventions and preferences. Unlike traditional static code review tools, CRA is a **stateful, learning system** that improves over time by analyzing past feedback patterns and adapting suggestions to match your team's established practices.

### Key Innovation
Traditional code review bots are **stateless** — they provide generic feedback and forget everything after each run. CRA is **stateful and intelligent** — it builds institutional memory of your team's decisions, learns coding patterns, and provides personalized, context-aware feedback that becomes more accurate over time.

### Quick Facts
- **Project Type:** Full-Stack Web Application
- **Primary Users:** Development teams using GitHub
- **Core Technology:** Node.js, MongoDB, AI/LLM (Claude/GPT-4)
- **MVP Timeline:** 10 weeks
- **Estimated Team Size:** 1-3 developers

---

## PROJECT OVERVIEW

### 1.1 What is Code Review Assistant (CRA)?

Code Review Assistant is a **GitHub bot that reviews your code automatically** and **learns your team's style over time**.

#### Simple Explanation:
Imagine having a team member who:
- Reviews every Pull Request (PR) you submit
- Remembers feedback given in past reviews
- Knows what your team prefers (naming conventions, architecture patterns, etc.)
- Gets smarter with each review
- Can explain WHY certain patterns are preferred

That's CRA. It's like a **virtual senior developer** who knows your team's preferences inside and out.

### 1.2 How Does It Work?

```
Developer pushes code to GitHub
            ↓
GitHub notifies CRA bot (via webhook)
            ↓
Bot analyzes the code changes
            ↓
Bot checks MongoDB for team's past reviews & patterns
            ↓
Bot uses AI (Claude/GPT-4) to generate review
            ↓
Bot posts review comment on GitHub PR
            ↓
Bot learns from this review for next time
            ↓
Next PR: Bot remembers patterns & applies them
```

### 1.3 Real-World Example

**Scenario:** Your team prefers camelCase variable names.

**Traditional Bot:**
```
❌ "Line 42: Use camelCase for variable names"
(Generic, forgets next time)
```

**CRA Bot:**
```
✅ "Line 42: Use camelCase for variable names
   Your team uses camelCase in 95% of cases
   Similar pattern in PR #42, #45, #67
   This is one of your team's established standards"
```

---

## PROBLEM STATEMENT

### 2.1 Current Problems in Code Review Process

#### Problem 1: Manual Reviews Take Too Much Time
- Senior developers spend 2-4 hours daily reviewing code
- Time taken away from actual development
- Bottleneck in development workflow
- Creates delays in PR merging

#### Problem 2: Inconsistent Feedback
- Different reviewers suggest different things
- "Developer A says use async/await, Developer B says use promises"
- Confuses team about actual standards
- No consistency in code quality

#### Problem 3: No Institutional Memory
- Same feedback is given repeatedly
- "We discussed this in PR #23, but new developers don't know"
- Team decisions are forgotten
- New team members don't know conventions

#### Problem 4: Onboarding is Hard
- New developers don't know team's coding standards
- Takes weeks to learn implicit conventions
- Frustrating for new joiners
- Wastes time in review-revise cycles

#### Problem 5: Existing Tools are Limited
- CodeFactor, SonarQube, DeepCode are generic
- Don't learn team preferences
- Don't provide context
- Forget everything after each run
- No "why" behind suggestions

### 2.2 Impact of These Problems

| Problem | Impact | Cost |
|---------|--------|------|
| Time wasted on reviews | 20-30% dev time | ₹5-10 lakhs/year per company |
| Inconsistent feedback | Code quality issues | Bugs, technical debt |
| No institutional memory | Knowledge loss | Repeated mistakes |
| Hard onboarding | Lower productivity | Takes 2-3 months for new devs |
| Generic tools | Not team-specific | Ignored suggestions |

### 2.3 Why Current Solutions Don't Work

1. **Generic Bots** - Don't understand your team
2. **Linting Tools** - Only catch syntax, not logic
3. **Manual Reviews** - Time-consuming, inconsistent
4. **Checklists** - Humans forget to follow them
5. **Code Standards Docs** - Never read, quickly outdated

---

## PROJECT OBJECTIVES

### 3.1 Primary Objectives (MUST DO)

#### Objective 1: Automate Code Reviews
**Goal:** Bot should automatically review every PR submitted to GitHub
- What: Generate meaningful code review comments
- How: Use Claude/GPT-4 API to analyze code changes
- Success Metric: Bot reviews 100% of PRs within 30 seconds
- Testing: Create test PRs and verify bot reviews them

#### Objective 2: Learn Team Conventions
**Goal:** Bot should automatically extract and remember team coding patterns
- What: Identify patterns from past reviews
- How: Parse review history, extract common feedback
- Success Metric: Identify 10+ team patterns within first 50 PRs
- Testing: Check if learned patterns match actual team practices

#### Objective 3: Apply Learned Patterns
**Goal:** Bot should use learned patterns when suggesting improvements
- What: Reference past decisions in new reviews
- How: Check MongoDB for similar patterns before reviewing
- Success Metric: 80%+ suggestions reference team patterns
- Testing: Verify suggestions align with team conventions

#### Objective 4: Provide Context
**Goal:** Bot should explain WHY suggestions are made
- What: Include historical context in review comments
- How: Reference past PRs, team decisions, established patterns
- Success Metric: Every suggestion includes context
- Testing: Human review of comments for clarity

#### Objective 5: Build Learning Dashboard
**Goal:** Team should see what bot has learned and approve patterns
- What: React dashboard showing patterns, statistics
- How: Visualize learned patterns, allow manual approval
- Success Metric: Dashboard shows all team patterns and confidence scores
- Testing: Verify all data is accurate and updateable

### 3.2 Secondary Objectives (GOOD TO DO)

- Multi-language support (Python, Java, Go)
- Performance metrics visualization
- Interactive dialogue (developer asks bot questions)
- Integration with Slack notifications

### 3.3 Success Criteria

The project will be successful if:
1. ✅ Bot reviews 100% of new PRs automatically
2. ✅ Learns 10+ team patterns within first 50 PRs
3. ✅ Review accuracy improves over time (measured by team feedback)
4. ✅ Dashboard displays all learned information clearly
5. ✅ Deployed and working on a real GitHub repository
6. ✅ Team can approve/override learned patterns
7. ✅ Code is well-documented and maintainable

---

## SCOPE OF THE PROJECT

### 4.1 What IS Included (In Scope)

✅ **GitHub Integration**
- Webhook to listen for PR events
- Read PR code changes
- Post comments on PRs

✅ **AI Analysis**
- Integrate Claude/GPT-4 API
- Basic code quality suggestions
- Security and performance detection

✅ **Learning System**
- MongoDB database to store reviews
- Pattern extraction algorithm
- Team profile building

✅ **Dashboard**
- React-based UI
- Show learned patterns
- Display statistics and metrics
- Allow pattern approval/override

✅ **Deployment**
- Deploy backend (Node.js)
- Deploy database (MongoDB Atlas)
- Deploy frontend (Vercel/Netlify)

✅ **Testing**
- Unit tests for core functions
- Integration tests for API
- End-to-end testing

### 4.2 What is NOT Included (Out of Scope)

❌ **Automatic Code Fixing**
- Bot suggests fixes but doesn't auto-commit
- (Can be added in future versions)

❌ **GitLab/Bitbucket Support**
- Only GitHub support in MVP
- Other platforms in future versions

❌ **Private LLM Fine-tuning**
- Uses pre-trained Claude/GPT-4
- Custom fine-tuning is future work

❌ **Offline Mode**
- Requires internet connection
- Bot must reach GitHub and LLM APIs

❌ **Real-time Video Reviews**
- Only text-based PR comments
- No video explanation support

❌ **Mobile App**
- Web-based only in MVP
- Mobile app is future enhancement

### 4.3 Assumptions

1. **Users have GitHub account** - Project assumes team uses GitHub
2. **Internet connectivity** - Bot needs to access APIs
3. **Team has 2+ members** - Patterns require multiple code samples
4. **PRs are code changes** - Not documentation or configuration only
5. **Team wants to standardize** - Assuming team cares about consistency

---

## DETAILED METHODOLOGY

### 5.1 High-Level Approach

```
Phase 1-2: PLANNING & SETUP (Weeks 1-2)
├─ Finalize design
├─ Install tools
├─ Setup GitHub bot
└─ Create project repository

Phase 3-4: DATABASE & BACKEND (Weeks 3-5)
├─ Design MongoDB schema
├─ Setup Express server
├─ Create GitHub webhook handler
└─ Implement basic code analysis

Phase 5-6: LEARNING ENGINE (Weeks 6-7)
├─ Implement pattern extraction
├─ Build semantic search
└─ Create team profile builder

Phase 7-8: FRONTEND & DASHBOARD (Weeks 8-9)
├─ Create React dashboard
├─ Display learned patterns
└─ Build pattern approval UI

Phase 9-10: TESTING & DEPLOYMENT (Weeks 9-10)
├─ Complete testing
├─ Deploy to production
└─ Final documentation
```

### 5.2 Development Methodology

**Agile Approach with Weekly Sprints:**

```
Sprint 1-2 (Weeks 1-2): Setup & Planning
Sprint 3-4 (Weeks 3-4): Database & Backend Foundation
Sprint 5 (Week 5): Core Features
Sprint 6-7 (Weeks 6-7): Learning System
Sprint 8-9 (Weeks 8-9): Frontend
Sprint 10 (Week 10): Testing & Deployment
```

---

## TECHNOLOGY STACK

### 6.1 Technology Selection & Justification

| Component | Technology | Why This Choice | Free? | Version |
|-----------|-----------|-----------------|-------|---------|
| **Runtime** | Node.js | Easy to learn, JavaScript, fast, large ecosystem | ✅ | v18+ |
| **Framework** | Express.js | Lightweight, flexible, perfect for APIs | ✅ | v4+ |
| **Frontend** | React | Component-based, easy to learn, popular | ✅ | v18+ |
| **Database** | MongoDB | NoSQL, flexible, good for learning, free tier available | ✅ | Cloud |
| **ODM** | Mongoose | Easy MongoDB connection, schema validation | ✅ | v7+ |
| **AI/LLM** | Claude/GPT-4 | Best code understanding, context-aware, affordable | 💰 | Latest |
| **Deployment** | Vercel/Railway | Easy for beginners, free tier, GitHub integration | ✅ | - |
| **Version Control** | Git/GitHub | Industry standard, free, required for project | ✅ | Latest |

### 6.2 Why NOT Other Technologies

| Technology | Why Not Used |
|-----------|------------|
| Python/Django | Good but more complex for beginners |
| Java/Spring | Too heavyweight for this project |
| SQL (MySQL/PostgreSQL) | NoSQL better for flexible data structure |
| GraphQL | REST API simpler for learning |
| Vue.js/Angular | React most beginner-friendly |
| AWS Lambda | Railway/Vercel easier for beginners |

### 6.3 Software to Install

**For Windows:**
1. Node.js v18 or higher (includes npm)
2. Visual Studio Code
3. Git
4. Postman (optional, for API testing)
5. MongoDB Compass (optional, for database viewing)

---

## SYSTEM ARCHITECTURE

### 7.1 Overall System Diagram

```
┌────────────────────────────────────────────────────────┐
│                  GITHUB REPOSITORY                     │
│              (Developer pushes PR code)                 │
└──────────────────────┬─────────────────────────────────┘
                       │ (GitHub Webhook)
                       ↓
┌────────────────────────────────────────────────────────┐
│            NODE.JS EXPRESS SERVER                      │
│         (Webhook Handler + API Routes)                 │
├────────────────────────────────────────────────────────┤
│  - Receives webhook from GitHub                        │
│  - Fetches PR code changes                             │
│  - Routes to appropriate handler                       │
│  - Returns responses                                   │
└──────────┬─────────────────┬──────────────────────────┘
           │                 │
           ↓                 ↓
┌──────────────────┐  ┌──────────────────┐
│ MongoDB Database │  │  LLM API         │
│                  │  │  (Claude/GPT-4)  │
│ - Reviews        │  │                  │
│ - Patterns       │  │ Analyzes code    │
│ - Decisions      │  │ Generates review │
│ - Team Profile   │  └──────────────────┘
└──────────────────┘
           ↑
           │ (Stores/Retrieves data)
           │
           ↓
┌────────────────────────────────────────────────────────┐
│              REACT DASHBOARD                           │
│        (Browser-based UI for team)                     │
├────────────────────────────────────────────────────────┤
│  - View learned patterns                               │
│  - Approve/override patterns                           │
│  - See statistics                                      │
│  - Manage team profile                                 │
└──────────────────────────────────��─────────────────────┘
```

### 7.2 Data Flow

```
1. Developer Code Submission
   Developer → Git Push → GitHub → Webhook URL
   
2. Bot Review Process
   Server receives → Fetch PR → Analyze with LLM → 
   Store in MongoDB → Post to GitHub
   
3. Learning Process
   Review stored → Extract patterns → Calculate frequency → 
   Update team profile → Available for next review
   
4. Dashboard Access
   Team views → API requests → MongoDB query → React UI display
```

---

## PROJECT TIMELINE

### 8.1 Detailed Weekly Timeline

```
WEEK 1: Planning & Design
  - Finalize requirements
  - Design architecture & database
  - Create project checklist

WEEK 2: Environment Setup
  - Install Node.js, Git, VS Code
  - Create GitHub bot account
  - Setup MongoDB Atlas
  - Create project repository

WEEK 3: Database Design & Setup
  - Design MongoDB collections
  - Setup MongoDB Atlas
  - Connect Node.js to MongoDB

WEEK 4: Backend Server & GitHub Integration
  - Initialize Node.js project
  - Create Express server
  - Implement GitHub webhook

WEEK 5: AI Integration & Code Analysis
  - Setup Claude/GPT-4 API
  - Create code analysis engine
  - Implement review posting to GitHub

WEEK 6: Learning Engine - Pattern Extraction
  - Implement pattern recognition
  - Test and refine learning

WEEK 7: Learning Engine - Advanced Features
  - Implement semantic search
  - Build team profile
  - Integration testing

WEEK 8: Frontend - React Dashboard Setup
  - Create React app & structure
  - Setup routing & navigation
  - Connect to backend API

WEEK 9: Frontend - Dashboard Features
  - Build patterns display page
  - Build statistics & approval pages
  - Styling & polish

WEEK 10: Testing & Deployment
  - Unit & integration testing
  - Deploy to production
  - Final documentation & testing
```

### 8.2 Milestone Schedule

| Milestone | Week | Deliverable | Success Criteria |
|-----------|------|-------------|-----------------|
| **Planning Complete** | 1 | Design documents | Architecture approved |
| **Environment Ready** | 2 | All software installed | All commands work |
| **Database Ready** | 3 | MongoDB collections created | Connection tested |
| **Backend Deployed** | 4-5 | Express server + GitHub integration | Bot reviews test PR |
| **Learning System Working** | 6-7 | Pattern extraction + storage | 10+ patterns identified |
| **Dashboard Deployed** | 8-9 | React UI with all features | Team can view patterns |
| **Project Complete** | 10 | Full system tested | All objectives met |

---

## RESOURCE REQUIREMENTS

### 9.1 Software Resources (All Free or Minimal Cost)

```
Development Tools:
✅ Node.js - Runtime environment (FREE)
✅ Visual Studio Code - Code editor (FREE)
✅ Git - Version control (FREE)
✅ GitHub - Repository hosting (FREE)
✅ MongoDB Atlas - Database (FREE tier)

Libraries & Frameworks:
✅ Express.js - Backend framework (FREE)
✅ React - Frontend library (FREE)
✅ Mongoose - MongoDB ODM (FREE)

Paid Services (Essential):
💰 Claude API or GPT-4 API - AI analysis
   └── ~$10-20/month for small team

Total Monthly Cost: ~$10-20
```

### 9.2 Hardware Requirements

```
Minimum:
- CPU: Intel i5 or equivalent
- RAM: 4GB
- Storage: 5GB free space
- Internet: 5Mbps minimum

Recommended:
- CPU: Intel i7 or equivalent
- RAM: 8GB+
- Storage: 10GB free space
- Internet: 10Mbps+
```

### 9.3 Team Requirements

```
For Solo Project:
1 Developer (You)

For Group Project (2-3 members):
- 1 Backend Developer
- 1 Frontend Developer
- 1 DevOps/Testing

Time Commitment: 15-20 hours per week
Total Duration: 10 weeks
```

---

## EXPECTED OUTCOMES

### 10.1 Functional Outcomes

After completion, you will have:

1. **Working GitHub Bot**
   - ✅ Automatically reviews every PR
   - ✅ Posts intelligent comments
   - ✅ Learns from past feedback

2. **Learning System**
   - ✅ Identifies team conventions
   - ✅ Stores team decisions
   - ✅ Builds team profile

3. **Dashboard UI**
   - ✅ Display learned patterns
   - ✅ Show statistics
   - ✅ Approve/override patterns

4. **Complete Backend**
   - ✅ Express server deployed
   - ✅ MongoDB database connected
   - ✅ LLM API integrated

5. **Production System**
   - ✅ Frontend deployed
   - ✅ Backend deployed
   - ✅ Database hosted
   - ✅ All integrated

### 10.2 Learning Outcomes

You will learn:

✅ Backend Development (Node.js & Express)
✅ Frontend Development (React.js)
✅ Database Design (MongoDB)
✅ AI Integration (LLM APIs)
✅ DevOps & Deployment
✅ Software Engineering practices

### 10.3 Success Metrics

| Criterion | Target |
|-----------|--------|
| Bot Review Speed | <30 seconds |
| Pattern Accuracy | 80%+ |
| Code Coverage | 70%+ |
| System Uptime | 99%+ |

---

## RISK ANALYSIS

### 11.1 Technical Risks & Mitigation

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| LLM API costs high | Medium | High | Rate limiting, batch processing |
| Pattern accuracy low | Medium | High | Feedback mechanism, override |
| Database connection issues | Low | Medium | Error handling, retry logic |
| Deployment issues | Low | Medium | Multiple deployment options |

### 11.2 Organizational Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| Team doesn't adopt bot | High | High | Training, clear benefits |
| Team conflicts on patterns | Medium | Medium | Voting system, override |
| Knowledge gaps | High | High | Documentation, tutorials |
| Timeline delays | High | Medium | Weekly milestones, buffers |

---

## CONCLUSION

### Project Summary

Code Review Assistant is an **innovative solution** to real problems in code review processes. By combining **AI with learning algorithms**, CRA creates a bot that **improves over time** and becomes **personalized to each team**.

### Why This Project?

**For Academic Credentials:**
- Covers all CSE domains (backend, frontend, database)
- Demonstrates modern tech stack
- Shows real-world problem-solving

**For The Industry:**
- Solves real development team problems
- Reduces code review time
- Improves code consistency
- Potential startup idea

### Success Indicators

By project completion:
1. ✅ Working production system
2. ✅ Understanding of full-stack development
3. ✅ Real application deployed
4. ✅ Strong portfolio project
5. ✅ Ready for junior developer roles

---

**Project Status:** ✅ READY FOR DEVELOPMENT

**Next Phase:** Detailed week-by-week implementation guide

---

*Document Version: 1.0*  
*Last Updated: September 2026*  
*Project Lead: Soumik-011204*