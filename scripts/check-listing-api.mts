// Proof that the server does not trust the client. Sends requests the sell
// form would never send, straight to the API, and reads back what was stored.
//   npm run check:api                       against http://localhost:3000
//   npm run check:api -- https://your-app   against another deployment (same database)
// Listings it creates are deleted at the end.

import { pool } from "@/db";

const BASE = process.argv[2] ?? "http://localhost:3000";
const created: string[] = [];
let failures = 0;

function check(ok: boolean, name: string, detail = "") {
  console.log(`${ok ? "  ok " : "FAIL "} ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failures++;
}

async function post(body: unknown) {
  const response = await fetch(`${BASE}/api/listings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (response.status === 201) created.push(data.id);
  return { status: response.status, data };
}

async function stored(id: string) {
  const { rows } = await pool.query(`SELECT seller_id AS "sellerId", attributes FROM listings WHERE id = $1`, [id]);
  return rows[0];
}

async function main() {
  const form = await (await fetch(`${BASE}/api/categories/mobile-phone/form`)).json();
  const valid = {
    categoryId: form.category.id,
    definitionVersion: form.version,
    common: { title: "API check: iPhone 13", priceInr: 31500, condition: "good", city: "Bengaluru", pincode: "560034" },
    attributes: { brand: "Apple", model: "iPhone 13", storage: "128_gb", original_box: true, under_warranty: false },
  };
  const withAttributes = (attributes: Record<string, unknown>) => ({ ...valid, attributes: { ...valid.attributes, ...attributes } });
  const { rows } = await pool.query(`SELECT id FROM sellers ORDER BY id LIMIT 1`);
  const demoSeller = rows[0].id;
  console.log(`checking ${BASE} against Mobile Phone v${form.version}`);

  let r = await post(withAttributes({ storage: undefined }));
  check(r.status === 422 && r.data.error.fields["attributes.storage"] === "Storage is required", "missing Storage -> 422", r.data?.error?.fields?.["attributes.storage"]);

  r = await post(withAttributes({ battery_health: 150 }));
  check(r.status === 422 && r.data.error.fields["attributes.battery_health"] === "Battery Health must be between 0 and 100", "battery_health 150 -> 422", r.data?.error?.fields?.["attributes.battery_health"]);

  r = await post(withAttributes({ storage: "999_gb" }));
  check(r.status === 422 && "attributes.storage" in r.data.error.fields, "storage \"999_gb\", not an option -> 422", r.data?.error?.fields?.["attributes.storage"]);

  r = await post({ ...valid, common: { ...valid.common, priceInr: "31500" } });
  check(r.status === 422 && r.data.error.fields["common.priceInr"] === "Enter a price", "price as the string \"31500\" -> 422");

  r = await post({ ...valid, common: { ...valid.common, title: "abc" } });
  check(r.status === 422 && r.data.error.fields["common.title"] === "Title must be at least 5 characters", "title \"abc\" -> 422");

  r = await post(withAttributes({ under_warranty: false, warranty_expiry: "2027-04-15" }));
  check(r.status === 201, "a value for a hidden field -> 201", `status ${r.status}`);
  if (r.status === 201) check(!("warranty_expiry" in (await stored(r.data.id)).attributes), "  ...and the hidden warranty_expiry was not stored");

  r = await post(withAttributes({ hacked: true }));
  check(r.status === 201, "an unknown key -> 201", `status ${r.status}`);
  if (r.status === 201) check(!("hacked" in (await stored(r.data.id)).attributes), "  ...and \"hacked\" was not stored");

  r = await post({ ...valid, sellerId: 999 });
  check(r.status === 201, "a sellerId in the body -> 201", `status ${r.status}`);
  if (r.status === 201) check((await stored(r.data.id)).sellerId === demoSeller, "  ...and the server chose the seller, not the body");

  r = await post({ ...valid, images: [{ url: "https://example.com/listings/abc.jpg", publicId: "listings/abc" }] });
  check(r.status === 422 && r.data.error.fields.images === "Photos must be uploaded through this site.", "a photo URL on another site -> 422");

  const nine = Array.from({ length: 9 }, (_, i) => ({ url: `https://res.cloudinary.com/x/image/upload/listings/${i}.jpg`, publicId: `listings/${i}` }));
  r = await post({ ...valid, images: nine });
  check(r.status === 400, "nine photos, more than the 8 allowed -> 400");

  r = await post({ ...valid, definitionVersion: 0 });
  check(r.status === 409 && r.data.error.code === "DEFINITION_CHANGED", "an out-of-date definitionVersion -> 409");

  r = await post({ ...valid, categoryId: 999_999 });
  check(r.status === 404, "an unknown category -> 404");

  r = await post({ categoryId: valid.categoryId, common: valid.common });
  check(r.status === 400, "missing definitionVersion and attributes -> 400");

  r = await post("{not json");
  check(r.status === 400, "a body that is not JSON -> 400");
}

try {
  await main();
} catch (error) {
  console.error(error);
  failures++;
} finally {
  if (created.length) await pool.query(`DELETE FROM listings WHERE id = ANY($1::uuid[])`, [created]);
  console.log(`deleted the ${created.length} listings this check created`);
  await pool.end();
  console.log(failures ? `${failures} FAILED` : "all checks passed");
  process.exitCode = failures ? 1 : 0;
}
