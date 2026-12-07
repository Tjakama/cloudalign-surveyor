import NextAuth from 'next-auth';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';

const tenantId = process.env.AUTH_MICROSOFT_ENTRA_ID_TENANT_ID?.trim().toLowerCase();
const clientId = process.env.AUTH_MICROSOFT_ENTRA_ID_ID;
const clientSecret = process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET;
export const isEntraConfigured = Boolean(tenantId && clientId && clientSecret);

export const { auth, handlers, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  pages: { signIn: '/login', error: '/login' },
  providers: tenantId && clientId && clientSecret ? [
    MicrosoftEntraID({
      clientId,
      clientSecret,
      issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,
      authorization: { params: { scope: 'openid profile' } },
      profile: (profile) => ({ id: profile.sub, name: profile.name }),
    }),
  ] : [],
  callbacks: {
    signIn({ account, profile }) {
      return Boolean(tenantId && account?.provider === 'microsoft-entra-id'
        && profile?.tid === tenantId && typeof profile.oid === 'string' && profile.oid);
    },
    jwt({ token, account, profile }) {
      if (account?.provider === 'microsoft-entra-id' && profile?.tid === tenantId && typeof profile?.oid === 'string') {
        token.entraObjectId = profile.oid.toLowerCase();
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.entraObjectId === 'string') session.user.id = token.entraObjectId;
      return session;
    },
  },
});
