/**
 * Sends an RFC 7807 Problem Details response.
 * @param {import('express').Response} res - Express response object.
 * @param {object} problem - Problem details fields.
 * @param {string} problem.type - URI reference identifying the problem type.
 * @param {string} problem.title - Short human-readable problem summary.
 * @param {number} problem.status - HTTP status code.
 * @param {string} problem.detail - Human-readable explanation specific to this occurrence.
 * @param {string} [problem.instance] - URI reference identifying the specific occurrence.
 * @param {Array<object>} [problem.errors] - Optional field-level validation errors.
 * @returns {import('express').Response} Express response.
 */
function sendProblem(res, { type, title, status, detail, instance, errors }) {
  const payload = {
    type,
    title,
    status,
    detail,
  };

  if (instance) {
    payload.instance = instance;
  }

  if (Array.isArray(errors) && errors.length > 0) {
    payload.errors = errors;
  }

  return res
    .status(status)
    .type("application/problem+json")
    .json(payload);
}

module.exports = {
  sendProblem,
};
