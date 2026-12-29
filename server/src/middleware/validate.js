export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        field: i.path.join('.') || 'body',
        message: i.message,
      }));
      return res.status(400).json({
        error: 'Validation failed',
        message: issues[0]?.message || 'Invalid request payload.',
        details: issues,
      });
    }
    req.validatedBody = result.data;
    return next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  const objectIdRegex = /^[0-9a-fA-F]{24}$/;
  return (req, res, next) => {
    const val = req.params[paramName];
    if (!objectIdRegex.test(val)) {
      return res.status(400).json({
        error: 'Invalid ID',
        message: `Invalid identifier format for parameter "${paramName}".`,
      });
    }
    return next();
  };
}
