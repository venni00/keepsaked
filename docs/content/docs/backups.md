---
title: Encrypted S3 backups
description: Schedule a snapshot, bind secrets and test a restore.
weight: 5
icon: lock
---
## Generate an offline recovery key

Install age on a trusted computer. Run these commands outside the project directory. Keep a second protected copy of the identity. Losing every copy makes recovery impossible.

```sh
umask 077
age-keygen -o keepsaked.agekey
age-keygen -y keepsaked.agekey
```

Only the public recipient beginning with age1 belongs on the Worker. Create a private bucket and a dedicated access key with permission to put objects under one prefix. Restrict reading and deletion to a separate recovery identity.

## Enable the schedule

Merge these keys into the existing local configuration. Keep the existing vars. The URL includes the bucket and optional prefix using the provider's addressing convention. The region must match the provider's SigV4 signing region. The example runs daily at 03:00 UTC.

```json
{
  "triggers": {"crons": ["0 3 * * *"]},
  "vars": {
    "S3_URL": "https://s3.example.org/my-bucket/keepsaked",
    "S3_REGION": "eu-central-1",
    "AGE_RECIPIENT": "age1REPLACE"
  },
  "secrets_store_secrets": [
    {"binding":"S3_KEY","store_id":"STORE_ID","secret_name":"keepsaked-id"},
    {"binding":"S3_SECRET","store_id":"STORE_ID","secret_name":"keepsaked-secret"}
  ]
}
```

Create the two secrets in Cloudflare Secrets Store with Workers scope and use their actual names above. Alternatively omit secrets_store_secrets and set the two Worker secrets interactively.

```sh
npx wrangler secret put S3_KEY -c wrangler.local.jsonc
npx wrangler secret put S3_SECRET -c wrangler.local.jsonc
npm run deploy
```

Omitting S3_URL disables uploads. Each scheduled run reads Git directly and encrypts the JSON before signing the PUT request. The filename includes the UTC date and head SHA. Repeated backups of the same head on the same date use the same key. Configure retention and versioning on the bucket. Monitor scheduled failures and missing objects.

## Restore drill

Download a snapshot to a protected directory. Decrypt it locally.

```sh
umask 077
age --decrypt -i keepsaked.agekey -o restore.json snapshot.json.age
jq '.head, (.links | length)' restore.json
```

Import into an empty isolated instance through **Settings → Import**. Compare counts, notes and a sample of links. Imports create fresh commits and timestamps, skipping matching IDs or URLs. Keep plaintext exports off shared disks. A snapshot contains current bookmarks and recent commit summaries. For full history, periodically clone the private repository and create a separate encrypted Git bundle.

```sh
git bundle create keepsaked.bundle --all
git bundle verify keepsaked.bundle
age -r YOUR_PUBLIC_RECIPIENT -o keepsaked.bundle.age keepsaked.bundle
```
