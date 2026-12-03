-- Run manually only after stopping jobs and the erasure service and removing
-- membership grants to accessloop_erasure from any login roles.
DROP FUNCTION public.erase_user_controlled(uuid, text);
DROP TABLE chain_head_export_state, audit_verification_state, audit_verification_cursors;
DROP INDEX loans_reminder_due_idx;
ALTER TABLE loans DROP COLUMN due_soon_reminder_at, DROP COLUMN overdue_reminder_at;
-- DROP ROLE accessloop_erasure requires it to have no remaining grants/dependencies.
