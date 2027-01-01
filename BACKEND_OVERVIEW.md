# Book Store Backend: Structure and Auth Contract (v0.4)

**Status:** Task 1 (auth and profile) is written. Token approach and same-domain deployment are agreed.

## Stack

Node.js 22, Express 5, Sequelize, MySQL 8, JWT, bcryptjs, envalid, Winston and Morgan (logging), Postman, ESLint and Prettier.

## Folder structure

```
backend/
├── config/
│   ├── env.js             # validated environment variables
│   ├── database.js        # Sequelize connection
│   ├── logger.js          # Winston
│   └── morgan.js          # request logging
├── middleware/
│   └── auth.js            # token check, blocked accounts, roles
├── migrations/            # database changes
├── models/                # User, TeacherProfile, RefreshToken
├── routes/
│   ├── userSignup.js      # register
│   ├── userLogin.js       # login, refresh, logout
│   └── userManagement.js  # profile
├── postman/               # collection to import
├── seeders/               # first admin account
├── storage/private_books/ # later: protected book files
├── tests/
├── uploads/avatars/       # public teacher pictures
├── utils/                 # validation, tokens, responses, avatar
├── server.js              # app setup, CORS, routes, error handling
└── .env.example
```

Later tasks add their own files to `routes/` and `models/`.

Request flow: **route → auth middleware → route handler → Sequelize model**

## Code conventions

- CommonJS (`require` / `module.exports`) and `async` / `await`
- Prettier with single quotes and semicolons
- JSON field names in `snake_case`, matching the database (`full_name`, `is_active`)
- All routes start with `/api`
- Local base URL: `http://localhost:3000/api`
- Postman collection: `postman/bookstore.postman_collection.json`

## Authentication

- Login and register return an **access token** (valid 15 minutes). Send it as `Authorization: Bearer <token>`.
- The **refresh token** (valid 7 days) is set as an HTTP-only cookie. JavaScript cannot read it.
- Send requests to `/auth/*` and `PUT /profile` with credentials (`fetch`: `credentials: "include"`, axios: `withCredentials: true`).
- On a `401` from a protected route, call `POST /auth/refresh` once, then retry. If refresh fails, send the user to login.

## Endpoints (Task 1)

| Method | Path | Needs | Body | Success |
|---|---|---|---|---|
| POST | `/api/auth/register` | nothing | `full_name`, `email`, `password`, `role`, `phone?`, `age?` | 201: `token`, `user_data` |
| POST | `/api/auth/login` | nothing | `email`, `password` | 200: `token`, `user_data` |
| POST | `/api/auth/refresh` | cookie | none | 200: `token` |
| POST | `/api/auth/logout` | cookie | none | 200: `message` |
| GET | `/api/profile` | token | none | 200: `user_data`, `purchases`, `cart_count` |
| PUT | `/api/profile` | token | `full_name?`, `phone?`, `age?`, `password?`, `current_password?`, `bio?` | 200: `user_data` |
| PUT | `/api/profile/avatar` | teacher token | `multipart/form-data`, field `avatar` | 200: `teacher_profile` |

`?` means optional.

- `role` must be `student` or `teacher`.
- `password` needs at least 8 characters, with letters and numbers.
- Changing the password requires `current_password`, and signs out other sessions.
- Until the cart and library are built, `purchases` is `[]` and `cart_count` is `0`.

### Example: login response

```json
{
  "success": true,
  "message": "Login successful.",
  "token": "<access token>",
  "user_data": {
    "id": 1,
    "full_name": "Sara Ali",
    "email": "sara@example.com",
    "phone": null,
    "age": 17,
    "role": "student",
    "is_active": true,
    "created_at": "2027-01-01T10:00:00.000Z"
  }
}
```

## Teacher profile

For teachers, `GET /profile` and `PUT /profile` also return:

```json
"teacher_profile": {
  "bio": "Physics teacher",
  "avatar_url": "/api/uploads/avatars/<file name>.jpg"
}
```

- Both values are `null` until set. Send `"bio": null` to clear the bio (2000 characters at most).
- The avatar must be a JPG, PNG or WEBP image, 2MB or smaller.
- `avatar_url` is relative to the server. Locally, prefix it with `http://localhost:3000`.
- Do not set the `Content-Type` header yourself when sending `FormData`.

## Errors

Every response has `success`. Successful responses add the data listed in the endpoint table. `errors` appears only for validation problems.

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": { "email": "Email is already registered" }
}
```

| Code | Meaning |
|---|---|
| 401 | Not logged in, wrong email or password, or expired token |
| 403 | Not allowed, or account is blocked |
| 404 | Route or record not found |
| 422 | Invalid input |
| 429 | Too many login or register attempts (20 per 15 minutes) |
| 500 | Server error |
