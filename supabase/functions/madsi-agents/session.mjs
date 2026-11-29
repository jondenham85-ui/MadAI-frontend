function unauthorized() {
  return Object.assign(new Error('Invalid or expired session. Please sign in again'), { status: 401 });
}

function validUser(user) {
  return user && typeof user.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id);
}

// verifyAccess returns null only for invalid credentials; provider failures must throw.
// The caller must persist rotated tokens as secure HttpOnly cookies.
export async function resolveSession(tokens, dependencies) {
  const { verifyAccess, refresh } = dependencies;
  if (tokens.accessToken) {
    const user = await verifyAccess(tokens.accessToken);
    if (validUser(user)) return { user, tokens: null };
    if (user !== null) throw unauthorized();
  }
  if (!tokens.refreshToken) throw unauthorized();
  const renewed = await refresh(tokens.refreshToken);
  if (!renewed || typeof renewed.access_token !== 'string' || !renewed.access_token ||
      typeof renewed.refresh_token !== 'string' || !renewed.refresh_token) {
    throw unauthorized();
  }
  const user = await verifyAccess(renewed.access_token);
  if (!validUser(user)) throw unauthorized();
  return { user, tokens: renewed };
}
