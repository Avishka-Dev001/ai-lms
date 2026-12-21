import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Coarse gate only: signed-out visitors are sent to sign-in. Role checks are NOT done here;
// every page, action and route handler re-checks on the server via src/lib/auth.ts.
const isProtected = createRouteMatcher(["/dashboard(.*)", "/onboarding(.*)", "/instructor(.*)", "/student(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
