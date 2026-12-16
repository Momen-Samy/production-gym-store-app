# Deploying the store

The store runs on one DigitalOcean server (a "droplet"). Kamal, a tool on your laptop, builds the
store and puts it on the server. You run every command below **on your laptop, inside this repo
folder**.

What runs on the server:
- **The store**: the website and the API, served over HTTPS.
- **The database** (Postgres): only the store can reach it.
- **The backup job**: copies the database to Cloudflare R2 once a day.

Product images are stored in Cloudflare R2. Emails (password resets) go through Resend.

The first deploy takes about an hour. Later deploys are one command.

## What you need

- Accounts: DigitalOcean, GitHub (with access to this repo), Cloudflare (R2), Resend.
- The domain for the store, and access to its DNS settings.
- On your laptop: Docker (running), and Ruby 3.2 or newer.

## First deploy

### Step 1: Create the server

1. DigitalOcean → **Create → Droplets**.
2. Choose **Frankfurt**, **Ubuntu 24.04**, **Basic**, **2 GB RAM / 1 CPU**.
3. Under **Authentication**, choose **SSH key** and add your laptop's key.
4. Create it and copy its **IP address**.
5. **Networking → Firewalls → Create Firewall**. Allow inbound **SSH (22)**, **HTTP (80)** and **HTTPS (443)** only, and apply it to the droplet.
6. Add swap (extra memory on disk) so the server doesn't run out of memory:

   ```bash
   ssh root@<droplet-ip> 'fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo "/swapfile none swap sw 0 0" >> /etc/fstab'
   ```

You don't need to install anything on the server. Kamal installs Docker on it.

### Step 2: Point the domain at the server

1. In your domain's DNS settings, add an **A record**: name `@`, value `<droplet-ip>`.
2. If the domain is on Cloudflare, set that record to **DNS only** (grey cloud).
3. Wait until this prints the droplet's IP:

   ```bash
   dig +short <your-domain>
   ```

   The HTTPS certificate can't be issued before that.

### Step 3: Create a GitHub token

Kamal stores the built store on GitHub's container registry.

1. GitHub → **Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token**.
2. Tick **write:packages** and create it.
3. Keep the token for step 7 (`KAMAL_REGISTRY_PASSWORD`).

### Step 4: Set up Resend (emails)

1. Sign up at resend.com → **Domains → Add domain** → enter your domain.
2. Add the DNS records it shows, then wait until the domain says **Verified**.
3. **API Keys → Create API key** with **Sending access**. Keep it for step 7 (`RESEND_API_KEY`).

### Step 5: Set up Cloudflare R2

The images bucket already exists. You need a second bucket for backups and one key for both.

1. R2 → **Create bucket** → name it `ox-gym-backups`. Leave public access **off**.
2. Open that bucket → **Settings → Object lifecycle rules** → add a rule that deletes objects after **30 days**. This removes old backups.
3. R2 → **Manage API tokens → Create API token** → **Object Read & Write**, limited to the images bucket and `ox-gym-backups`.
4. Keep the **Access Key ID** and **Secret Access Key** for step 7. Also copy the **Account ID** from the R2 overview page.

### Step 6: Install Kamal

```bash
gem install kamal
kamal version
```

If `kamal version` prints a version number, it worked.

### Step 7: Fill in the settings

1. Open `config/deploy.yml` and replace every `<...>`:

   | Placeholder | Put |
   | --- | --- |
   | `<github-user>` | your GitHub username, **in lowercase** |
   | `<droplet-ip>` | the IP from step 1 (it appears 3 times) |
   | `<your-domain>` | the domain, without `https://` |
   | `<images-bucket>` | the name of the images bucket |
   | `<images-public-url>` | the public URL of the images bucket, without `https://` |
   | `<backups-bucket>` | `ox-gym-backups` |

2. Create the secrets file:

   ```bash
   cp .kamal/secrets.example .kamal/secrets
   ```

3. Open `.kamal/secrets` and fill in each empty value. The comments say what goes where. For the two passwords it asks you to generate, run the command shown next to each one and paste the result.

`.kamal/secrets` never goes to GitHub. Keep a copy in a password manager: without it you can't deploy again.

### Step 8: Deploy

```bash
kamal setup
```

This takes 5 to 10 minutes. It installs Docker on the server, starts the database and the backup job, builds the store, and starts it with HTTPS.

**Check it worked:**
1. Open `https://<your-domain>`. The store should load.
2. Open `https://<your-domain>/login` and sign in with `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD`. You should land in the admin.
3. After a few minutes, the `ox-gym-backups` bucket should contain a file under `postgres/`.

If HTTPS fails, the domain probably doesn't point at the server yet. Wait for step 2, then run `kamal deploy`.

### Step 9: Add the products

The store starts with no products. Add them in the admin.

Or load the sample catalog instead. It **deletes everything in the database**, so only do this before launch:

```bash
kamal app exec --reuse "sh -c 'cd /app/backend && SEED_CONFIRM=wipe-everything node dist/db/seed.js'"
```

The sample data also adds test customers and orders. Delete them in the admin before opening the store.

## Deploying an update

Get the latest code, then:

```bash
kamal deploy
```

The store stays online: the new version takes over only once it's running. Database changes are applied automatically.

## When something goes wrong

See what the store is doing:

```bash
kamal app logs -f
```

Go back to the previous version:

```bash
kamal app containers        # lists versions, newest first
kamal rollback <version>
```

## Useful commands

| Command | What it does |
| --- | --- |
| `kamal app details` | Shows what's running |
| `kamal accessory logs backup` | Shows the backup job's output |
| `kamal accessory exec --reuse backup "sh /backup.sh"` | Takes a backup now |
| `kamal accessory exec --reuse -i db "psql -U ox ox_gym_store"` | Opens the database |
| `kamal app exec -i "sh"` | Opens a shell inside the store |

After changing `.kamal/secrets` or `config/deploy.yml`, run `kamal deploy`.

## Restoring a backup

This **replaces all current data** with the backup.

1. Download the backup file from the `ox-gym-backups` bucket in the R2 dashboard.
2. Copy it to the server:

   ```bash
   scp <file>.sql.gz root@<droplet-ip>:/root/
   ```

3. Stop the store and empty the database:

   ```bash
   kamal app stop
   ssh root@<droplet-ip> 'docker exec ox-gym-store-db psql -U ox -d ox_gym_store -c "DROP SCHEMA IF EXISTS shop_schema CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE;"'
   ```

4. Load the backup:

   ```bash
   ssh root@<droplet-ip> 'gunzip -c /root/<file>.sql.gz | docker exec -i ox-gym-store-db psql -U ox -d ox_gym_store -v ON_ERROR_STOP=1 --single-transaction'
   ```

5. Start the store:

   ```bash
   kamal app boot
   ```

Try this once before launch, so you know it works when you need it.

## Optional

- **Cloudflare proxy (orange cloud):** after the first deploy works, you can turn it on. Set Cloudflare's SSL mode to **Full (strict)**, change `TRUST_PROXY: 1` to `TRUST_PROXY: 2` in `config/deploy.yml`, then run `kamal deploy`.
- **Captcha on checkout (Cloudflare Turnstile):** create a Turnstile widget for the domain. In `config/deploy.yml`, add `TURNSTILE_SITE_KEY: <site key>` under `env: clear:` and `TURNSTILE_SECRET_KEY` under `env: secret:`. Add `TURNSTILE_SECRET_KEY=<secret key>` to `.kamal/secrets`, then run `kamal deploy`.
- **Whole-server backups:** DigitalOcean → droplet → **Backups** (adds 20% to the price).
