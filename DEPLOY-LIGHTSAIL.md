# Deploy Season 5 to AWS Lightsail (Ubuntu 24.04, 2 GB)

Domain: **qs5.drabdulshakeel.in**. Bucket: **amzn-s3-qiraat-bucket** (us-east-1).

## 0. In the Lightsail console
1. **Networking → Static IP**: create one and attach it to the instance.
2. **Networking → IPv4 firewall**: make sure HTTP (80) and HTTPS (443) are allowed (SSH 22 is already there).
3. At your domain provider, add an **A record**: `qs5.drabdulshakeel.in` → the static IP.
4. Connect with the **Connect using SSH** button (or your own SSH key).

## 1. Swap (so the build doesn't run out of memory)
```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

## 2. Install software
```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install git nginx mariadb-server build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt -y install nodejs
sudo npm install -g pm2
node -v   # should be v22.x
```

## 3. Database
```bash
sudo mysql_secure_installation   # answer Y to everything, set a root password
sudo mysql
```
Inside MySQL (pick your own strong password):
```sql
CREATE DATABASE quran_competition_s5 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'qiraat'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON quran_competition_s5.* TO 'qiraat'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## 4. Put the code on the server
**Option A – from your Mac (no GitHub needed).** Run this on the Mac, not the server:
```bash
rsync -avz --exclude node_modules --exclude .next --exclude .env.local \
  -e "ssh -i ~/path/to/LightsailKey.pem" \
  "/Applications/XAMPP/xamppfiles/htdocs/WebsitesAndApps/Qiraat Competitions/quran-competition-s5/" \
  ubuntu@YOUR_STATIC_IP:/home/ubuntu/qiraat-s5/
```
(Download the key from Lightsail → Account → SSH keys.)

**Option B – GitHub (public repo, no login needed on the server):**
```bash
git clone https://github.com/azlanajju/qiraat-s5.git /home/ubuntu/qiraat-s5
```

## 5. Settings file on the server
```bash
cd /home/ubuntu/qiraat-s5
nano .env.local
```
Paste and fill in (**do NOT add `NEXT_PUBLIC_REGISTRATION_FORCE_OPEN`** – that is only for the local demo):
```
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_NAME=quran_competition_s5
DATABASE_USER=qiraat
DATABASE_PASSWORD=CHANGE_ME_STRONG_PASSWORD

NEXT_PUBLIC_APP_URL=https://qs5.drabdulshakeel.in

# Signs admin/judge logins. Paste the output of: openssl rand -hex 32
SESSION_SECRET=

AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=          # same keys as in your Mac's .env.local
AWS_SECRET_ACCESS_KEY=
AWS_S3_BUCKET_NAME=amzn-s3-qiraat-bucket
NEXT_PUBLIC_AWS_S3_BUCKET_NAME=amzn-s3-qiraat-bucket
```
```bash
chmod 600 .env.local
```

## 6. Build and start
```bash
cd /home/ubuntu/qiraat-s5
npm ci
npm run build
pm2 start npm --name qiraat-s5 -- start -- -p 3000
pm2 save
pm2 startup   # then copy-paste the command it prints
```

## 7. Create tables and an admin
```bash
curl -s -X POST http://127.0.0.1:3000/api/db/init
mysql -u qiraat -p quran_competition_s5 < database-setup-admins.sql
node scripts/create-admin.js admin@yourdomain.com 'AdminPassword' 'Admin Name'
```

## 8. nginx (web server) + HTTPS
```bash
sudo nano /etc/nginx/sites-available/qiraat
```
```nginx
server {
    listen 80;
    server_name qs5.drabdulshakeel.in;

    client_max_body_size 20M;   # ID card uploads pass through the server

    # Database setup route must not be reachable from the internet
    location /api/db/ { deny all; }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
    }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/qiraat /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo apt -y install certbot python3-certbot-nginx
sudo certbot --nginx -d qs5.drabdulshakeel.in
```

