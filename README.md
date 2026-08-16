# Expense Tracker

A full-stack personal expense tracker built with vanilla HTML/CSS/JavaScript, Express, and MongoDB.

## What makes this version more production-oriented

- Secure, server-managed authentication sessions using `HttpOnly` cookies
- Password hashing with Node.js `crypto.scrypt`
- Session expiry after 7 days with MongoDB TTL cleanup
- User-specific expenses and budgets
- Monthly budgets instead of one global budget per account
- Monthly dashboard filtering for expenses, analytics, and CSV export
- Server-side validation for authentication, expenses, and budgets
- Responsive dashboard and blog-style project case study

## Features

### Authentication

- Create an account
- Log in / log out
- Session persists through a secure `HttpOnly` cookie
- Session expiration
- Logout current session
- Logout all sessions endpoint
- Passwords are never stored in plain text

### Expense management

- Add, edit, and delete expenses
- Categories
- Notes
- Search
- Category filtering
- Sorting
- Monthly filtering
- CSV export

### Budget and analytics

- Separate budget for every month
- Switch between months from the dashboard
- Total spending
- Transaction count
- Top spending category
- Spending-by-category chart
- Remaining budget
- Budget progress indicator

## Tech Stack

**Frontend**
- HTML5
- CSS3
- Vanilla JavaScript
- Chart.js

**Backend**
- Node.js
- Express
- MongoDB
- Mongoose

## Project structure

```text
expense-tracker/
├── frontend/
│   ├── index.html
│   ├── index.css
│   ├── auth.js
│   ├── script.js
│   └── about.html
│
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   ├── Session.js
│   │   ├── Expense.js
│   │   └── Budget.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── expenses.js
│   │   └── budget.js
│   ├── auth.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
└── README.md
```

## Authentication architecture

The browser does **not** store an authentication token in `localStorage`.

Instead:

```text
Browser
   │
   │ login
   ▼
Express API
   │
   ├── verify password
   ├── create random session token
   ├── store only SHA-256(token) in MongoDB
   └── send HttpOnly cookie
          │
          ▼
       Browser
```

For authenticated requests, the server reads the cookie, hashes the token, finds the session, checks its expiry, and attaches the corresponding user to `req.user`.

This keeps the raw session credential inaccessible to client-side JavaScript.

## Monthly budget architecture

Budgets use a compound unique key:

```text
user + month
```

Example:

```text
User A → 2026-08 → ₹20,000
User A → 2026-09 → ₹25,000
User B → 2026-08 → ₹15,000
```

The selected month controls the dashboard's expenses, statistics, budget, and CSV export.

## API

### Authentication

```text
POST /api/auth/signup
POST /api/auth/login
POST /api/auth/logout
POST /api/auth/logout-all
GET  /api/auth/me
```

### Expenses

```text
GET    /api/expenses?month=YYYY-MM
GET    /api/expenses/stats?month=YYYY-MM
POST   /api/expenses
PUT    /api/expenses/:id
DELETE /api/expenses/:id
```

### Budget

```text
GET /api/budget?month=YYYY-MM
PUT /api/budget
```

## Getting started

### 1. Install MongoDB

Use a local MongoDB instance or MongoDB Atlas.

### 2. Configure environment variables

Copy:

```text
backend/.env.example
```

to:

```text
backend/.env
```

Then set your MongoDB connection string.

### 3. Install backend dependencies

```bash
cd backend
npm install
```

### 4. Start the server

```bash
npm start
```

Open:

```text
http://localhost:5000
```

## Important migration note

The authentication model changed from a token stored on the `User` document to a dedicated `Session` collection, and budgets changed from one budget per user to one budget per user/month.

For development, use a fresh database or migrate existing records before testing this version.

## Security notes

- Never commit `.env` or MongoDB credentials.
- `HttpOnly` prevents client-side JavaScript from reading the session cookie.
- `SameSite=Lax` reduces cross-site request risks.
- In production, `Secure` is automatically added to the session cookie when `NODE_ENV=production`.
- Passwords are hashed using `crypto.scrypt` with a unique random salt.

## Future improvements

- Password reset flow
- Change password UI
- Account/profile page
- Automated API tests
- Login rate limiting backed by a shared store
- Deployment with HTTPS
- CI/CD pipeline
- More analytics and monthly comparisons


## Engineering quality

- HttpOnly, SameSite session cookies
- Server-side session storage with expiry
- Authentication rate limiting
- Password hashing with Node.js `scrypt`
- Server-side input validation
- Security response headers
- User-scoped expenses and monthly budgets
- Robust CSV escaping
- Loading, error, and confirmation states
- Built-in Node test suite for authentication primitives

Run tests with:

```bash
npm test
```

For production, replace the in-memory authentication rate limiter with a shared Redis/API-gateway limit when deploying multiple server instances, and always set `NODE_ENV=production` behind HTTPS.
