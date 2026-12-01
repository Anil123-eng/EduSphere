# Course Content and Repository Governance

## Branches
- `main` is protected and requires pull request review, passing CI, and linear history.
- Changes to migrations and assessment versions require a migration/content review.
- Feature work uses `feature/<assessment-or-change>` branches.

## Course content versioning
- Assessment questions belong to immutable `assessment_versions`.
- Re-evaluation changes attempt outcomes but does not silently alter historical question versions.
- Course changes should be recorded in `course_change_history` with actor, action, and change payload.

## Migration review
- Every migration is append-only or explicitly approved for destructive changes.
- Migrations run in numeric filename order and must preserve existing data.
- Release jobs require migration success before application rollout.
