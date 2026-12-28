import fs from 'node:fs';

const contentUrl = new URL('../shared/site-content.json', import.meta.url);
export const SITE_CONTENT = JSON.parse(fs.readFileSync(contentUrl, 'utf8'));

export const PROJECT_CATEGORIES = SITE_CONTENT.projectCategories;
export const PROJECT_VISUALS = SITE_CONTENT.projectVisuals.map((item) => item.value);
export const CONTACT_PROJECT_TYPES = SITE_CONTENT.projectTypes;
export const CONTACT_BUDGETS = SITE_CONTENT.budgets;
export const DEFAULT_AVAILABILITY = SITE_CONTENT.availability;
export const FAQ_ITEMS = SITE_CONTENT.faq;
export const SITE_IDENTITY = SITE_CONTENT.identity;
