const express = require("express");
const orderRoutes = require("./routes/orders");
const { sendProblem } = require("./http/problemDetails");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use("/api/orders", orderRoutes);

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use((req, res) => {
  return sendProblem(res, {
    type: "https://meridian.internal/errors/not-found",
    title: "Route Not Found",
    status: 404,
    detail: `No route matches ${req.method} ${req.originalUrl}.`,
    instance: req.originalUrl,
  });
});

app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] Unhandled error:`, err.message);
  if (err && err.type === "entity.parse.failed") {
    return sendProblem(res, {
      type: "https://meridian.internal/errors/invalid-json",
      title: "Invalid JSON",
      status: 400,
      detail: "Request body contains malformed JSON.",
      instance: req.originalUrl,
    });
  }

  return sendProblem(res, {
    type: "https://meridian.internal/errors/server-error",
    title: "Internal Server Error",
    status: 500,
    detail: "An unexpected error occurred while processing your request.",
    instance: req.originalUrl,
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Meridian API listening on port ${PORT}`);
  });
}

module.exports = app;
