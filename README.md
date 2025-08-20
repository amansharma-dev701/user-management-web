
# User Management Web

Stack: **Express.js + MongoDB + EJS + Bootstrap** with Multer (file upload) and bcrypt (password hashing).

## Quick Start

```bash
# 1) Extract this folder
unzip user-management-web.zip
cd user-management-web

# 2) Install deps
npm install

# 3) Configure environment
cp .env.example .env
# edit .env if needed (MongoDB URI etc.)

# 4) Run
npm run dev     # with nodemon
# or
npm start
```

Open http://localhost:3000

## Features
- Signup (name, email, password, profile picture)
- Login (email + password)
- Dashboard with users table (profile, name, email, actions)
- Edit user (update name, email, new password, profile picture)
- Delete user
- EJS Layouts with header, footer, sidebar
- Uploaded images saved in `/public/uploads` and linked from dashboard
