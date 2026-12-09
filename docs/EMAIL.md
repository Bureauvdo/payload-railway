# Email: choosing a provider at go-live

All outgoing mail from the site (`payload.sendEmail`: forms, admin password resets)
goes through `src/email.ts`. Which provider that is, you decide **at go-live** purely with
env vars on the production environment, without code changes:

| Set | Provider |
|-------|----------|
| `SMTP_HOST` | SMTP (Resend, Brevo, Postmark…) |
| `MS_CLIENT_ID` | Microsoft 365 via the Graph API |
| neither | no sending; Payload logs mails to the console (local, test) |
| both | error on startup: pick one |

Record the choice per site in `CLAUDE.site.md`, so agents and colleagues know which one it is.

## Which one do you pick?

| | SMTP (Resend etc.) | Microsoft 365 (Graph) |
|---|---|---|
| Who has to do something | us; the client (or we) set 3 DNS records | the client's IT admin (Entra ID app, permissions, secret) |
| Code change | no | no |
| Maintenance | none (API key doesn't expire) | client secret expires (portal max. 24 months, longer via CLI), then mail stops **silently** |
| Shows up in Sent Items | no | yes (`saveToSentItems`) |
| Attachments | yes | not yet (throws an error, see `src/email.ts`) |
| Cost | free tier is usually enough | within the client's M365 (a shared mailbox needs no license) |

**Default: SMTP via a transactional service.** Only choose Microsoft 365 if the client
explicitly wants to send from their own mailbox and has an admin who carries out the steps below.
We deliberately don't build password SMTP via `smtp.office365.com`: Microsoft is phasing out
basic auth for SMTP AUTH, and SMTP AUTH is already off by default.

## Sender (both providers)

```
EMAIL_FROM=website@example.com
EMAIL_FROM_NAME=Example
```

With SMTP, `SMTP_FROM` / `SMTP_FROM_NAME` still work as older names (existing sites). With
Microsoft 365, `EMAIL_FROM` is the mailbox mail is sent from; the display name comes from
that mailbox in M365.

## Option 1: SMTP with Resend

1. Account at [resend.com](https://resend.com), **Domains → Add domain** `example.com`.
2. Add the DNS records Resend shows at the client's DNS:
   - **SPF/bounce:** MX + TXT on the subdomain `send` (`send.example.com`). The SPF record on the
     root domain and the MX of the client's own mail are therefore left untouched;
   - **DKIM:** TXT `resend._domainkey` (the value from Resend).
   Wait until Resend shows the domain as *Verified*.
3. **API Keys → Create** (*Sending access* only, restricted to this domain).
4. Railway, production environment:
   ```
   SMTP_HOST=smtp.resend.com
   SMTP_PORT=587
   SMTP_USER=resend
   SMTP_PASS=<api-key>
   EMAIL_FROM=website@example.com
   EMAIL_FROM_NAME=Example
   ```
   If Railway blocks port 587 (timeout), use `SMTP_PORT=2587`.

Brevo or Postmark work the same way: their SMTP host, user and password in the same vars.

## Option 2: Microsoft 365 via Graph

Steps for the **client's IT admin**:

1. **Mailbox:** create (or pick) the sender, preferably a **shared mailbox** such as
   `website@example.com`. It needs no license.
2. **Entra ID → App registrations → New registration**, e.g. "Website e-mail". Single tenant,
   no redirect URI.
3. **API permissions → Add → Microsoft Graph → Application permissions → `Mail.Send`**, then
   **Grant admin consent**. Note: *Application*, not *Delegated*.
4. **Client secret, preferably long-lived via the CLI.** The portal (*Certificates &
   secrets → New client secret*) caps a secret at 24 months. Via the CLI the
   admin can set a longer validity, so nobody has to replace a secret every 1-2
   years (unless a tenant app-management policy limits that). Recommended:
   ```bash
   # Azure CLI (--append keeps existing secrets)
   az ad app credential reset --id <client-id> --display-name website --years 10 --append
   ```
   ```powershell
   # or Microsoft Graph PowerShell (note: the app's object ID, not the client ID)
   Add-MgApplicationPassword -ApplicationId <object-id> -PasswordCredential @{ displayName = 'website'; endDateTime = (Get-Date).AddYears(10) }
   ```
   **Trade-off:** longer validity is less secure, and Microsoft recommends shorter lifetimes.
   A leaked secret could send mail for years; that is why step 5 (restricting the app to that one
   mailbox) is mandatory here. In all cases, set a **calendar reminder** before the
   expiry date. If the secret does expire, only the mail stops (including the
   admin password reset), with no warning on the site itself (only an error in the logs).
   Nothing is lost: if the site stores form submissions in the admin (e.g.
   contact requests), they simply stay there.
5. **Restrict the app to that one mailbox.** Without this step the app may send mail on behalf of *every* mailbox in
   the tenant. Via Exchange Online PowerShell:
   ```powershell
   New-DistributionGroup -Name "Website e-mail" -Type Security -PrimarySmtpAddress website-app@example.com
   Add-DistributionGroupMember -Identity "Website e-mail" -Member website@example.com
   New-ApplicationAccessPolicy -AppId <client-id> -PolicyScopeGroupId website-app@example.com `
     -AccessRight RestrictAccess -Description "Website may only send as website@example.com"
   Test-ApplicationAccessPolicy -AppId <client-id> -Identity website@example.com   # → Granted
   ```
   Or the newer **RBAC for Applications** in Exchange Online (management scope on that
   mailbox + the *Application Mail.Send* role); in that case don't grant tenant-wide `Mail.Send` in Entra.
6. Send us: the **Tenant ID**, **Client ID** (Application ID), **Client secret** (through a
   secure channel, not by regular email) and the mailbox address.

DNS: for M365 clients the SPF already contains `include:spf.protection.outlook.com`; nothing needs to be added.
The admin can optionally enable DKIM for the domain in Microsoft Defender (recommended).

Railway, production environment:

```
MS_TENANT_ID=<tenant-id>
MS_CLIENT_ID=<client-id>
MS_CLIENT_SECRET=<client-secret>
EMAIL_FROM=website@example.com
```

## Testing at go-live

Send a test mail via the live domain, e.g. **/admin → log out → Forgot password**
with your own admin account, or a form on the site. If nothing arrives, check the
Railway logs: the error from Resend/Microsoft is in there verbatim (e.g. `403` = permissions
or access policy, `401`/token error = wrong or expired secret).

The link in the password reset mail is only absolute (`https://www.example.com/admin/reset/…`)
when `SITE_URL` is set (that domain is then in the `csrf` list of `payload.config.ts`);
without `SITE_URL` it is relative and doesn't work from a mailbox.
