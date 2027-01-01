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

The API is at `http://localhost:3000/api`.

## Try it in Postman

1. In Postman, choose **Import** and select `postman/bookstore.postman_collection.json`.
2. For a hosted server, set the `baseUrl` collection variable to its address.
3. Run **Register** or **Login** first. The access token is saved for the other requests.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Runs the tests against the database in `.env` |
| `npm run lint` | Checks the code |
| `npm run format` | Formats the code with Prettier |
| `npm run migrate:undo` | Reverts the last database change |

## Deploy a test server on Railway

1. Sign in at [railway.com](https://railway.com) with GitHub and create a project from this repo. The owner of the GitHub organization may need to approve access.
2. In the same project, add a **MySQL** database.
3. In the backend service, open **Variables** and add the following. `MySQL` in `${{MySQL.…}}` must match the name of the database service.

```
NODE_ENV=production
TRUST_PROXY=1
DB_HOST=${{MySQL.MYSQLHOST}}
DB_PORT=${{MySQL.MYSQLPORT}}
DB_USER=${{MySQL.MYSQLUSER}}
DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
DB_NAME=${{MySQL.MYSQLDATABASE}}
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true
JWT_SECRET=<a new random value, not the one from your .env>
ADMIN_EMAIL=<admin email>
ADMIN_PASSWORD=<strong password>
```

4. In **Settings**, set the start command to `npm run start:deploy` and the healthcheck path to `/api/health`.
5. Under **Settings → Networking**, choose **Generate Domain**.

Set `baseUrl` in Postman to `https://<your-domain>` to try the API. Pushes to the connected branch deploy again.

This is a test server: use test data only. Uploaded avatars are lost on each redeploy unless a volume is mounted at `/app/uploads`.

### Connect a front end running on localhost

With Vite, forward `/api` to the server so the refresh cookie works, and call `/api/...` in the app:

```js
// vite.config.js
server: {
  proxy: {
    '/api': { target: 'https://<your-domain>', changeOrigin: true },
  },
},
```
