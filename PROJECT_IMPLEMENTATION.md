# Development checkpoint — December 17, 2026

Canonical checkout: /workspace/sites/zyfra-project-studio/.sites-checkout.
Preserve existing project, comparisons, saved documents and the Madanir financial baseline.

Implemented in the current increment:
- Food-only user Excel library: 910 food metrics + 48 common systems, 413 conditional norms, original sources/limitations, 134 stages, 255 equipment entries, 43 routes, 95 source records. No nonfood sectors.
- Project-owned stable metric register; add/edit/delete/recover; selected flags survive scope exclusion. Actual/norm/target distinct. Do not infer fact from norm.
- Hierarchical operation filtering and tree; bindings by BPMN element ID; editable BPMN draft with explicit apply/cancel; Excel import preview, bulk binding, collision decisions and cancellation without mutation.
- Explicit new-metric financial models; numeric norm checks; annual NPV/IRR/MIRR/PI/PP/DPP based on existing project cash flow; selectable monthly charts. No MNPV without a defined methodology.

Preserve overall roadmap:
- Phase dates/names/duration editing, overlapping phases, three-month clickable work calendar, positive weekend overrides, Excel calendar import preview and capacity-based resource warnings are implemented. Existing phase × role effort matrix remains the shared workload source.
- Payment event binding and arbitrary finance-component schedules are not part of the current implementation yet; current Commercial schedule still uses month numbers.
- Deep automated causal inference from arbitrary uploaded BPMN/Excel is not implemented. New metrics default to control, not fabricated financial effects.
- Continue thorough runtime/browser QA before deploy; add README and package new scripts/vendors/licenses.

## Version 25
- Matching is grouped by BPMN parent, supports separate goal and data-source filters, hiding empty operations, drag/keyboard pane resizing, range selection and a cross-operation review before applying. Selection drafts survive closing/reloading and are isolated by project and scope. User-confirmed operation types are project-local.
- Compatibility rules precede reciprocal rank fusion of rule-based scores, BM25 and technological concept overlap. Ranking is not a probability or guarantee; the selection keeps sourced norms distinct from actual/target values. Large analysis runs incrementally and can be closed.
- Phase duration updates role effort proportionally, preserving FTE and feeding the common cost model. Shifting the start alone preserves effort. Relative role work windows are retained.
- Import guide scrolls at desktop zoom; layouts use bounded dialog heights and responsive controls. The original user guide is available from the entrance page and offline HTML.
