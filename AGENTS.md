# Project rules
- Keep all visitor-facing copy in the Russian and Tajik translation dictionaries so language switching covers every section.
- Share the uploaded logo through a single asset-backed Logo component so the header and footer stay consistent.
- Keep booking as a frontend demonstration until real submission is requested; never imply an unsent request was received.
- Centralize official contact links in one module so the contact section and footer cannot diverge.
- Store bilingual review content only in the reviews table and use one shared query with periodic refetch; deleted reviews must never return from dictionary fallbacks.
- Enforce review deletion through database RLS and a protected user_roles table; /admin uses verified email/password authentication, never client-side passwords or role storage.
- Keep client reminder eligibility in a service-role-only database function and invoke delivery through managed authenticated HTTP schedules; this centralizes privacy and deduplication without exposing client contacts.