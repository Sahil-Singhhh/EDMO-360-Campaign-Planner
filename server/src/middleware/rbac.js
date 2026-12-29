/**
 * Role-based access control middleware.
 * Returns HTTP 401 if unauthenticated and HTTP 403 if role is not permitted.
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please sign in to continue.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Role "${req.user.role}" does not have permission to access this resource.`,
        requiredRoles: allowedRoles,
      });
    }

    return next();
  };
}
