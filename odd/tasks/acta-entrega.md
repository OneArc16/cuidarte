# Acta de entrega
Objective: new "Acta de entrega" module cloned in behavior/permissions from Registro de alimentación, with admin-managed categories in Ajustes.
Branch: feat/acta-entrega (from feat/actas-alimentacion-home-incremental). Delivery: ask-on-risk. Runners: API `node --import tsx --test` (apps/api), web `vitest run` (apps/web).

## Specs
- S1: "Crear un modulo llamado acta de entrega con los permisos iguales de Registro de alimentacion". New permission keys `actas_entrega.view|create|edit|delete`, same role defaults as `alimentacion.*`; the migration copies each user's existing `alimentacion.view|create|edit|delete` grants to the matching `actas_entrega.*` key.
- S2: "este sera muy similar en el comportamiento y en el uso" — list page with search/month/centro filters, floating "+" button (tooltip "Agregar acta de entrega"), create page, edit page, delete (single and bulk), sidebar/home module entry, audit log on create/update/delete. Import/export/PDF/bulk-import features of alimentación are NOT cloned.
- S3: "acta de entrega tendra un boton para hacer la creacion en este seleccionas la categoria y en la descripcion lo que se dio este lo escribira el usuario". Create form: required category select (active categories of the centro), required free-text description (max 2000 chars), delivery date (default today).
- S4: "seleccionando tambien a los adultos mayores que esten activos en el programa". Adultos selector reuses the alimentación "Agregar adultos mayores" panel behavior (search, "Agregar todos") and only offers adultos active in the program on the delivery date (`adultoMayorActiveInProgramOn`).
- S5: "En ajustes crear un boton minimalistas con el mismo diseño de los otros para crear las categorias". New `ajustes-page__icon-button` in the Ajustes header opening a dialog to list, create, rename, and activate/deactivate acta categories (per centro). Per L5: "este hazlo con los permisos iguales al de alimentacion" — list needs `actas_entrega.view|create|edit`, manage needs `actas_entrega.create|edit` (role fallback actaEntregaAccess/EditorRoleValues); button visible only to managers. Ajustes page route guard unchanged.
- S6: "las dos categorias seran Dotacion y Salida de campo" — migration 0076 seeds "Dotación" and "Salida de campo" for every existing centro.
- Assumption A1: like alimentación, creation stores one acta row per selected adulto mayor (shared categoría/descripción/fecha); the list shows one row per adulto. No uniqueness per adulto/date.

## Tasks
- T1 [S1,S3,S5] foundation: schema tables, migration 0076, contracts, permission catalog/defaults — inline — done (479fe2c)
- T2 [S5] categorías API module + Ajustes button/dialog — delegated (parallel writer A) — done
- T3 [S2,S3,S4] actas API module + web feature + routing + sidebar — delegated (parallel writer B) — done
- T4 [S1-S5] wiring (app.module), seam check: typecheck + full suites — inline — done

## Log
- L1 (2026-12-30): "Crear un modulo llamado acta de entrega con los permisos iguales de  Registro de alimentacion, este sera muy similar en el comportamiento y en el uso, acta de entrega tendra un boton para hacer la creacion en este seleccionas la categoria y en la descripcion lo que se dio este lo escribira el usuario, seleccionando tambien a los adultos mayores que esten activos en el programa"
- L2 (2026-12-30): categories source → "En ajustes crear un boton minimalistas con el mismo diseño de los otros para crear las categorias"
- L3: route: T2/T3 delegated under Writer trigger (a): two independent units with disjoint surfaces, each several hundred lines, launched together after T1.
- L4: T1 checks — contracts build OK, api+web typecheck OK. Baseline failures (pre-existing on base): api tenant-branding.contracts.test.ts; web suite 29 failing flow tests on base (22 after T1, flaky timeouts).
- L5 (2026-12-30): user, after not seeing the button (writers still running, migration not applied, modules not registered): "no lo veo, este hazlo con los permisos iguales al de alimentacion". S5 permission rewritten; writer A notified.
- L6 (2026-12-30): "se me olvido decirte las dos categorias seran Dotacion y Salida de campo" → S6 added; seed appended to 0076 (not yet applied).
- L7: T2 checks — categorias API tests 14/14; web ajustes-acta-entrega-categorias 3/3. T3 checks — acta API + home tests 32/32; web acta-entrega-flow 7/7 + permissions unit. T4 — home-page.tsx routing + app.module registration; migration 0076 applied locally (2 centros × Dotación/Salida de campo; actas_entrega.* grant counts equal alimentacion.* counts 7/4/4/4). Seam: api 478/479 (only pre-existing tenant-branding), web 23 failing all present on base (base 29), typechecks clean.
- L8: independent verifier — no blockers; S1-S6 and A1 PASS (API 41/41, web 10/10). Nits: create/edit share "manage" like alimentación. Optional probe: repo-level cross-tenant bulk delete integration test (not added; needs test DB).
- L9 (2026-12-30): user: "Necesito los botanes para agregar y cancelar flotando como el de alimentacion" → floating actions bar (≥4 adultos, cloned from alimentación) in acta-entrega-batch-form; RED→GREEN test; acta flow 8/8; web suite failures all pre-existing/flaky (3 extra passed in isolation).
- L10 (2026-12-30): user: "Hazlo como en alimentacion, el nombre de la persona y en los despliegues dependiendo la categoria" + choice "Solo persona" → table grouped per adulto (count, latest date, categorías, latest description), expandable detail rows with categoría, per-acta checkbox + edit, group select/delete. Tests 9/9; web suite failures pre-existing/flaky.
- L11 (2026-12-30): user: "Quitame la categoria y descripcion del principal, ya que eso se ve en sus individuales" → parent row categoría/descripción cells emptied; tests 9/9; web suite 22 failing, all on base list.
