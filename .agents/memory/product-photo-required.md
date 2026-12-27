---
name: Required product photos
description: Product-photo rule for new seller-created products and legacy catalog entries.
---

Require at least one uploaded product photo when a seller creates a product. Enforce the rule in BizIci Pro and at the API boundary. Keep existing photo-less products editable and displayable for compatibility; retain a clear customer-facing fallback for those older records.

**Why:** The user said a new product should not be creatable without at least one product photo.

**How to apply:** Validate only product creation, not updates to existing legacy products. Require a valid uploaded photo URL at the API, and keep an explanatory seller UI state until a photo is selected.
