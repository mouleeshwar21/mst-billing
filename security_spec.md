# MST Billing Security Specification

## 1. Access Control & Data Invariants
1. **Direct Username + Operator + Scrypt Password Authentication**: Operators log in directly using Username (`mst2011` or executive `mstraders2011`), Operator Name (for `mst2011`), and Password without requiring per-operator Google email accounts.
2. **No Plaintext Credentials in Firestore or Client Code**: Operator password verification and password changes (`addOperator` / `updateOperatorPassword`) are executed server-side using salted `crypto.scryptSync` and `crypto.timingSafeEqual`. Firestore `/users/{userId}` forbids writing or modifying any `password` key and accepts only salted scrypt digests (`passwordSalt`, `passwordHash`).
3. **HttpOnly Signed Cookies & CSRF Protection**: Both executive (`mstraders2011`) and operator (`mst2011`) logins issue HMAC-SHA256 signed `HttpOnly` session cookies (`SameSite=None; Secure; Partitioned` over HTTPS) verified via `GET /api/auth/session`, with `X-Requested-With` and `Origin`/`Host` validation on all auth `POST` endpoints.
4. **Global Default-Deny**: Unknown Firestore paths fail closed (`match /{document=**} { allow read, write: if false; }`).
5. **Schema & Bounds Enforcement**: Every document ID matches `^[a-zA-Z0-9_\-\.]+$` (<= 128 chars), numeric weights/amounts enforce valid `number` bounds, and array/string lengths are capped against Denial-of-Wallet attacks.

## 2. Key Guardrails & Validations
1. **Unknown Path Access**: Reading or writing any unknown collection path (Blocked by global default-deny `allow read, write: if false`).
2. **Plaintext Password Injection**: Writing `password: "secret"` into `/users/OP-SHIVANNA` (Blocked by `noPlaintextPasswordWritten()`).
3. **Unbounded ID Injection**: Writing to `/farmers/invalid$id!with*special^chars` (Blocked by `isValidId`).
4. **Missing Required Farmer Fields**: Writing `{ "id": "F-1", "name": "Ramesh" }` without `accountNumber`, `village`, `mobile` (Blocked by `isValidFarmer` `hasAll`).
5. **Oversized Farmer Name**: Writing `name` with 5000 chars (Blocked by `data.name.size() <= 120`).
6. **Invalid Lot Status Enum**: Writing `status: "Deleted"` to `/inward_lots/LOT-1` (Blocked by `data.status in ['Arrived', 'Billed']`).
7. **Non-Numeric Weight in InwardLot**: Writing `totalWeightKg: "500kg"` (Blocked by `data.totalWeightKg is number`).
8. **BuyerBill Oversized Items Array**: Writing > 100 line items to a single invoice (Blocked by `data.items.size() <= 100`).
9. **UserProfile Invalid Role**: Writing `role: "superadmin"` to `/users/U-1` (Blocked by `data.role in ['owner', 'office']`).
10. **ActivityLog Missing Summary**: Writing an activity log without `summary` or `timestamp` (Blocked by `isValidActivityLog`).