## 9. S3 CORS
In the S3 bucket → Permissions → CORS, `AllowedOrigins` must include `https://qs5.drabdulshakeel.in` (video uploads go straight from the browser to S3).

## Check it works
- `https://qs5.drabdulshakeel.in` loads with the padlock; the registration page says "Opens Soon" before 10 Dec.
- Log in at `/admin/login` with the admin from step 7; the dashboard and **Logs** page load.
- Create a judge, log in at `/judge/login` in a private window.
- From 10 Dec: register a test student with a short video, then delete it.

## 10. CloudFront CDN for videos (optional)
Videos then stream from the nearest AWS edge (faster, and the first 1 TB/month is free). Uploads still go directly to S3.
Video links are plain CloudFront links (no expiry). **ID cards never go through CloudFront**: they always use 1-hour signed S3 links, and the bucket policy below stops CloudFront from reading them at all.

1. **CloudFront → Distributions → Create distribution**
   - If it asks for a plan: **Pay as you go** (1 TB/month free; the Free plan's allowance is only 100 GB/month).
   - Name: `qiraat-s5-videos`. Type: **Single website or app**. Leave the domain empty.
   - Origin type **Amazon S3** → Browse S3 → `amzn-s3-qiraat-bucket`. Leave the origin path empty.
   - Settings: **Use recommended origin settings** (this sets up Origin Access Control and caching).
   - Security protections (WAF): do not enable (it costs extra on pay as you go).
   - Create. Note the **domain** (`dxxxx.cloudfront.net`) and the **distribution ID** (`E1ABC...`).
   - **Do step 2 straight away.** AWS adds a bucket policy by itself that lets CloudFront read the whole bucket, ID cards included.
2. **S3 → amzn-s3-qiraat-bucket → Permissions → Bucket policy → Edit.** Replace the statement AWS added with this one (only the video folders, not `student-id-cards/`); keep any unrelated statements. Replace `YOUR_AWS_ACCOUNT_ID` (top-right menu in the AWS console) and `E1ABC...` (your distribution ID):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "CloudFrontReadVideosOnly",
         "Effect": "Allow",
         "Principal": { "Service": "cloudfront.amazonaws.com" },
         "Action": "s3:GetObject",
         "Resource": [
           "arn:aws:s3:::amzn-s3-qiraat-bucket/students/*",
           "arn:aws:s3:::amzn-s3-qiraat-bucket/hls/*"
         ],
         "Condition": {
           "StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::YOUR_AWS_ACCOUNT_ID:distribution/E1ABC..." }
         }
       }
     ]
   }
   ```
   Do **not** use CloudFront's "Copy policy" as is: it allows the whole bucket, including ID cards. Keep "Block all public access" on.
3. On the server, add to the env file the app uses (`.env.local`, or `.env` if there is no `.env.local`). Only this line; no key pair needed:
   ```
   CLOUDFRONT_DOMAIN=dxxxx.cloudfront.net
   ```
   Then `pm2 restart qiraat-s5`.
4. Test (after the distribution shows "Deployed", ~5–10 min): open a video in the judge portal; its address should start with `https://dxxxx.cloudfront.net/students/...` and play. Then check `https://dxxxx.cloudfront.net/student-id-cards/<a real file>` gives **AccessDenied**. An ID card in the admin panel should still open from `...s3.amazonaws.com/...` with a long signed address.

To switch CloudFront off: set `USE_CLOUDFRONT=false` (or remove `CLOUDFRONT_DOMAIN`) and restart. Links go back to signed S3 URLs.

## Updating later
```bash
# push from the Mac, then on the server:
cd /home/ubuntu/qiraat-s5 && git pull && npm ci && npm run build && pm2 restart qiraat-s5
# adds any new tables/columns (safe to run every time; existing data is kept)
curl -s -X POST http://127.0.0.1:3000/api/db/init
```

## Useful commands
- Logs: `pm2 logs qiraat-s5`
- Status: `pm2 status`, `free -h`
- Restart: `pm2 restart qiraat-s5`
