import type { CollectionConfig } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  // API-key per gebruiker: autopilot (provision, import) werkt met een key, niet met een wachtwoord.
  auth: { useAPIKey: true },
  fields: [
    // Email added by default
    // Add more fields as needed
  ],
  versions: false,
}
