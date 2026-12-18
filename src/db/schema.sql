-- Schema for the sell flow. PostgreSQL 16+.
-- Run on an empty database with `npm run db:setup`, or wipe and rebuild with `npm run db:reset`.
-- Why it looks like this: see the README, "Data model".

-- ---------------------------------------------------------------
-- 1. Sellers. A stand-in for auth: one seeded demo seller.
-- ---------------------------------------------------------------
CREATE TABLE sellers (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------
-- 2. Categories. Visible to sellers once it has a published version.
-- ---------------------------------------------------------------
CREATE TABLE categories (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug        text        NOT NULL UNIQUE
                          CHECK (slug ~ '^[a-z][a-z0-9-]{1,49}$'),
  name        text        NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  icon        text,                         -- an emoji for the category tile
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------
-- 3. Field library. One row per reusable field definition.
--    key and type never change. Rows are never deleted, so a key
--    is never reused. type is validated by the app's registry.
-- ---------------------------------------------------------------
CREATE TABLE fields (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key               text        NOT NULL UNIQUE
                                CHECK (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  type              text        NOT NULL,
  label             text        NOT NULL CHECK (char_length(label) BETWEEN 1 AND 60),
  help_text         text,
  options           jsonb,                  -- [{"value":"128_gb","label":"128 GB"}]; NULL unless the type has options
  config            jsonb       NOT NULL DEFAULT '{}'::jsonb
                                CHECK (jsonb_typeof(config) = 'object'),
                                            -- placeholder, min, max, minLength, maxLength, integer, unit, defaultValue
  verify_at_pickup  boolean     NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (options IS NULL OR jsonb_typeof(options) = 'array')
);

-- ---------------------------------------------------------------
-- 4. Which fields a category uses, and how. This is the draft.
-- ---------------------------------------------------------------
CREATE TABLE category_fields (
  category_id   bigint  NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  field_id      bigint  NOT NULL REFERENCES fields(id),
  position      integer NOT NULL CHECK (position >= 0),
  section       text    NOT NULL DEFAULT 'Details'
                        CHECK (char_length(section) BETWEEN 1 AND 40),
  is_required   boolean NOT NULL DEFAULT false,
  visible_when  jsonb,                      -- {"field":"under_warranty","op":"eq","value":true}; NULL = always
  PRIMARY KEY (category_id, field_id)
);
CREATE INDEX category_fields_field_idx ON category_fields (field_id);   -- "used in" for a shared field

-- ---------------------------------------------------------------
-- 5. Published versions. Insert only. Never updated or deleted.
--    The latest version of a category is the one sellers get.
-- ---------------------------------------------------------------
CREATE TABLE category_versions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id   bigint      NOT NULL REFERENCES categories(id),
  version       integer     NOT NULL CHECK (version >= 1),
  definition    jsonb       NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  published_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, version),            -- decides the winner if two admins publish at once
  UNIQUE (id, category_id)                  -- target of the composite foreign key below
);

-- ---------------------------------------------------------------
-- 6. Listings. Common data in real columns, the rest in attributes.
-- ---------------------------------------------------------------
CREATE TABLE listings (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),   -- in public URLs, so not guessable
  seller_id            bigint      NOT NULL REFERENCES sellers(id),
  category_id          bigint      NOT NULL,
  category_version_id  bigint      NOT NULL,
  title                text        NOT NULL CHECK (char_length(title) BETWEEN 5 AND 80),
  description          text        NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  price_inr            integer     NOT NULL CHECK (price_inr BETWEEN 1 AND 10000000),
  condition            text        NOT NULL CHECK (condition IN ('like_new', 'good', 'fair')),
  city                 text        NOT NULL CHECK (char_length(city) BETWEEN 2 AND 60),
  pincode              text        NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  status               text        NOT NULL DEFAULT 'live'
                                   CHECK (status IN ('live', 'sold', 'removed')),
  attributes           jsonb       NOT NULL DEFAULT '{}'::jsonb
                                   CHECK (jsonb_typeof(attributes) = 'object'),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  -- One foreign key, two jobs: the version must exist, and it must belong
  -- to this listing's category. category_id is kept on the listing so the
  -- feed can filter by category without a join.
  FOREIGN KEY (category_version_id, category_id)
    REFERENCES category_versions (id, category_id)
);
CREATE INDEX listings_feed_idx
  ON listings (status, created_at DESC, id DESC);                -- homepage, newest first
CREATE INDEX listings_category_feed_idx
  ON listings (category_id, status, created_at DESC, id DESC);   -- homepage filtered by category

-- ---------------------------------------------------------------
-- 7. Listing images. Optional. position 0 is the cover.
-- ---------------------------------------------------------------
CREATE TABLE listing_images (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  listing_id  uuid    NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  url         text    NOT NULL,
  public_id   text    NOT NULL,             -- Cloudinary id
  position    integer NOT NULL CHECK (position >= 0),
  UNIQUE (listing_id, position)
);
