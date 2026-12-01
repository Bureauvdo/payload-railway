import type { GlobalConfig } from 'payload'

import { Company } from './Company'
import { Settings } from './Settings'

// CORE globals uit de template (instellingen, bedrijfsgegevens, navigatie…), los van de
// site-specifieke content-pagina's in src/content/globals.ts. Ook open voor MCP.
export const coreGlobals: GlobalConfig[] = [Settings, Company]
