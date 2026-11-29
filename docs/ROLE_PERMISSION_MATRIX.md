# LOCALFIT — Role & Permission Matrix

Roles are stored in `public.user_roles` (`user`, `contributor`, `shop_owner`, `moderator`, `admin`) and checked via `public.has_role()` and `public.is_staff()` in RLS policies.

| Capability | Guest | User | Contributor | Shop Owner | Moderator | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Browse public shops, map, routes, deals | Yes | Yes | Yes | Yes | Yes | Yes |
| Save shops & manage own collections | Local | Yes | Yes | Yes | Yes | Yes |
| Publish check-ins & reviews | No (preview) | Yes | Yes | Yes | Yes | Yes |
| Submit new shops / field evidence | No (preview) | Yes | Yes | Yes | Yes | Yes |
| Claim & update own verified shop | No | Request | Request | Own Shop | Yes | Yes |
| View own points & campaign reward ledger | No | No | Own Only | No | All | All |
| Review & approve **others'** submissions | No | No | **Never** | No | Yes | Yes |
| Approve **own** submission | **Never** | **Never** | **Never** | **Never** | **Never** | **Never** |
| Manage campaigns, budgets & payout batches | No | No | No | No | No | Yes |
| Assign roles & view `admin_audit_logs` | No | No | No | No | No | Yes |
