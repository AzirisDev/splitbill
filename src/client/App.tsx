import { usePath } from "./lib/router.ts";
import { HostHome } from "./pages/host/HostHome.tsx";
import { HostBill } from "./pages/host/HostBill.tsx";
import { FriendBill } from "./pages/friend/FriendBill.tsx";

/**
 * Routes:
 *   /host            your bills (Cloudflare Access)
 *   /host/bills/:id  review / summary (Cloudflare Access)
 *   /b/:id           what friends open
 */
export function App() {
  const path = usePath();

  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/b\/([a-z0-9]+)\/?$/))) return <FriendBill id={m[1]} />;
  if ((m = path.match(/^\/host\/bills\/([a-z0-9]+)\/?$/))) return <HostBill id={m[1]} />;
  if (path === "/host" || path === "/host/") return <HostHome />;
  if (path === "/") {
    // Full page load so Cloudflare Access can intercept /host.
    location.replace("/host");
    return null;
  }

  return (
    <main className="page center">
      <h1>Not found</h1>
      <p className="muted">Ask whoever sent you the link to check it.</p>
    </main>
  );
}
