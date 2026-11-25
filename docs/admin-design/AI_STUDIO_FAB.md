# AI Studio floating assistant

AI Studio is the admin shell assistant, not a sidebar or footer item. Deep tools remain at `/ai-studio/*` and open from the chat when the page needs them.

## Open it

On any signed-in admin page, use the **AI Studio** button at the bottom end of the screen (left side in RTL). Escape closes the sheet. The button stays available even when `ai_studio.read` is missing; the chat itself requires that permission.

The sheet sends the current route, title, headings, and a short excerpt of `[data-admin-page]`. Suggestions are for that page.

## Autonomy

Publishing without the human review queue happens only when all of these are true:

- SystemConfig / env `ai.content_auto.publish` (`CONTENT_AUTO_PUBLISH`) is on
- the account has `ai_studio.publish` (owner bypasses, same as other admin checks)
- the article job is `WAITING_APPROVAL`, QA `ok` is true, and the content hash still matches

The model cannot choose to publish. A chat phrase such as «منتشر کن», or the sheet button, calls the existing review publish path. If any gate fails, the sheet links to `/ai-studio/review` and does not write.

Turns and outcomes are stored as `AiStudioAuditEvent` (`assistant.turn`, `assistant.act`) without the page excerpt. Later suggestions on the same route family reuse that history.

## API

BFF: `POST /api/admin/ai-studio/assistant/turn` and `POST /api/admin/ai-studio/assistant/act` (proxied to Nest). Both require `ai_studio.read`. The act route checks publish permission again before writing.

Nest must be rebuilt from this worktree (`apps/api/dist`) because the dev API serves compiled output. The dev process also needs `AI_STUDIO_V1=1`. That flag is not in `.env`; without it these routes 404 like the rest of AI Studio.

## Remaining gaps

- Autonomous writes are limited to publishing one QA-passed article job. The assistant does not edit pages, courses, or settings by itself.
- The model only drafts the reply and suggestions. It cannot choose a mutation.
- Learning is a 90-day count of `assistant.turn` / `assistant.act` events for the same top-level route. Page text is not stored, and nothing is fine-tuned.
- Daily budget skips the model only when estimated spend is known. Unknown token prices record as zero, so the cap often does not trip.
