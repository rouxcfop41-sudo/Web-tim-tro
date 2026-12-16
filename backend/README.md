# Backend setup

1. Copy `.env.example` to `.env` and set a strong `AUTH_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`.
2. Make sure MongoDB is running and the `MONGODB_URI` points to the database used by this project.
3. Start the API with `npm run dev`.

The initial admin account is created only when `ADMIN_USERNAME` and `ADMIN_PASSWORD` are set. Existing accounts using the old plain-text password field are migrated to a salted scrypt hash at startup. Existing room posts with no moderation status are marked approved so they remain visible.

Set a private, stable `AUTH_SECRET` before collecting verification documents. Submitted images are encrypted with AES-GCM in `private-uploads/`, only administrators can view them, and the backend deletes the stored document after the account is verified. The private directory and environment file are ignored by Git.

VIP orders are recorded as pending until an administrator confirms an external payment. No payment provider is configured in this repository.

## Payments and uploads

For bank-transfer QR codes, configure `PAYMENT_BANK_CODE`, `PAYMENT_ACCOUNT_NUMBER`, and `PAYMENT_ACCOUNT_NAME` in the backend environment. The app creates an order-specific VietQR Quick Link with its amount and transfer reference. The customer submits the bank transaction code from the account page; an administrator still confirms the transfer before the listing is boosted. This flow does not automatically verify transfers or connect to an e-wallet merchant API.

Uploads accept up to 12 room photos (JPG, PNG, or WebP, 5 MB each) and one MP4/WebM video (20 MB). The API JSON limit is higher to accommodate base64 uploads; deploy behind a reverse proxy configured to accept the same request size.

Room views are counted once per signed-in user or browser visitor, per room, per UTC day. Anonymous visitor IDs are hashed before storage. Admin reports can be filtered by date; paid revenue only includes orders marked paid.
