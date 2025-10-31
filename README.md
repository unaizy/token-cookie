# Token-Cookie Task App

Simple task management backend using Node.js + Express with JWT stored in HTTP-only cookies and in-memory storage. No database required — everything is in memory for learning purposes.

## Features
- Register and login with bcrypt-hashed passwords
- JWT tokens in HTTP-only cookies
- Protected routes validating token from cookies
- User-specific tasks (create/get/delete)
- Admin-only endpoints to view all users and all tasks
- Logout clears cookie

## Quick start
1. Install dependencies:

```powershell
cd "c:\Users\Unaiz Y\OneDrive\문서\token-cookie"
npm install
```

2. Start the server:

```powershell
npm start
```

Server defaults to port 3000. You can set environment variables in a `.env` file (see below).

## Environment
Create a `.env` in the project root to override defaults (optional):

```
PORT=3000
JWT_SECRET=your_secret_here
NODE_ENV=development
```

## Pre-seeded users (for testing)
- admin@test.com / adminpass (role: admin)
- user@test.com / userpass (role: user)

## API Endpoints
- POST /register — register new user
  - body: { email, password, firstName }
- POST /login — login user
  - body: { email, password }
  - sets cookie `token`
- POST /logout — clears cookie
- GET /profile — returns current user (requires auth cookie)

Tasks (authenticated):
- GET /tasks — returns current user's tasks
- POST /tasks — add a task for current user; body: { title, description }
- DELETE /tasks/:id — deletes a task if it belongs to current user

Admin (requires admin role):
- GET /admin/users — returns all users (without passwords)
- GET /admin/tasks — returns all tasks

## Notes on cookies & security
- Cookies are HTTP-only and have `sameSite: 'strict'`. `secure` is enabled when `NODE_ENV=production`.
- Because storage is in-memory, data resets when the server restarts.

## How to test
- Use Postman or curl. When using Postman, enable "Send cookies" / follow redirects so the token cookie is stored.
- Login, then call protected endpoints — the server reads the token from the cookie.

## Deployment
You can deploy to Render / Railway / Fly by connecting the repository and setting `JWT_SECRET` in environment variables. Ensure you run in production (set `NODE_ENV=production`) to enable the `secure` cookie flag.

## Authentication Details
- Passwords hashed with bcrypt
- JWT signed with `JWT_SECRET` and expires in 1 hour
- Token payload includes: { id, email, role }

