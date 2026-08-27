# Self-Hosting Jitsi for Free (Oracle Cloud Always Free Tier)

This gets you the **full in-app embedded meeting experience with no time
limit**, at **$0/month forever** — no credit card charges, ever, as long as
you stay within Oracle's "Always Free" allowance (which is generous enough
for a small team's meetings). This is a one-time setup of about an hour.

If you'd rather skip this for now, the app already falls back to opening
`meet.jit.si` in a new tab automatically (see the message you saw about
embedding) — that works today with zero setup, just with the call
happening outside the app's UI. Come back to this guide whenever you want
the full experience.

## Why Oracle Cloud specifically

Most "free tier" cloud offers (AWS, Google Cloud, Azure) are free for 12
months and then start charging. Oracle Cloud's Always Free tier is
different — it's free indefinitely, and its free ARM-based VM
(4 CPUs / 24 GB RAM) is comfortably enough to run Jitsi for a 15-person
team.

## 1. Create your Oracle Cloud account

1. Go to **https://www.oracle.com/cloud/free/** and click **Start for
   free**.
2. Sign up with your email. You will be asked for a credit card for
   identity verification — this is standard practice and Oracle does not
   charge it as long as you stay on Always Free resources, which is what
   this guide uses throughout.
3. Pick your **Home Region** carefully during signup — choose one close to
   you or your team, since **this cannot be changed later** without
   creating a new account.

## 2. Create your free VM

1. In the Oracle Cloud Console, go to the hamburger menu → **Compute** →
   **Instances**.
2. Click **Create Instance**.
3. **Name**: `team-meet-jitsi`
4. **Image and shape**:
   - Click **Edit** next to "Image and shape".
   - For **Image**, choose **Canonical Ubuntu** (22.04 or later).
   - For **Shape**, click **Change shape**, select **Ampere** (ARM), and
     pick **VM.Standard.A1.Flex**. Set **4 OCPUs** and **24 GB memory** —
     this is the largest Always Free configuration and costs $0.
5. **Networking**: leave the defaults (it will create a new VCN for you).
6. **Add SSH keys**: select **Generate a key pair for me**, then click
   **Save private key** — save this file somewhere safe (e.g.
   `~/oracle-team-meet-key.pem`). You need it to log into the server.
7. Click **Create**. Wait a few minutes for the instance to show a
   **Running** status.
8. Note the **Public IP Address** shown on the instance's details page —
   you'll need it repeatedly below.

## 3. Open the required ports (firewall rules)

Oracle blocks most ports by default. Open the ones Jitsi needs.

1. On your instance's details page, click the link under **Primary VNIC**
   → **Subnet** (this takes you to the subnet's page).
2. Click the **Default Security List** link.
3. Click **Add Ingress Rules** and add these one at a time (Source CIDR:
   `0.0.0.0/0` for all of them):

   | Protocol | Port | Purpose |
   |---|---|---|
   | TCP | 80 | HTTP (for Let's Encrypt certificate setup) |
   | TCP | 443 | HTTPS (the actual video app) |
   | TCP | 4443 | Jitsi fallback video/audio |
   | UDP | 10000 | Jitsi's main video/audio channel |

4. Separately, the VM itself also firewalls its own ports (Ubuntu's
   `ufw` / `iptables`) — we'll open those in step 5 below once you're
   logged in.

## 4. Point a domain (or subdomain) at your server

You need a real domain name pointed at your server's public IP — Jitsi's
automatic HTTPS certificate setup requires this (it won't work against a
bare IP address).

If you don't already have a domain, options include Namecheap, Google
Domains successor Squarespace Domains, or Cloudflare Registrar — typically
$10–15/year for a `.com`. If you already have a domain for something else
(e.g. the one your Vercel app might use), you can just add a subdomain.

Once you have a domain:

1. Go to your domain's DNS settings (wherever you registered it).
2. Add an **A record**:
   - **Host/Name**: `meet` (this creates `meet.yourdomain.com`)
   - **Value/Points to**: your Oracle instance's public IP from step 2
   - **TTL**: default is fine
3. Wait 5–30 minutes for DNS to propagate. You can check with:
   ```bash
   ping meet.yourdomain.com
   ```
   It should resolve to your server's IP.

## 5. Connect to your server and install Jitsi

Open a terminal on your own computer (not the Oracle Console) and connect:

```bash
chmod 400 ~/oracle-team-meet-key.pem
ssh -i ~/oracle-team-meet-key.pem ubuntu@<your-server-public-ip>
```

Type `yes` if asked to confirm the connection.

Once connected, open the VM's own firewall for the same ports:

```bash
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 4443 -j ACCEPT
sudo iptables -I INPUT -p udp --dport 10000 -j ACCEPT
sudo netfilter-persistent save
```

Install Docker:

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker $USER
newgrp docker
```

Now follow **`docs/JITSI_DEPLOYMENT.md`** in this project starting from
**Section 2 ("Get the official docker-compose setup")** onward — everything
from that point is identical regardless of which cloud provider you're on.
Use `meet.yourdomain.com` (the subdomain you set up in step 4) wherever
that guide says `meet.example.com`.

## 6. Connect it to your app

Once your Jitsi server is up and you can open `https://meet.yourdomain.com`
in a browser directly, update your app's environment variables — both in
`.env.local` for local development and in Vercel's Environment Variables
for production:

```bash
NEXT_PUBLIC_JITSI_DOMAIN=meet.yourdomain.com
JITSI_INTERNAL_SECRET=<the JWT secret you set in JITSI_DEPLOYMENT.md>
```

Redeploy (or restart `npm run dev` locally). Since `meet.yourdomain.com` is
no longer `meet.jit.si`, the app automatically switches back to the full
in-app embedded experience — you won't see the "opens in a new tab"
fallback anymore, and there's no 5-minute limit.

## Keeping it running and free

- Oracle's Always Free resources don't expire, but Oracle does reclaim
  **idle** Always Free VMs after a period of very low CPU usage (this is
  meant to catch abandoned trial accounts, not active servers). If your
  team uses the app regularly, this won't trigger. If you're worried about
  it during a quiet period, Oracle sends a warning email before reclaiming
  anything.
- Keep your server updated occasionally:
  ```bash
  ssh -i ~/oracle-team-meet-key.pem ubuntu@<your-server-ip>
  cd docker-jitsi-meet && git pull && docker compose pull && docker compose up -d
  ```

## If you get stuck

Come back and paste me the exact error or the step you're stuck on — this
is a longer setup than everything else in this project, and it's normal to
hit a snag on a cloud provider's console the first time.
