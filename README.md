# Sell flow with admin-defined categories

A take-home for Circle: a "sell a product" flow in which categories and their fields are data an admin edits, not code. Adding a category or a field needs no commit and no deploy.

- **Live demo:** https://circle-sell-flow-five.vercel.app
- **Admin:** https://circle-sell-flow-five.vercel.app/admin (open, no passcode; see [Trade-offs](#trade-offs))
- **Screen recording:** [media/camera-demo.mp4](media/camera-demo.mp4) ([same video on Google Drive](https://drive.google.com/file/d/1MigV0MGMn5G9pg6LF-nqLCDhrRQYY37q/view)), 4 min 26 s: I build the Camera category in the admin and sell a Sony camera through it.

## Try this first

1. Open the homepage and open a listing.
2. Sell a phone: pick **Under Warranty → Yes** and watch Warranty Expiry Date appear.
3. Open the admin, add a field to Sofa, try it in the preview, publish, and see it on the sell form.
4. Create a category of your own. Camera was made the same way, on the live site.

## The idea

The admin edits rows: fields, and which fields a category uses. **Publish** turns a category's rows into one JSON document, a *version*, that is never changed afterwards. The seller form, the server's validator and the product page all read that document, and each listing remembers the version it was checked against, so later admin changes cannot break an existing listing.

```mermaid
flowchart LR
  A["Admin edits rows<br/>(fields, category_fields)"] -->|Publish| B["buildDefinition()<br/>checkDefinition()"]
  B --> C[("category_versions<br/>immutable JSON")]
  C --> D["Seller form"]
  C --> E["Server validator"]
  C --> F["Product page"]
  D -->|"values + version number"| E
  E --> G[("listings<br/>attributes JSONB<br/>category_version_id")]
  G --> F
```

## Adding a category or a field

**A new category (no code).** Admin → New category → add fields from the library or create new ones → set sections, order and rules → Publish. It appears in the sell flow straight away.

**A new field (no code).** In a category, Add field → create one (label, key, type, settings, options) or pick one from the library. Publish.

**A new field type (code).** This one does need code:

1. Add the name to `FIELD_TYPES` in `src/domain/field-types.ts`. The project stops compiling.
2. Add its entry to `fieldTypes` in the same file: settings, whether it has options, its Zod schema, and how its value is shown.
3. Add its input to `fieldInputs` in `src/components/form/field-inputs.tsx`. The project compiles again.

Both maps are typed `Record<FieldType, …>`, so the compiler names anything I miss. The admin's field editor is built from the type's spec, so it needs no change. If the new type should also *control* other fields, the rule editor and `checkDefinition` need to learn its values; no type has needed that beyond Yes / No, Dropdown and Single choice.

## Data model

```mermaid
erDiagram
  SELLERS ||--o{ LISTINGS : "lists"
  CATEGORIES ||--o{ CATEGORY_FIELDS : "uses"
  FIELDS ||--o{ CATEGORY_FIELDS : "is attached as"
  CATEGORIES ||--o{ CATEGORY_VERSIONS : "is published as"
  CATEGORY_VERSIONS ||--o{ LISTINGS : "validates and renders"
  LISTINGS ||--o{ LISTING_IMAGES : "has"

  SELLERS {
    bigint id PK
    text name
  }
  CATEGORIES {
    bigint id PK
    text slug UK
    text name
    text icon
  }
  FIELDS {
    bigint id PK
    text key UK
    text type
    text label
    text help_text
    jsonb options
    jsonb config
    boolean verify_at_pickup
  }
  CATEGORY_FIELDS {
    bigint category_id PK, FK
    bigint field_id PK, FK
    int position
    text section
    boolean is_required
    jsonb visible_when
  }
  CATEGORY_VERSIONS {
    bigint id PK
    bigint category_id FK
    int version
    jsonb definition
    timestamptz published_at
  }
  LISTINGS {
    uuid id PK
    bigint seller_id FK
    bigint category_id FK
    bigint category_version_id FK
    text title
    text description
    int price_inr
    text condition
    text city
    text pincode
    text status
    jsonb attributes
    timestamptz created_at
  }
  LISTING_IMAGES {
    bigint id PK
    uuid listing_id FK
    text url
    text public_id
    int position
  }
```

- **Columns** hold what every listing has and the platform itself reads: title, description, price, condition, location, seller, status. The database enforces their rules with `NOT NULL` and `CHECK`.
- **`attributes`** holds the category-specific answers as one JSONB object keyed by field key. A listing's answers are always read and written together, so one row beats one row per value. The database can't check what is inside it, so there is one write path, and it always validates first.
- **A version** is a published copy of a category's form. A listing points at the version it was validated against and is always shown with it.

A phone listing's `attributes`:

```json
{
  "brand": "Apple", "model": "iPhone 13", "storage": "128_gb", "ram": "4_gb",
  "battery_health": 86, "original_box": true, "accessories": ["cable"], "under_warranty": false
}
```

There is no `warranty_expiry` key: the field was hidden, so it was not stored. Empty fields have no key either; there are no `null` values.

## Design decisions

| Decision | Why | What it costs |
|---|---|---|
| Postgres, not MongoDB | Categories, fields, versions and listings are relational; JSONB covers the flexible part | Changing a common column needs a schema change |
| JSONB for values, not EAV | A listing is read and written whole: one row, not one per value | No foreign key or type check inside the JSON; the app validates |
| Published versions | One rule covers rename, new option, now required and removed; it also gives the admin a draft and a preview | A label fix does not reach old listings |
| Shared field library | The assignment's categories repeat RAM, Storage and Battery Health; keys mean the same thing everywhere | One option list and one placeholder per field, for every category |
| Hidden fields stripped on the server | A seller can answer, then change their mind; rejecting that punishes an honest client | A client gets no error for sending a hidden value; it is dropped silently |
| A rule can only point at a field above it | Cycles become impossible, with no graph search | A dependent field can't be placed above the field it depends on |
| Validation built from the definition, run in the browser and on the server | Rules written once can't drift apart | Every check has to be expressible from field settings |
| Plain SQL with `pg`, no ORM | I can read and defend every query | No type safety between queries and code; no migration tool |
| One form, then a review step | Simpler than a wizard; the seller sees everything once before posting | A long form for categories with many fields |

## Field types and validation

| Type | Stored as | Input |
|---|---|---|
| Short text | string | text input |
| Long text | string | textarea |
| Number | number | numeric input with unit |
| Dropdown | option value | native `<select>` |
| Single choice | option value | segmented buttons |
| Multiple choice | array of option values | toggle pills |
| Date | `"YYYY-MM-DD"` | native date input |
| Yes / No | `true` / `false` | two buttons |

Yes / No is my addition. A checkbox can't tell "No" from "not answered"; two buttons can.

Settings: required, placeholder, default value, help text, min / max length (text), min / max value, whole numbers only and unit (number), options (choice types). The server also caps text at 200 characters and long text at 2000.

The same `validateListing` runs in the browser (through React Hook Form's resolver) and in `POST /api/listings`. The browser only gives quick feedback; the server re-reads the definition from its own database and trusts nothing the client says except values and a version number. Field settings are validated when the admin saves them (key format, min ≤ max, options present and unique, default passes the field's own rules).

`npm run check:api -- https://circle-sell-flow-five.vercel.app` runs 17 checks with requests the sell form would never send, such as a missing required field, Battery Health 150, a value for a hidden field, a `sellerId` in the body, a photo from another site and a stale version, and checks the answers and what was stored. It deletes the listings it creates.

## Conditional fields

A rule lives on the category's field row:

```json
{ "field": "under_warranty", "op": "eq", "value": true }
```

- **Hidden values on submit:** dropped on the server, then the rest is validated. A hidden field is never required.
- **Chains:** allowed. If the controlling field is hidden, the dependent is hidden too.
- **Cycles:** impossible, because a rule may only name a field above it. Publish is blocked until that holds, and removing a field that another depends on is refused with the dependent's name.

## What happens when the admin changes things

A listing is always shown with the version it was validated against.

| Admin change | New listings | Existing listings |
|---|---|---|
| Rename a field | See the new label | Keep the label they were answered under |
| Add an option | Can pick it | No change |
| Make a field required | Must answer it | Not re-checked; an unanswered field simply has no row |
| Remove a field | Aren't asked | Still show the value, with its label |

The live demo shows the last row. I removed Shutter Count from Camera and published v2. New Camera listings aren't asked for it, and the [Sony listing](https://circle-sell-flow-five.vercel.app/listings/a3ddc00b-c19f-44f9-9f8d-9f4f32ec2881), made on v1, still shows 12,400:

![The Sony a6400 listing, made on Camera v1, still shows Shutter Count 12,400 after v2 removed the field](media/camera-v2-proof.png)

## Edge cases handled

- **The form changes while a seller is filling it in.** The form sends the version it loaded; if it is stale the server answers `409` and the form says to reload.
- **Two admins publish at the same moment.** `UNIQUE (category_id, version)` lets one win; the other gets a `409`.
- **A seller sends a value for a hidden field, an unknown key or a `sellerId`.** Dropped; the server picks the seller.
- **A listing with no photos.** The card and the product page show a placeholder (the seeded OnePlus).
- **An optional Yes / No left unanswered versus answered "No".** "No" shows on the product page; unanswered has no row.
- **Removing a field another field depends on.** Refused, naming the dependent.
- **Publishing with nothing changed.** Returns the current version instead of making an identical one.

## Assumptions

The assignment didn't say, so I decided:

- No login. One seeded "Demo Seller" owns every listing, and the server sets it.
- Listings are created, not edited.
- Categories are flat.
- Prices are whole rupees, ₹1 to ₹1,00,00,000.
- Condition has three grades (Like new, Good, Fair), each with a one-line description.
- Up to 8 photos; the first is the cover.
- A field can be marked **"Checked at pickup"**. This is my assumption about how a marketplace that verifies goods might use field definitions: the form and product page say which claims get checked, and a new category's checklist comes from the same configuration. It is not a statement about how Circle works.

## Trade-offs

- **The admin is open.** Anyone with the link can edit categories. All admin pages and routes sit under `/admin` and `/api/admin`, so one guard would cover them.
- **Photos uploaded but never posted stay in Cloudinary.** Uploads go straight from the browser; nothing cleans up after an abandoned form.
- **No paging.** The homepage shows the newest 60 listings.
- **No search.** Only category chips.

## What I would build next

1. **Auth and roles:** one guard on `/admin` and `/api/admin`; listings already carry `seller_id`.
2. **Search and attribute filters:** a GIN index on `attributes` (`jsonb_path_ops`) for "storage is 128 GB", and an expression index per attribute for ranges like "battery ≥ 85".
3. **Edit a listing:** load it with the current version; saving moves it to that version.
4. **Brand and model catalogue:** options that come from a lookup table instead of free text.
5. **Offers:** they compare against `price_inr`, which is already a column.
6. **Pricing suggestions:** from past listings with the same category and attributes.
7. **Verification workflow:** a checklist at pickup built from the "Checked at pickup" fields.

## Setup

Needs Node 22.18 or later (the db scripts run `.mts` files directly and read `.env.local` with `--env-file-if-exists`) and a Postgres database (I use Neon).

Cloudinary is optional. Without it everything works except photo upload, and the sample listings show placeholders instead of photos.

```bash
git clone https://github.com/kartikver-674/circle-sell-flow.git
cd circle-sell-flow
npm install
cp .env.example .env.local   # then fill in the values
npm run db:reset             # create the tables and load the sample data
npm run dev                  # http://localhost:3000
```

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Postgres connection string (Neon: the pooled one) |
| `CLOUDINARY_CLOUD_NAME` | Optional. Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Optional. Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional. Cloudinary API secret, used only on the server to sign uploads |

Other commands:

- `npm run db:setup`: create the tables on an empty database, without sample data.
- `npm run db:reset`: drop every table, create them again and seed. **It wipes whatever `DATABASE_URL` points at.** This is also how to reset the sample data.
- `npm test`, `npm run lint`, `npm run build`.

## Sample data

`npm run db:reset` creates one seller, 20 fields, 3 published categories (Mobile Phone, Laptop, Sofa) and 9 listings. On the live site 8 listings have a photo and the OnePlus has none on purpose. The seed photos live on my Cloudinary account, and the server only accepts photos from its own, so on any other setup the seed creates all 9 listings without photos and prints one line saying so. The seed calls the same service functions as the API, so the sample data passes the same validation as real data.

The fourth category, Camera, is not in the seed. I created it by hand on the live site, to show that a new category needs no code. A reset would remove it.

The sample photos and the Sony demo photo are free-licence images from Unsplash. All names, prices and descriptions are made up.

## Project structure

```
src/domain/       the rules: pure functions, no React, no database
src/server/       services: validation, then SQL; route handlers call these
src/db/           schema.sql and the SQL queries
src/components/   the form renderer (form/) and shared UI
src/app/          pages, the admin, and the API routes under api/
scripts/          db setup and reset, seed, and the API and service checks
```

The rules live in four pure functions in `src/domain/`: `buildDefinition` and `checkDefinition` (`definition.ts`), and `computeVisibility` and `validateListing` (`listing.ts`).

## Tests

- `npm test` runs 82 unit tests (Vitest) on the domain functions, the field-type registry, the admin's field settings, and the upload signing and photo-URL check.
- `npm run check:services` runs the category and field services against a real database. It cleans up after itself.
- `npm run check:api -- <url>` checks the listing API from the outside (see above). It needs the same database as that deployment.

Not tested in the repo: the React components and pages. I checked those by hand and with throwaway browser scripts I didn't commit.

### Where the code differs from my design notes

- My notes planned one combined Zod object for a listing's attributes. The code checks one field at a time, each with its own schema, and collects the errors.
- My notes said success returns `200` or `201` with the resource. The code returns `201 { id }` for creates, `204` for updates and deletes, and `200 { version, publishedAt, changed }` for publish.

## Tools used

I built this with Claude Code as a coding agent. The architecture, the trade-offs and the review of every step are mine, and I can walk through any part of it.
