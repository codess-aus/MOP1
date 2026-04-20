const express = require("express");
const router = express.Router();
const db = require("../data/orderStore");
const { sendProblem } = require("../http/problemDetails");

const VALID_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];

/**
 * Parses and validates an order ID route parameter.
 * @param {string} rawId - Raw route parameter value.
 * @returns {{ isValid: boolean, value: number|null }} Parsed result.
 */
function parseOrderId(rawId) {
  const id = Number.parseInt(rawId, 10);
  const isValid = Number.isInteger(id) && id > 0;
  return { isValid, value: isValid ? id : null };
}

/**
 * Performs POST /orders body validation and returns field-level errors.
 * @param {any} body - Request body.
 * @returns {Array<{ field: string, message: string }>} Validation errors.
 */
function validateCreateOrderBody(body) {
  const errors = [];
  const customerEmail = body && body.customerEmail;
  const items = body && body.items;

  if (typeof customerEmail !== "string" || customerEmail.trim().length === 0) {
    errors.push({ field: "customerEmail", message: "customerEmail is required." });
  } else if (!/^\S+@\S+\.\S+$/.test(customerEmail)) {
    errors.push({ field: "customerEmail", message: "customerEmail must be a valid email address." });
  }

  if (!Array.isArray(items) || items.length === 0) {
    errors.push({ field: "items", message: "items must be a non-empty array." });
    return errors;
  }

  items.forEach((item, index) => {
    if (!item || typeof item !== "object") {
      errors.push({ field: `items[${index}]`, message: "Each item must be an object." });
      return;
    }

    if (typeof item.sku !== "string" || item.sku.trim().length === 0) {
      errors.push({ field: `items[${index}].sku`, message: "sku is required." });
    }

    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      errors.push({ field: `items[${index}].quantity`, message: "quantity must be a positive integer." });
    }

    if (!Number.isInteger(item.priceInCents) || item.priceInCents < 0) {
      errors.push({ field: `items[${index}].priceInCents`, message: "priceInCents must be an integer greater than or equal to 0." });
    }
  });

  return errors;
}

/**
 * GET /api/orders
 * Returns all orders, optionally filtered by status.
 * @query {string} status - Filter by order status
 */
router.get("/", (req, res) => {
  let orders = db.getAll();

  if (req.query.status) {
    if (!VALID_STATUSES.includes(req.query.status)) {
      return sendProblem(res, {
        type: "https://meridian.internal/errors/validation",
        title: "Validation Error",
        status: 400,
        detail: `status must be one of: ${VALID_STATUSES.join(", ")}.`,
        instance: req.originalUrl,
      });
    }

    orders = orders.filter((o) => o.status === req.query.status);
  }

  res.json({ data: orders, count: orders.length });
});

/**
 * GET /api/orders/:id
 * Returns a single order by its ID.
 * @param {string} id - The order ID
 */
router.get("/:id", (req, res) => {
  const parsedId = parseOrderId(req.params.id);
  if (!parsedId.isValid) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      detail: "id must be a positive integer.",
      instance: req.originalUrl,
    });
  }

  const order = db.findById(parsedId.value);

  if (!order) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/not-found",
      title: "Order Not Found",
      status: 404,
      detail: `No order exists with ID ${req.params.id}.`,
      instance: req.originalUrl,
    });
  }

  res.json({ data: order });
});

/**
 * POST /api/orders
 * Creates a new order. Currently accepts any payload without
 * validation or authentication.
 */
router.post("/", (req, res) => {
  const validationErrors = validateCreateOrderBody(req.body);
  if (validationErrors.length > 0) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      detail: "Request body contains invalid or missing fields.",
      instance: req.originalUrl,
      errors: validationErrors,
    });
  }

  const { customerEmail, items } = req.body;

  const order = db.create({ customerEmail, items });
  res.status(201).json({ data: order });
});

/**
 * PATCH /api/orders/:id/status
 * Updates the status of an existing order.
 * @param {string} id - The order ID
 * @body {string} status - The new status value
 */
router.patch("/:id/status", (req, res) => {
  const parsedId = parseOrderId(req.params.id);
  if (!parsedId.isValid) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      detail: "id must be a positive integer.",
      instance: req.originalUrl,
    });
  }

  const { status } = req.body;

  if (!status || !VALID_STATUSES.includes(status)) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/validation",
      title: "Invalid Status",
      status: 400,
      detail: `Status must be one of: ${VALID_STATUSES.join(", ")}.`,
      instance: req.originalUrl,
    });
  }

  const order = db.updateStatus(parsedId.value, status);

  if (!order) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/not-found",
      title: "Order Not Found",
      status: 404,
      detail: `No order exists with ID ${req.params.id}.`,
      instance: req.originalUrl,
    });
  }

  res.json({ data: order });
});

/**
 * DELETE /api/orders/:id
 * Permanently removes an order. This action cannot be undone.
 * @param {string} id - The order ID
 */
router.delete("/:id", (req, res) => {
  const parsedId = parseOrderId(req.params.id);
  if (!parsedId.isValid) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/validation",
      title: "Validation Error",
      status: 400,
      detail: "id must be a positive integer.",
      instance: req.originalUrl,
    });
  }

  const deleted = db.remove(parsedId.value);

  if (!deleted) {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/not-found",
      title: "Order Not Found",
      status: 404,
      detail: `No order exists with ID ${req.params.id}.`,
      instance: req.originalUrl,
    });
  }

  res.status(204).send();
});

module.exports = router;
