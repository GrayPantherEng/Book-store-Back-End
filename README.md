# Book Store Backend

The API contract for the front end is in [BACKEND_OVERVIEW.md](BACKEND_OVERVIEW.md).

## Run it locally

1. Install Node.js 22 and [MySQL Server](https://dev.mysql.com/downloads/mysql/) 8.4 LTS and [MySQL Workbench](https://dev.mysql.com/downloads/workbench/). During the MySQL install, note the password you set for the `root` user.
2. In MySQL Workbench, run `CREATE DATABASE bookstore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
3. Copy `.env.example` to `.env`, then fill in `DB_PASSWORD` and `JWT_SECRET`.
4. Run:

```
npm install
npm run migrate   # creates the tables
npm run seed      # optional: creates the admin from ADMIN_EMAIL and ADMIN_PASSWORD
npm run dev
```

The API is at `http://localhost:3000/api`, and you can try it at `http://localhost:3000/api-docs`.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Runs the tests against the database in `.env` |
| `npm run lint` | Checks the code |
| `npm run format` | Formats the code with Prettier |
| `npm run migrate:undo` | Reverts the last database change |
