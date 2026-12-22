# Farm Club deployment, environment and rollback

Do not deploy to production without Synergy approval.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:8080/farm-club

Local admin (development only):

- Username: `admin`
- Password: `ChangeMe-FarmClub-2027`

Override with `FARM_CLUB_ADMIN_USER` and `FARM_CLUB_ADMIN_PASSWORD`.

## Production build

```bash
npm run build
```

Upload `dist/` to the Hostnext document root, including:

- `dist/.htaccess`
- `dist/api/farm-club/`
- `dist/contact.php`
- existing static assets

## Production admin configuration

1. Copy `api/farm-club/config.example.php` to `api/farm-club/config.php`
2. Set `admin_user`
3. Set `admin_password_hash` using `password_hash()`
4. Confirm `api/farm-club/data/` is writable by PHP and not publicly readable

PHP and SQLite must be enabled on the host. The production API will not run from a static-only preview.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `FARM_CLUB_ADMIN_USER` | local Node only | Development admin username |
| `FARM_CLUB_ADMIN_PASSWORD` | local Node only | Development admin password |
| `config.php` `admin_user` | production PHP | Production admin username |
| `config.php` `admin_password_hash` | production PHP | Production admin password hash |

Never commit `config.php` or SQLite database files.

## Rollback

1. Keep a copy of the current live `public_html` before upload.
2. To roll back Farm Club, restore the previous document root.
3. Existing routes `/`, `/about`, `/services`, `/products`, `/partners`, `/contact` do not depend on Farm Club tables.
4. If only the API must be disabled, remove or rename `api/farm-club/` and restore the previous `.htaccess`. The marketing pages can remain, but registration and admin will stop working.

## Backup

Copy `api/farm-club/data/farm-club.sqlite` on a schedule. Store backups off the public web root.
