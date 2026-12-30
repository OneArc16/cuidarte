# Acta de entrega
Objective: new "Acta de entrega" module cloned in behavior/permissions from Registro de alimentación, with admin-managed categories in Ajustes.
Branch: feat/acta-entrega (from feat/actas-alimentacion-home-incremental). Delivery: ask-on-risk. Runners: API `node --import tsx --test` (apps/api), web `vitest run` (apps/web).

## Specs
- S1: "Crear un modulo llamado acta de entrega con los permisos iguales de Registro de alimentacion". New permission keys `actas_entrega.view|create|edit|delete`, same role defaults as `alimentacion.*`; the migration copies each user's existing `alimentacion.view|create|edit|delete` grants to the matching `actas_entrega.*` key.
- S2: "este sera muy similar en el comportamiento y en el uso" — list page with search/month/centro filters, floating "+" button (tooltip "Agregar acta de entrega"), create page, edit page, delete (single and bulk), sidebar/home module entry, audit log on create/update/delete. Import/export/PDF/bulk-import features of alimentación are NOT cloned.
- S3: "acta de entrega tendra un boton para hacer la creacion en este seleccionas la categoria y en la descripcion lo que se dio este lo escribira el usuario". Create form: required category select (active categories of the centro), required free-text description (max 2000 chars), delivery date (default today).
- S4: "seleccionando tambien a los adultos mayores que esten activos en el programa". Adultos selector reuses the alimentación "Agregar adultos mayores" panel behavior (search, "Agregar todos") and only offers adultos active in the program on the delivery date (`adultoMayorActiveInProgramOn`).
- S5: "En ajustes crear un boton minimalistas con el mismo diseño de los otros para crear las categorias". New `ajustes-page__icon-button` in the Ajustes header opening a dialog to list, create, rename, and activate/deactivate acta categories (per centro), guarded by `ajustes.actividades.manage`.
- Assumption A1: like alimentación, creation stores one acta row per selected adulto mayor (shared categoría/descripción/fecha); the list shows one row per adulto. No uniqueness per adulto/date.

## Tasks
- T1 [S1,S3,S5] foundation: schema tables, migration 0076, contracts, permission catalog/defaults — inline — pending
- T2 [S5] categorías API module + Ajustes button/dialog — delegated (parallel writer A) — pending
- T3 [S2,S3,S4] actas API module + web feature + routing + sidebar — delegated (parallel writer B) — pending
- T4 [S1-S5] wiring (app.module), seam check: typecheck + full suites — inline — pending

## Log
- L1 (2026-12-30): "Crear un modulo llamado acta de entrega con los permisos iguales de  Registro de alimentacion, este sera muy similar en el comportamiento y en el uso, acta de entrega tendra un boton para hacer la creacion en este seleccionas la categoria y en la descripcion lo que se dio este lo escribira el usuario, seleccionando tambien a los adultos mayores que esten activos en el programa"
- L2 (2026-12-30): categories source → "En ajustes crear un boton minimalistas con el mismo diseño de los otros para crear las categorias"
- L3: route: T2/T3 delegated under Writer trigger (a): two independent units with disjoint surfaces, each several hundred lines, launched together after T1.
