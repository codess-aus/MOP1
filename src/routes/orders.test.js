const request = require("supertest");
const app = require("../index");

describe("Orders API Problem Details and validation", () => {
  test("returns RFC 7807 for invalid route parameter ID", async () => {
    const response = await request(app).get("/api/orders/not-a-number");

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.body).toMatchObject({
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      detail: "id must be a positive integer.",
      instance: "/api/orders/not-a-number",
    });
  });

  test("returns RFC 7807 for invalid status query", async () => {
    const response = await request(app).get("/api/orders?status=bad-status");

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.body).toMatchObject({
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      instance: "/api/orders?status=bad-status",
    });
    expect(response.body.detail).toContain("status must be one of");
  });

  test("returns field-level RFC 7807 errors for invalid create payload", async () => {
    const response = await request(app).post("/api/orders").send({
      customerEmail: "invalid-email",
      items: [{ sku: "", quantity: 0, priceInCents: -2 }],
    });

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.body).toMatchObject({
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      detail: "Request body contains invalid or missing fields.",
      instance: "/api/orders",
    });
    expect(Array.isArray(response.body.errors)).toBe(true);
    expect(response.body.errors.length).toBeGreaterThan(0);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "customerEmail" }),
        expect.objectContaining({ field: "items[0].sku" }),
        expect.objectContaining({ field: "items[0].quantity" }),
        expect.objectContaining({ field: "items[0].priceInCents" }),
      ])
    );
  });

  test("returns 201 for valid create payload", async () => {
    const response = await request(app).post("/api/orders").send({
      customerEmail: "valid.user@meridian.co",
      items: [{ sku: "KB-2400", quantity: 1, priceInCents: 8999 }],
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      customerEmail: "valid.user@meridian.co",
      status: "pending",
    });
  });

  test("returns RFC 7807 for malformed JSON", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Content-Type", "application/json")
      .send('{"customerEmail":"broken@example.com", "items": [}');

    expect(response.status).toBe(400);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.body).toMatchObject({
      type: "https://meridian.internal/errors/invalid-json",
      title: "Invalid JSON",
      status: 400,
      detail: "Request body contains malformed JSON.",
      instance: "/api/orders",
    });
  });

  test("returns RFC 7807 for unknown route", async () => {
    const response = await request(app).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.body).toMatchObject({
      type: "https://meridian.internal/errors/not-found",
      title: "Route Not Found",
      status: 404,
      instance: "/api/unknown",
    });
    expect(response.body.detail).toContain("No route matches GET /api/unknown");
  });
});
