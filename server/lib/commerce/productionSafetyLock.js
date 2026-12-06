/**
 * Production safety lock.
 * This module has no database dependency. The value stays true until an
 * explicit code change removes the lock.
 */
const PRODUCTION_SAFETY_LOCK = true;

module.exports = { PRODUCTION_SAFETY_LOCK };
