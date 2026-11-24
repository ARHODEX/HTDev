# DXCode AI Studio — Manual QA

Prereqs: disposable DB migrated · `AI_STUDIO_V1=1` · xAI key in Settings/Integrations · OWNER login.

## Checklist

- [ ] `/admin/ai-studio` loads Command Center KPIs
- [ ] Settings: save masked key, **Test connection** succeeds, key never shown plaintext after save
- [ ] Models list loads from xAI
- [ ] Research Lab: allowlisted URL capture shows OBSERVED; off-list URL fails
- [ ] Keywords suggest shows `volumeProvenance=UNAVAILABLE`
- [ ] Article Studio: brief → approve → generate → opens Journal draft unpublished
- [ ] Review Studio: publish requires hash; edit article then publish fails
- [ ] Course Studio: creates DRAFT course with modules/lessons; price 0; COMING_SOON
- [ ] Planner: generates ≤3 items; status cannot jump to PUBLISHED
- [ ] Audit: read-only findings for robots/sitemap/home
- [ ] With `AI_STUDIO_V1` unset: AI Studio APIs return 404

## Rollback

Set `AI_STUDIO_V1=0`. Clear XAI credential. Drop AiStudio tables only on disposable DB.
